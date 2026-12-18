const path = require('path');
const fs = require('fs/promises');
const mongoose = require('mongoose');
const Report = require('../models/Report');
const { ReportValidationSchema, StatusUpdateSchema } = require('../models/Report');
const User = require('../models/User');
const { UPLOAD_DIR } = require('../middleware/upload');
const { invalidatePattern } = require('../config/redis');

const invalidateReportCaches = async () => {
  await Promise.all([
    invalidatePattern('cleanmap:reports:*'),
    invalidatePattern('cleanmap:stats'),
    invalidatePattern('cleanmap:leaderboard'),
  ]);
};

const emitReportEvent = (req, event, payload) => {
  const io = req.app && typeof req.app.get === 'function' ? req.app.get('io') : null;
  if (io) io.emit(event, payload);
};

const unlinkImageIfPresent = async (img) => {
  if (img && img.publicId) {
    await fs.unlink(path.join(UPLOAD_DIR, path.basename(img.publicId))).catch(() => {});
  }
};

// Create a new report
const createReport = async (req, res) => {
  try {
    let parsedLocation = req.body.location;
    if (typeof parsedLocation === 'string') {
      try {
        parsedLocation = JSON.parse(parsedLocation);
      } catch (parseErr) {
        await unlinkImageIfPresent(req.processedImage);
        return res.status(400).json({
          success: false,
          message: 'Invalid location JSON format',
        });
      }
    }

    const validationResult = ReportValidationSchema.safeParse({
      garbageType: req.body.garbageType,
      description: req.body.description,
      priority: req.body.priority,
      location:
        parsedLocation && parsedLocation.coordinates
          ? {
              coordinates: parsedLocation.coordinates,
              address: parsedLocation.address,
            }
          : undefined,
    });

    if (!validationResult.success) {
      await unlinkImageIfPresent(req.processedImage);
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: validationResult.error.issues,
      });
    }

    const { garbageType, description, priority, location } = validationResult.data;
    const images = req.processedImage ? [req.processedImage] : [];

    const report = new Report({
      reporter: req.user._id,
      garbageType,
      description,
      priority,
      location: {
        type: 'Point',
        coordinates: location.coordinates,
        address: location.address,
      },
      images,
    });

    await report.save();
    await User.findByIdAndUpdate(req.user._id, { $inc: { ecoPoints: 10 } });
    await invalidateReportCaches();

    const populatedReport = await Report.findById(report._id).populate(
      'reporter',
      'name email phone role'
    );

    emitReportEvent(req, 'report:created', populatedReport);

    res.status(201).json({
      success: true,
      message: 'Report created successfully',
      data: populatedReport,
    });
  } catch (error) {
    await unlinkImageIfPresent(req.processedImage);
    console.error('Create report error:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating report',
      error: error.message,
    });
  }
};

// Get all reports with pagination and filtering
const getAllReports = async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 100);
    const skip = (page - 1) * limit;

    const filter = {};
    if (typeof req.query.status === 'string' && req.query.status) {
      filter.status = req.query.status;
    }
    if (typeof req.query.priority === 'string' && req.query.priority) {
      filter.priority = req.query.priority;
    }
    if (typeof req.query.garbageType === 'string' && req.query.garbageType) {
      filter.garbageType = req.query.garbageType;
    }

    if (req.query.longitude !== undefined && req.query.latitude !== undefined) {
      const longitude = parseFloat(req.query.longitude);
      const latitude = parseFloat(req.query.latitude);
      const radiusKm = parseFloat(req.query.radiusKm) || 5;

      if (!Number.isNaN(longitude) && !Number.isNaN(latitude)) {
        filter.location = {
          $geoWithin: {$centerSphere: [[longitude, latitude], radiusKm / 6378.1],
          },
        };
      }
    }

    const [reports, total] = await Promise.all([
      Report.find(filter)
        .populate('reporter', 'name email phone role')
        .populate('assignedTo', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Report.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      message: 'Reports retrieved successfully',
      data: reports,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Get all reports error:', error);
    res.status(500).json({
      success: false,
      message: 'Error retrieving reports',
      error: error.message,
    });
  }
};

// Get report by ID
const getReportById = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid report ID' });
    }

    const report = await Report.findById(req.params.id)
      .populate('reporter', 'name email phone role')
      .populate('assignedTo', 'name email');

    if (!report) {
      return res.status(404).json({ success: false, message: 'Report not found' });
    }

    res.status(200).json({
      success: true,
      message: 'Report retrieved successfully',
      data: report,
    });
  } catch (error) {
    console.error('Get report by ID error:', error);
    res.status(500).json({
      success: false,
      message: 'Error retrieving report',
      error: error.message,
    });
  }
};

