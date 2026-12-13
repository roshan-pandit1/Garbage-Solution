const express = require('express');
const router = express.Router();
const {
  createReport,
  getAllReports,
  getReportById,
  updateReportStatus,
  deleteReport,
  getUserReports,
  getReportStats,
} = require('../controllers/reportController');
const { auth, authorize } = require('../middleware/authMiddleware');
const { upload, processReportImage } = require('../middleware/upload');

// Static subpaths MUST come before /:id
router.get('/stats', auth, getReportStats);
router.get('/my', auth, getUserReports);

router.post('/', auth, upload.single('image'), processReportImage, createReport);
router.get('/', auth, getAllReports);
router.get('/:id', auth, getReportById);
router.put('/:id/status', auth, authorize('admin', 'authority'), updateReportStatus);
router.delete('/:id', auth, deleteReport);

module.exports = router;