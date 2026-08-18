const express = require('express');
const pool = require('../db/pool');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authMiddleware);

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:6000';

async function verifyDriveOwnership(driveId, userId) {
    const result = await pool.query(
        'SELECT id FROM drives WHERE id = $1 AND user_id = $2',
        [driveId, userId]
    );
    return result.rows.length > 0;
}

// GET /drives/:driveId/roadmap - fetch the roadmap (days + tasks) for a drive
router.get('/:driveId/roadmap', async (req, res) => {
    const { driveId } = req.params;

    const owns = await verifyDriveOwnership(driveId, req.userId);
    if (!owns) return res.status(404).json({ error: 'Drive not found' });

    try {
        const daysResult = await pool.query(
            'SELECT * FROM roadmap_days WHERE drive_id = $1 ORDER BY day_number ASC',
            [driveId]
        );

        const days = await Promise.all(
            daysResult.rows.map(async (day) => {
                const tasksResult = await pool.query(
                    'SELECT * FROM roadmap_tasks WHERE roadmap_day_id = $1 ORDER BY id ASC',
                    [day.id]
                );
                return { ...day, tasks: tasksResult.rows };
            })
        );

        res.json(days);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to fetch roadmap' });
    }
});

// POST /drives/:driveId/roadmap/generate - generate a fresh 7-day roadmap via the AI service
router.post('/:driveId/roadmap/generate', async (req, res) => {
    const { driveId } = req.params;

    try {
        const jdResult = await pool.query(
            `SELECT jd.raw_text, jd.parsed_skills
             FROM job_descriptions jd
             JOIN drives d ON d.id = jd.drive_id
             WHERE jd.drive_id = $1 AND d.user_id = $2
             ORDER BY jd.uploaded_at DESC
             LIMIT 1`,
            [driveId, req.userId]
        );

        if (jdResult.rows.length === 0) {
            return res.status(404).json({ error: 'No job description found for this drive' });
        }

        const { raw_text, parsed_skills } = jdResult.rows[0];
        const missingSkills = parsed_skills?.missingSkills;

        if (!missingSkills || missingSkills.length === 0) {
            return res.status(400).json({ error: 'Run "Get AI Guidance" on this drive first, so there are missing skills to build a roadmap from' });
        }

        const aiResponse = await fetch(`${AI_SERVICE_URL}/roadmap`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ jobDescription: raw_text, missingSkills }),
        });

        if (!aiResponse.ok) {
            const errBody = await aiResponse.text();
            console.error('AI microservice error:', errBody);
            return res.status(502).json({ error: 'AI microservice request failed' });
        }

        const { days } = await aiResponse.json();

        // Clear any existing roadmap for this drive before saving the new one
        const existingDays = await pool.query('SELECT id FROM roadmap_days WHERE drive_id = $1', [driveId]);
        for (const d of existingDays.rows) {
            await pool.query('DELETE FROM roadmap_days WHERE id = $1', [d.id]); // cascades to roadmap_tasks
        }

        const savedDays = [];
        for (const day of days) {
            const dayResult = await pool.query(
                'INSERT INTO roadmap_days (drive_id, day_number, title) VALUES ($1, $2, $3) RETURNING *',
                [driveId, day.dayNumber, day.title]
            );
            const savedDay = dayResult.rows[0];

            const savedTasks = [];
            for (const task of day.tasks) {
                const taskResult = await pool.query(
                    'INSERT INTO roadmap_tasks (roadmap_day_id, task) VALUES ($1, $2) RETURNING *',
                    [savedDay.id, task]
                );
                savedTasks.push(taskResult.rows[0]);
            }
            savedDays.push({ ...savedDay, tasks: savedTasks });
        }

        res.status(201).json(savedDays);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to generate roadmap' });
    }
});

// PUT /drives/:driveId/roadmap/tasks/:taskId - toggle a roadmap task done/not done
router.put('/:driveId/roadmap/tasks/:taskId', async (req, res) => {
    const { driveId, taskId } = req.params;
    const { is_done } = req.body;

    const owns = await verifyDriveOwnership(driveId, req.userId);
    if (!owns) return res.status(404).json({ error: 'Drive not found' });

    try {
        const result = await pool.query(
            `UPDATE roadmap_tasks
             SET is_done = $1
             WHERE id = $2 AND roadmap_day_id IN (SELECT id FROM roadmap_days WHERE drive_id = $3)
             RETURNING *`,
            [is_done, taskId, driveId]
        );
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Task not found' });
        }
        res.json(result.rows[0]);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to update task' });
    }
});

module.exports = router;