// src/routes/projects.js
const express = require('express');
const router = express.Router();
const {
    protect,
    requireAdmin,
    requireManager
} = require('../middleware/auth');
const projectController = require('../controllers/projectController');

router.use(protect);

// CRUD operations
router.get('/', projectController.getAllProjects);
router.post('/', projectController.createProject);
router.get('/:id', projectController.getProjectById);
router.put('/:id', projectController.updateProject);
router.delete('/:id', requireManager, projectController.deleteProject);

// Project members
router.post('/:id/members', projectController.addProjectMember);
router.delete('/:id/members/:userId', projectController.removeProjectMember);

module.exports = router;
