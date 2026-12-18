const mongoose = require('mongoose');
const { z } = require('zod');

const GARBAGE_TYPES = [
  'plastic', 'glass', 'metal', 'paper', 'organic', 'electronic', 'hazardous', 'other',
];
const REPORT_STATUSES = ['pending', 'verified', 'in_progress', 'resolved', 'rejected'];
const PRIORITIES = ['low', 'medium', 'high', 'critical'];

const imageSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    publicId: { type: String },
  },
  { _id: false }
);

const reportSchema = new mongoose.Schema(
  {
    reporter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
        required: true,
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        required: true,
      },
      address: {
        type: String,
        trim: true,
        maxlength: 250,
      },
    },
    garbageType: {
      type: String,
      required: true,
      enum: GARBAGE_TYPES,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 1000,
    },
    images: [imageSchema],
    afterImages: [imageSchema],
    status: {
      type: String,
      enum: REPORT_STATUSES,
      default: 'pending',
    },
    priority: {
      type: String,
      enum: PRIORITIES,
      default: 'medium',
    },
    resolvedAt: { type: Date },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

reportSchema.index({ location: '2dsphere' });
reportSchema.index({ createdAt: -1 });
reportSchema.index({ status: 1 });
reportSchema.index({ priority: 1 });
reportSchema.index({ reporter: 1 });

const ReportValidationSchema = z.object({
  garbageType: z.enum(GARBAGE_TYPES),
  description: z.string().trim().max(1000).optional(),
  priority: z.enum(PRIORITIES).optional().default('medium'),
  location: z.object({
    coordinates: z.tuple([
      z.number().min(-180, 'Invalid longitude').max(180, 'Invalid longitude'),
      z.number().min(-90, 'Invalid latitude').max(90, 'Invalid latitude'),
    ]),
    address: z.string().trim().max(250).optional(),
  }),
});

const StatusUpdateSchema = z.object({
  status: z.enum(REPORT_STATUSES),
  assignedTo: z.string().optional(),
});

const Report = mongoose.model('Report', reportSchema);

module.exports = Report;
module.exports.ReportValidationSchema = ReportValidationSchema;
module.exports.StatusUpdateSchema = StatusUpdateSchema;