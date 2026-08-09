const express = require('express');
const pool = require('../db/pool');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authMiddleware);

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:6001';

router.post('/:driveId/ai-guidance', async (req, res) => {
    const { driveId } = req.params;

    try {
        const jdResult = await pool.query(
            `SELECT jd.id AS jd_id, jd.raw_text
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

        const { jd_id, raw_text } = jdResult.rows[0];

        const skillsResult = await pool.query(
            'SELECT skill_name FROM user_skills WHERE user_id = $1',
            [req.userId]
        );
        const skills = skillsResult.rows.map((row) => row.skill_name);

        if (skills.length === 0) {
            return res.status(400).json({ error: 'Add at least one skill via POST /skills before requesting AI guidance' });
        }

        const aiResponse = await fetch(`${AI_SERVICE_URL}/analyze`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ jobDescription: raw_text, skills }),
        });

        if (!aiResponse.ok) {
            const errBody = await aiResponse.text();
            console.error('AI microservice error:', errBody);
            return res.status(502).json({ error: 'AI microservice request failed' });
        }

        const guidance = await aiResponse.json();

        await pool.query(
            'UPDATE job_descriptions SET parsed_skills = $1 WHERE id = $2',
            [guidance, jd_id]
        );

        res.json(guidance);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to get AI guidance' });
    }
});

module.exports = router;