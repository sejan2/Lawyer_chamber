const pool = require('../config/db');

// Blog posts (image or video + caption, filed under a practice area).
// IF NOT EXISTS, so it is safe to run on every start; models/migrate.js creates the same table.
const ensureBlogTables = async () => {
  await pool.query(`CREATE TABLE IF NOT EXISTS blog_posts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    author_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    category VARCHAR(100) NOT NULL, title VARCHAR(160), caption TEXT NOT NULL,
    media_type VARCHAR(10) NOT NULL CHECK (media_type IN ('image','video')),
    media_url VARCHAR(255) NOT NULL, media_name VARCHAR(255),
    created_at TIMESTAMP DEFAULT NOW(), updated_at TIMESTAMP DEFAULT NOW())`);
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_blog_posts_created ON blog_posts(created_at DESC)`);
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_blog_posts_category ON blog_posts(category)`);
};

module.exports = ensureBlogTables;
