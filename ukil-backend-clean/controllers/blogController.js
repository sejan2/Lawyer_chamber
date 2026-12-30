const fs   = require('fs');
const path = require('path');
const pool = require('../config/db');
const storage = require('../services/storage');
const PRACTICE_AREAS = require('../constants/practiceAreas');
const { VIDEO_EXT }  = require('../middleware/blogUpload');

const uploadDir = process.env.UPLOAD_PATH || './uploads';
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

const COLS = `b.id, b.title, b.caption, b.category, b.media_type, b.media_url, b.media_name, b.created_at,
              b.author_id, u.name AS author_name, u.role AS author_role,
              ap.photo_url AS author_photo, ap.designation AS author_designation`;
const FROM = `FROM blog_posts b
              JOIN users u ON u.id = b.author_id
              LEFT JOIN advocate_profiles ap ON ap.user_id = b.author_id`;

const fail = (res, err) => {
  if (err.code === '22P02') return res.status(404).json({ message: 'Not found' }); // malformed UUID
  return res.status(500).json({ message: err.message });
};
const removeFile = (mediaUrl) => {
  if (!mediaUrl) return;
  fs.unlink(path.join(uploadDir, path.basename(mediaUrl)), () => {});
  storage.removeFile(path.basename(mediaUrl));
};

// ── GET /api/blogs  (public) ────────────────────────────────────
// ?category=Family Law  &type=image|video  &page=1  &limit=9 (max 24)
const listBlogs = async (req, res) => {
  try {
    const page  = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit) || 9, 1), 24);
    const where = [];
    const params = [];
    if (req.query.category) { params.push(String(req.query.category).toLowerCase()); where.push(`lower(b.category) = $${params.length}`); }
    if (['image', 'video'].includes(req.query.type)) { params.push(req.query.type); where.push(`b.media_type = $${params.length}`); }
    const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const total = (await pool.query(`SELECT COUNT(*)::int AS n FROM blog_posts b ${clause}`, params)).rows[0].n;
    const rows = await pool.query(
      `SELECT ${COLS} ${FROM} ${clause}
       ORDER BY b.created_at DESC, b.id
       LIMIT ${limit} OFFSET ${(page - 1) * limit}`, params);

    return res.json({ success: true, posts: rows.rows, total, page, limit, has_more: page * limit < total });
  } catch (err) { return fail(res, err); }
};

// ── GET /api/blogs/categories  (public) ─────────────────────────
// Only practice areas that have at least one post — the filter chips on the homepage.
const getBlogCategories = async (req, res) => {
  try {
    const r = await pool.query(
      `SELECT category AS name, COUNT(*)::int AS count FROM blog_posts GROUP BY category ORDER BY count DESC, category`);
    return res.json({ success: true, categories: r.rows });
  } catch (err) { return fail(res, err); }
};

// ── GET /api/blogs/:id  (public) ────────────────────────────────
const getBlog = async (req, res) => {
  try {
    const r = await pool.query(`SELECT ${COLS} ${FROM} WHERE b.id = $1`, [req.params.id]);
    if (!r.rows.length) return res.status(404).json({ message: 'Post not found' });
    const post = r.rows[0];
    const related = await pool.query(
      `SELECT ${COLS} ${FROM} WHERE b.id <> $1
       ORDER BY (b.category = $2) DESC, b.created_at DESC LIMIT 3`, [post.id, post.category]);
    return res.json({ success: true, post, related: related.rows });
  } catch (err) { return fail(res, err); }
};

