const express = require('express');
const router = express.Router();
const {
  createReport,
  getAllReports,
  getReportById,
  updateReportStatus,
  addAfterImage,
  deleteReport,
  getUserReports,
  getReportStats,
  getLeaderboard,
} = require('../controllers/reportController');
const { auth, authorize } = require('../middleware/authMiddleware');
const { upload, processReportImage } = require('../middleware/upload');
const { cacheResponse, buildReportsCacheKey } = require('../middleware/cache');

// Static subpaths MUST come before /:id
router.get('/stats', auth, cacheResponse('cleanmap:stats', 60), getReportStats);
router.get('/leaderboard', auth, cacheResponse('cleanmap:leaderboard', 60), getLeaderboard);
router.get('/my', auth, getUserReports);

router.post('/', auth, upload.single('image'), processReportImage, createReport);
router.get('/', auth, cacheResponse(buildReportsCacheKey, 30), getAllReports);
router.get('/:id', auth, getReportById);
router.put('/:id/status', auth, authorize('admin', 'authority'), updateReportStatus);
router.post(
  '/:id/after-image',
  auth,
  authorize('admin', 'authority'),
  upload.single('image'),
  processReportImage,
  addAfterImage
);
router.delete('/:id', auth, deleteReport);

module.exports = router;