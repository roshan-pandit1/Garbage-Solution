const mongoose = require('mongoose');
const { z } = require('zod');

const reportSchema = new mongoose.Schema({
  reporter: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  location: {
    type: {
      type: String,
      default: 'Point'
    },
    coordinates: {
      type: [Number], // [longitude, latitude]
      index: '2dsphere',
      required: true
    }
  },
  garbageType: {
    type: String,
    required: true,
    enum: ['plastic', 'glass', 'metal', 'paper', 'organic', 'electronic', 'hazardous', 'other']
  },
  description: {
    type: String,
    trim: true,
    maxlength: 1000
  },
  images: [{
    url: {
      type: String,
      required: true
    },
    publicId: {
      type: String
    }
  }],
  status: {
    type: String,
    enum: ['pending', 'verified', 'in_progress', 'resolved', 'rejected'],
    default: 'pending'
  },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high', 'critical'],
    default: 'medium'
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  },
  resolvedAt: {
    type: Date
  },
  assignedTo: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
});

// Add indexes
reportSchema.index({ location: '2dsphere' });
reportSchema.index({ createdAt: -1 });
reportSchema.index({ status: 1 });
reportSchema.index({ priority: 1 });
reportSchema.index({ reporter: 1 });

// Validation middleware
reportSchema.pre('save', function(next) {
  // Validate coordinates
  if (this.location && this.location.coordinates) {
    const [longitude, latitude] = this.location.coordinates;
    if (longitude < -180 || longitude > 180) {
      return next(new Error('Invalid longitude'));
    }
    if (latitude < -90 || latitude > 90) {
      return next(new Error('Invalid latitude'));
    }
  }
  
  // Update updatedAt field
  this.updatedAt = Date.now();
  
  next();
});

// Zod validation schema for reports
const ReportValidationSchema = z.object({
  garbageType: z.enum(['plastic', 'glass', 'metal', 'paper', 'organic', 'electronic', 'hazardous', 'other']),
  description: z.string().max(1000).optional(),
  location: z.object({
    coordinates: z.array(z.number(), { min: 2, max: 2 }).refine(
      coords => coords.length === 2 && 
                coords[0] >= -180 && coords[0] <= 180 && 
                coords[1] >= -90 && coords[1] <= 90,
      'Invalid coordinates'
    )
  }),
  priority: z.enum(['low', 'medium', 'high', 'critical']).optional()
});

module.exports = mongoose.model('Report', reportSchema);
module.exports.ReportValidationSchema = ReportValidationSchema;