// ── POST /api/blogs  (approved advocate or admin) ───────────────
// multipart/form-data: media (one image or video), category, caption, title?
const createBlog = async (req, res) => {
  const file = req.file;
  const discard = () => file && fs.unlink(file.path, () => {});
  const reject = (status, message) => { discard(); return res.status(status).json({ message }); };
  try {
    if (!file) return reject(400, 'Choose a photo or video to upload');

    const category = String(req.body.category ?? '').trim();
    if (!PRACTICE_AREAS.includes(category)) return reject(400, 'Choose a practice area from the list');
    const caption = String(req.body.caption ?? '').trim();
    if (!caption) return reject(400, 'Add a caption');
    if (caption.length > 1000) return reject(400, 'Caption is too long (max 1000 characters)');
    const title = String(req.body.title ?? '').trim();
    if (title.length > 160) return reject(400, 'Title is too long (max 160 characters)');

    const isVideo = VIDEO_EXT.includes(path.extname(file.originalname).toLowerCase());
    if (!isVideo && file.size > MAX_IMAGE_BYTES) return reject(400, 'Images can be up to 10 MB');

    if (req.user.role === 'advocate') {
      const p = await pool.query(`SELECT status FROM advocate_profiles WHERE user_id=$1`, [req.user.id]);
      if (!p.rows.length || p.rows[0].status !== 'approved')
        return reject(403, 'Your advocate account must be approved before you can publish');
    }

    const ins = await pool.query(
      `INSERT INTO blog_posts (author_id, category, title, caption, media_type, media_url, media_name)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
      [req.user.id, category, title || null, caption, isVideo ? 'video' : 'image',
       `/uploads/${file.filename}`, Buffer.from(file.originalname, 'latin1').toString('utf8')]);
    const row = await pool.query(`SELECT ${COLS} ${FROM} WHERE b.id=$1`, [ins.rows[0].id]);
    return res.status(201).json({ success: true, post: row.rows[0] });
  } catch (err) { discard(); return fail(res, err); }
};

// ── GET /api/blogs/mine  (advocate: their posts · admin: every post) ──
const myBlogs = async (req, res) => {
  try {
    const own = req.user.role === 'admin' ? '' : 'WHERE b.author_id = $1';
    const r = await pool.query(
      `SELECT ${COLS} ${FROM} ${own} ORDER BY b.created_at DESC`, req.user.role === 'admin' ? [] : [req.user.id]);
    const posts = r.rows;
    return res.json({
      success: true, posts,
      counts: { total: posts.length, images: posts.filter((p) => p.media_type === 'image').length, videos: posts.filter((p) => p.media_type === 'video').length },
    });
  } catch (err) { return fail(res, err); }
};

// ── DELETE /api/blogs/:id  (the author, or an admin) ────────────
const deleteBlog = async (req, res) => {
  try {
    const r = await pool.query(`SELECT id, author_id, media_url FROM blog_posts WHERE id=$1`, [req.params.id]);
    const post = r.rows[0];
    if (!post) return res.status(404).json({ message: 'Post not found' });
    if (req.user.role !== 'admin' && post.author_id !== req.user.id)
      return res.status(403).json({ message: 'You can only delete your own posts' });
    await pool.query(`DELETE FROM blog_posts WHERE id=$1`, [post.id]);
    removeFile(post.media_url);
    return res.json({ success: true });
  } catch (err) { return fail(res, err); }
};

// ── PUT /api/blogs/:id  (the author, or an admin) ───────────────
// multipart/form-data, every field optional: category, title, caption, media (replaces the photo/video).
const updateBlog = async (req, res) => {
  const file = req.file;
  const discard = () => file && fs.unlink(file.path, () => {});
  const reject = (status, message) => { discard(); return res.status(status).json({ message }); };
  try {
    const r = await pool.query(`SELECT * FROM blog_posts WHERE id=$1`, [req.params.id]);
    const post = r.rows[0];
    if (!post) return reject(404, 'Post not found');
    if (req.user.role !== 'admin' && post.author_id !== req.user.id)
      return reject(403, 'You can only edit your own posts');

    let category = post.category;
    if (req.body.category !== undefined) {
      category = String(req.body.category).trim();
      if (!PRACTICE_AREAS.includes(category)) return reject(400, 'Choose a practice area from the list');
    }
    let caption = post.caption;
    if (req.body.caption !== undefined) {
      caption = String(req.body.caption).trim();
      if (!caption) return reject(400, 'Add a caption');
      if (caption.length > 1000) return reject(400, 'Caption is too long (max 1000 characters)');
    }
    let title = post.title;
    if (req.body.title !== undefined) {
      title = String(req.body.title).trim();
      if (title.length > 160) return reject(400, 'Title is too long (max 160 characters)');
      title = title || null;
    }

    let mediaType = post.media_type, mediaUrl = post.media_url, mediaName = post.media_name;
    if (file) {
      const isVideo = VIDEO_EXT.includes(path.extname(file.originalname).toLowerCase());
      if (!isVideo && file.size > MAX_IMAGE_BYTES) return reject(400, 'Images can be up to 10 MB');
      mediaType = isVideo ? 'video' : 'image';
      mediaUrl = `/uploads/${file.filename}`;
      mediaName = Buffer.from(file.originalname, 'latin1').toString('utf8');
    }

    await pool.query(
      `UPDATE blog_posts SET category=$1, title=$2, caption=$3, media_type=$4, media_url=$5, media_name=$6, updated_at=NOW()
       WHERE id=$7`,
      [category, title, caption, mediaType, mediaUrl, mediaName, post.id]);
    if (file) removeFile(post.media_url); // old media goes only after the new row is saved

    const row = await pool.query(`SELECT ${COLS} ${FROM} WHERE b.id=$1`, [post.id]);
    return res.json({ success: true, post: row.rows[0] });
  } catch (err) { discard(); return fail(res, err); }
};

module.exports = { listBlogs, getBlogCategories, getBlog, createBlog, myBlogs, deleteBlog, updateBlog };
