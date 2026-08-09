const express = require('express');
const pool = require('../db/pool');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authMiddleware);

// Helper: confirm the drive belongs to the logged-in user before touching its notes
async function verifyDriveOwnership(driveId, userId) {
    const result = await pool.query(
        'SELECT id FROM drives WHERE id = $1 AND user_id = $2',
        [driveId, userId]
    );
    return result.rows.length > 0;
}

// GET /drives/:driveId/notes - list all notes for a drive
router.get('/:driveId/notes', async (req, res) => {
    const { driveId } = req.params;

    const owns = await verifyDriveOwnership(driveId, req.userId);
    if (!owns) return res.status(404).json({ error: 'Drive not found' });

    try {
        const result = await pool.query(
            'SELECT * FROM notes WHERE drive_id = $1 ORDER BY created_at DESC',
            [driveId]
        );
        res.json(result.rows);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to fetch notes' });
    }
});

// POST /drives/:driveId/notes - add a note to a drive
router.post('/:driveId/notes', async (req, res) => {
    const { driveId } = req.params;
    const { content } = req.body;

    if (!content) {
        return res.status(400).json({ error: 'content is required' });
    }

    const owns = await verifyDriveOwnership(driveId, req.userId);
    if (!owns) return res.status(404).json({ error: 'Drive not found' });

    try {
        const result = await pool.query(
            'INSERT INTO notes (drive_id, content) VALUES ($1, $2) RETURNING *',
            [driveId, content]
        );
        res.status(201).json(result.rows[0]);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to create note' });
    }
});

// PUT /drives/:driveId/notes/:noteId - edit a note
router.put('/:driveId/notes/:noteId', async (req, res) => {
    const { driveId, noteId } = req.params;
    const { content } = req.body;

    const owns = await verifyDriveOwnership(driveId, req.userId);
    if (!owns) return res.status(404).json({ error: 'Drive not found' });

    try {
        const result = await pool.query(
            'UPDATE notes SET content = $1 WHERE id = $2 AND drive_id = $3 RETURNING *',
            [content, noteId, driveId]
        );
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Note not found' });
        }
        res.json(result.rows[0]);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to update note' });
    }
});

// DELETE /drives/:driveId/notes/:noteId
router.delete('/:driveId/notes/:noteId', async (req, res) => {
    const { driveId, noteId } = req.params;

    const owns = await verifyDriveOwnership(driveId, req.userId);
    if (!owns) return res.status(404).json({ error: 'Drive not found' });

    try {
        const result = await pool.query(
            'DELETE FROM notes WHERE id = $1 AND drive_id = $2 RETURNING id',
            [noteId, driveId]
        );
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Note not found' });
        }
        res.json({ message: 'Note deleted' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to delete note' });
    }
});

module.exports = router;