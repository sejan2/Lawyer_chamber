const multer = require('multer');
const path   = require('path');
const fs     = require('fs');
const { withStorage } = require('../services/storage');

const uploadDir = process.env.UPLOAD_PATH || './uploads';
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const IMAGE_EXT = ['.jpg', '.jpeg', '.png', '.webp'];
const VIDEO_EXT = ['.mp4', '.webm', '.mov'];
const MAX_MB    = parseInt(process.env.BLOG_MAX_MEDIA_MB) || 50; // videos; images are capped at 10 MB in the controller

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `blog-${unique}${path.extname(file.originalname).toLowerCase()}`);
  },
});

// Extension and the browser-reported type must agree, so a renamed file
// (e.g. an .exe called photo.jpg) is turned away.
const fileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  const okImage = IMAGE_EXT.includes(ext) && file.mimetype.startsWith('image/');
  const okVideo = VIDEO_EXT.includes(ext) && file.mimetype.startsWith('video/');
  if (okImage || okVideo) return cb(null, true);
  return cb(new Error('Use a jpg, png or webp image, or an mp4, webm or mov video'));
};

module.exports = withStorage(multer({ storage, fileFilter, limits: { fileSize: MAX_MB * 1024 * 1024 } }));
module.exports.IMAGE_EXT = IMAGE_EXT;
module.exports.VIDEO_EXT = VIDEO_EXT;
module.exports.MAX_MB = MAX_MB;
