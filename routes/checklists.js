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

// GET /drives/:driveId/checklist - list all checklist items for a drive
router.get('/:driveId/checklist', async (req, res) => {
    const { driveId } = req.params;

    const owns = await verifyDriveOwnership(driveId, req.userId);
    if (!owns) return res.status(404).json({ error: 'Drive not found' });

    try {
        const result = await pool.query(
            'SELECT * FROM checklists WHERE drive_id = $1 ORDER BY due_date NULLS LAST, id ASC',
            [driveId]
        );
        res.json(result.rows);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to fetch checklist' });
    }
});

// POST /drives/:driveId/checklist - add a checklist item
router.post('/:driveId/checklist', async (req, res) => {
    const { driveId } = req.params;
    const { task, due_date } = req.body;

    if (!task) {
        return res.status(400).json({ error: 'task is required' });
    }

    const owns = await verifyDriveOwnership(driveId, req.userId);
    if (!owns) return res.status(404).json({ error: 'Drive not found' });

    try {
        const result = await pool.query(
            'INSERT INTO checklists (drive_id, task, due_date) VALUES ($1, $2, $3) RETURNING *',
            [driveId, task, due_date || null]
        );
        res.status(201).json(result.rows[0]);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to create checklist item' });
    }
});

// PUT /drives/:driveId/checklist/:itemId - update a checklist item (e.g. toggle is_done)
router.put('/:driveId/checklist/:itemId', async (req, res) => {
    const { driveId, itemId } = req.params;
    const { task, is_done, due_date } = req.body;

    const owns = await verifyDriveOwnership(driveId, req.userId);
    if (!owns) return res.status(404).json({ error: 'Drive not found' });

    try {
        const result = await pool.query(
            `UPDATE checklists
             SET task = COALESCE($1, task),
                 is_done = COALESCE($2, is_done),
                 due_date = COALESCE($3, due_date)
             WHERE id = $4 AND drive_id = $5
             RETURNING *`,
            [task, is_done, due_date, itemId, driveId]
        );
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Checklist item not found' });
        }
        res.json(result.rows[0]);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to update checklist item' });
    }
});

// DELETE /drives/:driveId/checklist/:itemId
router.delete('/:driveId/checklist/:itemId', async (req, res) => {
    const { driveId, itemId } = req.params;

    const owns = await verifyDriveOwnership(driveId, req.userId);
    if (!owns) return res.status(404).json({ error: 'Drive not found' });

    try {
        const result = await pool.query(
            'DELETE FROM checklists WHERE id = $1 AND drive_id = $2 RETURNING id',
            [itemId, driveId]
        );
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Checklist item not found' });
        }
        res.json({ message: 'Checklist item deleted' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to delete checklist item' });
    }
});

module.exports = router;