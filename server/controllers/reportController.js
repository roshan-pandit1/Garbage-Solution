const Report = require('../models/Report');
const User = require('../models/User');
const { ReportValidationSchema } = require('../models/Report');

// Create a new report
const createReport = async (req, res) => {
  try {
    let parsedLocation = req.body.location;
    if (typeof parsedLocation === 'string') {
      try {
        parsedLocation = JSON.parse(parsedLocation);
      } catch (parseErr) {
        return res.status(400).json({
          success: false,
          message: 'Invalid location JSON format'
        });
      }
    }

    const validationResult = ReportValidationSchema.safeParse({
      garbageType: req.body.garbageType,
      description: req.body.description,
      location: parsedLocation && parsedLocation.coordinates
        ? { coordinates: parsedLocation.coordinates }
        : undefined,
      priority: req.body.priority
    });

    if (!validationResult.success) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: validationResult.error.issues
      });
    }

    const { garbageType, description, priority } = req.body;
    const userId = req.user._id;

    const images = req.processedImage ? [req.processedImage] : [];

    const report = new Report({
      reporter: userId,
      garbageType,
      description,
      location: {
        type: 'Point',
        coordinates: parsedLocation.coordinates
      },
      priority,
      images
    });

    await report.save();

    const populatedReport = await Report.findById(report._id).populate('reporter', 'name email phone');

    res.status(201).json({
      success: true,
      message: 'Report created successfully',
      data: populatedReport
    });
  } catch (error) {
    console.error('Create report error:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating report',
      error: error.message
    });
  }
};

// Get all reports with pagination and filtering
const getAllReports = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    // Build filter object
    const filter = {};
    
    if (req.query.status) {
      filter.status = req.query.status;
    }
    
    if (req.query.priority) {
      filter.priority = req.query.priority;
    }
    
    if (req.query.garbageType) {
      filter.garbageType = req.query.garbageType;
    }

    // Add location-based search if coordinates are provided
    if (req.query.longitude && req.query.latitude) {
      const longitude = parseFloat(req.query.longitude);
      const latitude = parseFloat(req.query.latitude);
      
      if (!isNaN(longitude) && !isNaN(latitude)) {
        filter.location = {
          $near: {
            $geometry: {
              type: "Point",
              coordinates: [longitude, latitude]
            },
            $maxDistance: 5000 // 5km radius
          }
        };
      }
    }

    const reports = await Report.find(filter)
      .populate('reporter', 'name email phone')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);
    
    const total = await Report.countDocuments(filter);

    res.status(200).json({
      success: true,
      message: 'Reports retrieved successfully',
      data: reports,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Get all reports error:', error);
    res.status(500).json({
      success: false,
      message: 'Error retrieving reports',
      error: error.message
    });
  }
};

// Get report by ID
const getReportById = async (req, res) => {
  try {
    const report = await Report.findById(req.params.id)
      .populate('reporter', 'name email phone');
    
    if (!report) {
      return res.status(404).json({
        success: false,
        message: 'Report not found'
      });
    }
    
    res.status(200).json({
      success: true,
      message: 'Report retrieved successfully',
      data: report
    });
  } catch (error) {
    console.error('Get report by ID error:', error);
    res.status(500).json({
      success: false,
      message: 'Error retrieving report',
      error: error.message
    });
  }
};

// Update report status (admin only)
const updateReportStatus = async (req, res) => {
  try {
    const { status } = req.body;
    
    // Validate status value
    const validStatuses = ['pending', 'in_progress', 'resolved', 'rejected'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status. Must be one of: pending, in_progress, resolved, rejected'
      });
    }

    const report = await Report.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    ).populate('reporter', 'name email phone');
    
    if (!report) {
      return res.status(404).json({
        success: false,
        message: 'Report not found'
      });
    }
    
    res.status(200).json({
      success: true,
      message: 'Report status updated successfully',
      data: report
    });
  } catch (error) {
    console.error('Update report status error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating report status',
      error: error.message
    });
  }
};

// Delete a report (admin only)
const deleteReport = async (req, res) => {
  try {
    const report = await Report.findByIdAndDelete(req.params.id);
    
    if (!report) {
      return res.status(404).json({
        success: false,
        message: 'Report not found'
      });
    }
    
    res.status(200).json({
      success: true,
      message: 'Report deleted successfully',
      data: report
    });
  } catch (error) {
    console.error('Delete report error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting report',
      error: error.message
    });
  }
};

// Get reports by user
const getUserReports = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const reports = await Report.find({ reporter: req.user._id })
      .populate('reporter', 'name email phone')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);
    
    const total = await Report.countDocuments({ reporter: req.user._id });

    res.status(200).json({
      success: true,
      message: 'User reports retrieved successfully',
      data: reports,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Get user reports error:', error);
    res.status(500).json({
      success: false,
      message: 'Error retrieving user reports',
      error: error.message
    });
  }
};

module.exports = {
  createReport,
  getAllReports,
  getReportById,
  updateReportStatus,
  deleteReport,
  getUserReports
};