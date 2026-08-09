const express = require('express');
const pool = require('../db/pool');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

// All routes below require a valid JWT
router.use(authMiddleware);

// GET /drives - list all drives for the logged-in user
router.get('/', async (req, res) => {
    try {
        const result = await pool.query(
            'SELECT * FROM drives WHERE user_id = $1 ORDER BY created_at DESC',
            [req.userId]
        );
        res.json(result.rows);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to fetch drives' });
    }
});

// POST /drives - create a new drive
router.post('/', async (req, res) => {
    const { company_name, role, status, deadline } = req.body;

    if (!company_name) {
        return res.status(400).json({ error: 'company_name is required' });
    }

    try {
        const result = await pool.query(
            `INSERT INTO drives (user_id, company_name, role, status, deadline)
             VALUES ($1, $2, $3, COALESCE($4, 'applied'), $5) RETURNING *`,
            [req.userId, company_name, role || null, status || null, deadline || null]
        );
        res.status(201).json(result.rows[0]);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to create drive' });
    }
});

// PUT /drives/:id - update a drive (only if it belongs to the logged-in user)
router.put('/:id', async (req, res) => {
    const { id } = req.params;
    const { company_name, role, status, deadline } = req.body;

    try {
        const result = await pool.query(
            `UPDATE drives
             SET company_name = COALESCE($1, company_name),
                 role = COALESCE($2, role),
                 status = COALESCE($3, status),
                 deadline = COALESCE($4, deadline)
             WHERE id = $5 AND user_id = $6
             RETURNING *`,
            [company_name, role, status, deadline, id, req.userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Drive not found' });
        }
        res.json(result.rows[0]);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to update drive' });
    }
});

// DELETE /drives/:id
router.delete('/:id', async (req, res) => {
    const { id } = req.params;
    try {
        const result = await pool.query(
            'DELETE FROM drives WHERE id = $1 AND user_id = $2 RETURNING id',
            [id, req.userId]
        );
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Drive not found' });
        }
        res.json({ message: 'Drive deleted' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to delete drive' });
    }
});

module.exports = router;
