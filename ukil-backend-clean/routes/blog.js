const express   = require('express');
const router    = express.Router();
const protect   = require('../middleware/auth');
const authorize = require('../middleware/roles');
const upload    = require('../middleware/blogUpload');
const { listBlogs, getBlogCategories, getBlog, createBlog, myBlogs, deleteBlog, updateBlog } = require('../controllers/blogController');

// Turns multer's errors (wrong type, too big) into a clean 400.
const uploadMedia = (req, res, next) =>
  upload.single('media')(req, res, (err) => {
    if (!err) return next();
    const message = err.code === 'LIMIT_FILE_SIZE' ? `That file is too large (videos can be up to ${upload.MAX_MB} MB)` : err.message;
    return res.status(400).json({ message });
  });

// Public — the homepage "Legal Insights" section and the blog pages. No auth here,
// and this router is mounted before the ones that call router.use(protect).
router.get('/',           listBlogs);
router.get('/categories', getBlogCategories);

// Advocate / admin. (/mine must come before /:id.)
router.get('/mine',       protect, authorize('advocate', 'admin'), myBlogs);
router.post('/',          protect, authorize('advocate', 'admin'), uploadMedia, createBlog);

router.get('/:id',        getBlog);
router.put('/:id',        protect, authorize('advocate', 'admin'), uploadMedia, updateBlog);
router.delete('/:id',     protect, authorize('advocate', 'admin'), deleteBlog);

module.exports = router;