// Update report status (admin / authority only via route middleware)
const updateReportStatus = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid report ID' });
    }

    const parsed = StatusUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status. Must be one of: pending, verified, in_progress, resolved, rejected',
        errors: parsed.error.issues,
      });
    }

    const update = { status: parsed.data.status };
    if (parsed.data.assignedTo && mongoose.Types.ObjectId.isValid(parsed.data.assignedTo)) {
      update.assignedTo = parsed.data.assignedTo;
    }
    if (parsed.data.status === 'resolved') {
      update.resolvedAt = new Date();
    }

    const report = await Report.findByIdAndUpdate(req.params.id, update, {
      new: true,
      runValidators: true,
    })
      .populate('reporter', 'name email phone role')
      .populate('assignedTo', 'name email');

    if (!report) {
      return res.status(404).json({ success: false, message: 'Report not found' });
    }

    await invalidateReportCaches();
    emitReportEvent(req, 'report:updated', report);

    res.status(200).json({
      success: true,
      message: 'Report status updated successfully',
      data: report,
    });
  } catch (error) {
    console.error('Update report status error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating report status',
      error: error.message,
    });
  }
};

// Upload after-cleanup proof image (admin / authority only via route middleware)
const addAfterImage = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      await unlinkImageIfPresent(req.processedImage);
      return res.status(400).json({ success: false, message: 'Invalid report ID' });
    }

    if (!req.processedImage) {
      return res.status(400).json({ success: false, message: 'Cleanup image is required' });
    }

    const report = await Report.findById(req.params.id);
    if (!report) {
      await unlinkImageIfPresent(req.processedImage);
      return res.status(404).json({ success: false, message: 'Report not found' });
    }

    report.afterImages.push(req.processedImage);
    if (req.body.markResolved !== 'false') {
      report.status = 'resolved';
      report.resolvedAt = new Date();
    }
    await report.save();
    await invalidateReportCaches();

    const populated = await Report.findById(report._id)
      .populate('reporter', 'name email phone role')
      .populate('assignedTo', 'name email');

    emitReportEvent(req, 'report:updated', populated);

    res.status(200).json({
      success: true,
      message: 'After-cleanup photo uploaded successfully',
      data: populated,
    });
  } catch (error) {
    await unlinkImageIfPresent(req.processedImage);
    console.error('Upload after image error:', error);
    res.status(500).json({
      success: false,
      message: 'Error uploading cleanup photo',
      error: error.message,
    });
  }
};

// Delete a report (owner, admin, or authority)
const deleteReport = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid report ID' });
    }

    const report = await Report.findById(req.params.id);
    if (!report) {
      return res.status(404).json({ success: false, message: 'Report not found' });
    }

    const isOwner = report.reporter.toString() === req.user._id.toString();
    const isStaff = req.user.role === 'admin' || req.user.role === 'authority';
    if (!isOwner && !isStaff) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Not authorized to delete this report.',
      });
    }

    const allImages = [...(report.images || []), ...(report.afterImages || [])];
    for (const img of allImages) {
      await unlinkImageIfPresent(img);
    }

    await report.deleteOne();
    await invalidateReportCaches();
    emitReportEvent(req, 'report:deleted', { id: req.params.id });

    res.status(200).json({
      success: true,
      message: 'Report deleted successfully',
      data: report,
    });
  } catch (error) {
    console.error('Delete report error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting report',
      error: error.message,
    });
  }
};

// Get reports submitted by the logged-in user
const getUserReports = async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 100);
    const skip = (page - 1) * limit;

    const [reports, total] = await Promise.all([
      Report.find({ reporter: req.user._id })
        .populate('reporter', 'name email phone role')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Report.countDocuments({ reporter: req.user._id }),
    ]);

    res.status(200).json({
      success: true,
      message: 'User reports retrieved successfully',
      data: reports,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Get user reports error:', error);
    res.status(500).json({
      success: false,
      message: 'Error retrieving user reports',
      error: error.message,
    });
  }
};

// Aggregated report statistics for dashboard charts
const getReportStats = async (req, res) => {
  try {
    const [byStatus, byType, total] = await Promise.all([
      Report.aggregate([{ $group: { _id: '$status', count: {$sum: 1 } } }]),
      Report.aggregate([{ $group: { _id: '$garbageType', count: {$sum: 1 } } }]),
      Report.countDocuments(),
    ]);

    res.status(200).json({
      success: true,
      data: {
        total,
        byStatus: byStatus.map((s) => ({ name: s._id, count: s.count })),
        byType: byType.map((t) => ({ name: t._id, count: t.count })),
      },
    });
  } catch (error) {
    console.error('Get report stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Error retrieving statistics',
      error: error.message,
    });
  }
};

// Top 20 Eco Points leaderboard (no email or password exposed)
const getLeaderboard = async (req, res) => {
  try {
    const leaders = await User.find({ isActive: { $ne: false } })
      .select('_id name ecoPoints role')
      .sort({ ecoPoints: -1, createdAt: 1 })
      .limit(20)
      .lean();

    res.status(200).json({
      success: true,
      message: 'Leaderboard retrieved successfully',
      data: leaders,
    });
  } catch (error) {
    console.error('Get leaderboard error:', error);
    res.status(500).json({
      success: false,
      message: 'Error retrieving leaderboard',
      error: error.message,
    });
  }
};

module.exports = {
  createReport,
  getAllReports,
  getReportById,
  updateReportStatus,
  addAfterImage,
  deleteReport,
  getUserReports,
  getReportStats,
  getLeaderboard,
};