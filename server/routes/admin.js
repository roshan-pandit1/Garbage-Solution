const express = require('express');
const router = express.Router();
const { getAllUsers, updateUserRole, exportReportsCsv } = require('../controllers/adminController');
const { auth, authorize } = require('../middleware/authMiddleware');

router.get('/users', auth, authorize('admin', 'authority'), getAllUsers);
router.put('/users/:id/role', auth, authorize('admin'), updateUserRole);
router.get('/reports/export', auth, authorize('admin', 'authority'), exportReportsCsv);

module.exports = router;