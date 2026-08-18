const express = require('express');
const pool = require('../db/pool');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authMiddleware);

function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// GET /resources?skill=Operating%20Systems
// Matches whole words only (not raw substrings), so "Java" doesn't wrongly
// match inside "JavaScript". Also strips parenthetical qualifiers like "(ES6)".
router.get('/', async (req, res) => {
    const { skill } = req.query;

    if (!skill) {
        return res.status(400).json({ error: 'skill query param is required' });
    }

    const normalized = skill.replace(/\([^)]*\)/g, '').trim().toLowerCase();

    try {
        const all = await pool.query('SELECT * FROM learning_resources');

        const matches = all.rows.filter((row) => {
            const rowSkill = row.skill_name.toLowerCase();
            if (normalized === rowSkill) return true;
            const pattern = new RegExp(`\\b${escapeRegex(rowSkill)}\\b`);
            return pattern.test(normalized);
        });

        matches.sort((a, b) => a.resource_type.localeCompare(b.resource_type));
        res.json(matches);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to fetch resources' });
    }
});

module.exports = router;