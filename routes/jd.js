const express = require('express');
const pool = require('../db/pool');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authMiddleware);

async function verifyDriveOwnership(driveId, userId) {
    const result = await pool.query(
        'SELECT id FROM drives WHERE id = $1 AND user_id = $2',
        [driveId, userId]
    );
    return result.rows.length > 0;
}

// GET /drives/:driveId/jd - get the JD(s) uploaded for a drive
router.get('/:driveId/jd', async (req, res) => {
    const { driveId } = req.params;

    const owns = await verifyDriveOwnership(driveId, req.userId);
    if (!owns) return res.status(404).json({ error: 'Drive not found' });

    try {
        const result = await pool.query(
            'SELECT * FROM job_descriptions WHERE drive_id = $1 ORDER BY uploaded_at DESC',
            [driveId]
        );
        res.json(result.rows);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to fetch job description' });
    }
});

// POST /drives/:driveId/jd - upload a JD (raw text for now, AI parsing comes later)
router.post('/:driveId/jd', async (req, res) => {
    const { driveId } = req.params;
    const { raw_text } = req.body;

    if (!raw_text) {
        return res.status(400).json({ error: 'raw_text is required' });
    }

    const owns = await verifyDriveOwnership(driveId, req.userId);
    if (!owns) return res.status(404).json({ error: 'Drive not found' });

    try {
        const result = await pool.query(
            'INSERT INTO job_descriptions (drive_id, raw_text) VALUES ($1, $2) RETURNING *',
            [driveId, raw_text]
        );
        res.status(201).json(result.rows[0]);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to upload job description' });
    }
});

module.exports = router;