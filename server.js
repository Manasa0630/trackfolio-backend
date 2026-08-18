require('dotenv').config();
const express = require('express');
const cors = require('cors');
const noteRoutes = require('./routes/notes');
const checklistRoutes = require('./routes/checklists');
const jdRoutes = require('./routes/jd');
const skillRoutes = require('./routes/skills');
const roadmapRoutes = require('./routes/roadmap');
const authRoutes = require('./routes/auth');
const driveRoutes = require('./routes/drives');
const aiGuidanceRoutes = require('./routes/aiGuidance');
const resourceRoutes = require('./routes/resources');
const app = express();

app.use(cors());
app.use(express.json());

app.use('/auth', authRoutes);
app.use('/drives', driveRoutes);
app.use('/drives', noteRoutes);
app.use('/drives', checklistRoutes);
app.use('/drives', jdRoutes);
app.use('/skills', skillRoutes);
app.use('/drives', aiGuidanceRoutes);
app.use('/drives', roadmapRoutes);
app.use('/resources', resourceRoutes);

app.get('/', (req, res) => {
    res.json({ status: 'Trackfolio backend is running' });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`Trackfolio backend listening on port ${PORT}`);
});
