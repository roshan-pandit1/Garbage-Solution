const express = require('express');
const router = express.Router();
const { createReport, getAllReports, getReportById, deleteReport, updateReportStatus } = require('../controllers/reportController');
const { auth } = require('../middleware/authMiddleware');
const { upload, processReportImage } = require('../middleware/upload');

// Public routes (if any)
// None for now

// Protected routes
router.post('/', auth, upload.single('image'), processReportImage, createReport);
router.get('/', auth, getAllReports);
router.get('/:id', auth, getReportById);
router.put('/:id/status', auth, updateReportStatus);
router.delete('/:id', auth, deleteReport);

module.exports = router;