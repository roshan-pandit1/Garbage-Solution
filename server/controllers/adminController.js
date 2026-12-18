const mongoose = require('mongoose');
const { z } = require('zod');
const User = require('../models/User');
const Report = require('../models/Report');
const { invalidatePattern } = require('../config/redis');

const UserUpdateSchema = z.object({
  role: z.enum(['user', 'authority', 'admin']).optional(),
  isActive: z.boolean().optional(),
});

const csvCell = (value) => {
  if (value === undefined || value === null) return '""';
  let str = String(value);
  if (typeof value === 'string' && /^[=+\-@\t\r\n]/.test(str)) {
    str = "'" + str;
  }
  return '"' + str.replace(/"/g, '""') + '"';
};

// List users (admin / authority)
const getAllUsers = async (req, res) => {
  try {
    const users = await User.find()
      .select('-password')
      .sort({ createdAt: -1 })
      .limit(200);

    res.status(200).json({
      success: true,
      count: users.length,
      data: users,
    });
  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({ success: false, message: 'Error retrieving users' });
  }
};

// Update user role or active status (admin only)
const updateUserRole = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID' });
    }

    const parsed = UserUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: 'Invalid user update payload',
        errors: parsed.error.issues,
      });
    }

    if (parsed.data.role === undefined && parsed.data.isActive === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Provide role or isActive to update.',
      });
    }

    if (
      req.params.id === req.user._id.toString() &&
      ((parsed.data.role && parsed.data.role !== 'admin') || parsed.data.isActive === false)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Admins cannot demote or deactivate their own account',
      });
    }

    const update = {};
    if (parsed.data.role !== undefined) update.role = parsed.data.role;
    if (parsed.data.isActive !== undefined) update.isActive = parsed.data.isActive;

    const user = await User.findByIdAndUpdate(req.params.id, update, {
      new: true,
      runValidators: true,
    }).select('-password');

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    await invalidatePattern('cleanmap:leaderboard');

    res.status(200).json({
      success: true,
      message: 'User updated successfully',
      data: user,
    });
  } catch (error) {
    console.error('Update user role error:', error);
    res.status(500).json({ success: false, message: 'Error updating user' });
  }
};

// Export filtered reports as CSV (admin / authority)
const exportReportsCsv = async (req, res) => {
  try {
    const filter = {};
    if (typeof req.query.status === 'string' && req.query.status) {
      filter.status = req.query.status;
    }
    if (typeof req.query.garbageType === 'string' && req.query.garbageType) {
      filter.garbageType = req.query.garbageType;
    }
    if (typeof req.query.priority === 'string' && req.query.priority) {
      filter.priority = req.query.priority;
    }

    const reports = await Report.find(filter)
      .populate('reporter', 'name email')
      .sort({ createdAt: -1 })
      .limit(1000);

    const headers = [
      'ID',
      'Category',
      'Status',
      'Priority',
      'Description',
      'Address',
      'Longitude',
      'Latitude',
      'Reporter Name',
      'Reporter Email',
      'Before Photos',
      'After Photos',
      'Created At',
      'Resolved At',
    ];

    const rows = reports.map((r) => {
      const coords = (r.location && r.location.coordinates) || ['', ''];
      return [
        csvCell(String(r._id)),
        csvCell(r.garbageType),
        csvCell(r.status),
        csvCell(r.priority),
        csvCell(r.description),
        csvCell(r.location && r.location.address),
        csvCell(coords[0]),
        csvCell(coords[1]),
        csvCell(r.reporter && r.reporter.name),
        csvCell(r.reporter && r.reporter.email),
        csvCell((r.images || []).length),
        csvCell((r.afterImages || []).length),
        csvCell(r.createdAt ? new Date(r.createdAt).toISOString() : ''),
        csvCell(r.resolvedAt ? new Date(r.resolvedAt).toISOString() : ''),
      ].join(',');
    });

    const csv = [headers.map(csvCell).join(','), ...rows].join('\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="cleanmap-reports.csv"');
    res.status(200).send(csv);
  } catch (error) {
    console.error('Export CSV error:', error);
    res.status(500).json({ success: false, message: 'Error exporting CSV' });
  }
};

module.exports = { getAllUsers, updateUserRole, exportReportsCsv };