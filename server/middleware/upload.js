const path = require('path');
const fs = require('fs/promises');
const crypto = require('crypto');
const multer = require('multer');
const sharp = require('sharp');

const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');
const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);

const storage = multer.memoryStorage();
const upload = multer({
  storage: storage,
  limits: {
    fileSize: Number(process.env.MAX_FILE_SIZE) || 5 * 1024 * 1024,
  },
  fileFilter: (req, file, cb) => {
    if (ALLOWED_MIME.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  },
});

const processReportImage = async (req, res, next) => {
  if (!req.file) return next();

  try {
    await fs.mkdir(UPLOAD_DIR, { recursive: true });
    const filename = Date.now() + '-' + crypto.randomBytes(8).toString('hex') + '.webp';
    const outputPath = path.join(UPLOAD_DIR, filename);

    await sharp(req.file.buffer)
      .rotate()
      .resize(1280, 1280, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 80 })
      .toFile(outputPath);

    req.processedImage = {
      url: '/uploads/' + filename,
      publicId: filename,
    };
    next();
  } catch (err) {
    return res.status(400).json({
      success: false,
      message: 'Invalid or corrupted image file',
    });
  }
};

module.exports = { upload, processReportImage, UPLOAD_DIR };