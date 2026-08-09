const express = require('express');
const pool = require('../db/pool');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authMiddleware);

// GET /skills - list the logged-in user's skills
router.get('/', async (req, res) => {
    try {
        const result = await pool.query(
            'SELECT * FROM user_skills WHERE user_id = $1 ORDER BY id ASC',
            [req.userId]
        );
        res.json(result.rows);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to fetch skills' });
    }
});

// POST /skills - add a skill
router.post('/', async (req, res) => {
    const { skill_name } = req.body;

    if (!skill_name) {
        return res.status(400).json({ error: 'skill_name is required' });
    }

    try {
        const result = await pool.query(
            'INSERT INTO user_skills (user_id, skill_name) VALUES ($1, $2) RETURNING *',
            [req.userId, skill_name]
        );
        res.status(201).json(result.rows[0]);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to add skill' });
    }
});

// DELETE /skills/:id - remove a skill
router.delete('/:id', async (req, res) => {
    const { id } = req.params;

    try {
        const result = await pool.query(
            'DELETE FROM user_skills WHERE id = $1 AND user_id = $2 RETURNING id',
            [id, req.userId]
        );
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Skill not found' });
        }
        res.json({ message: 'Skill deleted' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to delete skill' });
    }
});

module.exports = router;