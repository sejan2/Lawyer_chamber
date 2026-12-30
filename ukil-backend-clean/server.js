require('dotenv').config();
const express      = require('express');
const cors         = require('cors');
const path         = require('path');
const errorHandler = require('./middleware/errorHandler');
const storage      = require('./services/storage');

const app = express();

// ── Middleware ─────────────────────────────────────────────────
app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
// Database-e path age-r motoi '/uploads/<name>' thake; ekhane Supabase-er link-e pathano hoy.
app.get('/uploads/:name', async (req, res, next) => {
  if (!storage.enabled) return next();
  try {
    const url = await storage.signedUrl(path.basename(req.params.name));
    if (!url) return next(); // Storage-e nei, local folder dekho
    res.set('Cache-Control', 'private, max-age=300');
    return res.redirect(url);
  } catch (err) { return next(err); }
});
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ── Health check ───────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', app: 'Ukil API', version: '1.0.0' });
});

// ── Routes (ORDER MATTERS — specific before wildcard) ──────────
app.use('/api/auth',          require('./routes/auth'));
app.use('/api/admin',         require('./routes/admin'));
app.use('/api/advocates/me',  require('./routes/advocate'));  // ← must be BEFORE /api/advocates
app.use('/api/advocates',     require('./routes/user'));
app.use('/api/cases',         require('./routes/cases'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/blogs',         require('./routes/blog'));        // blog: public reads, advocate/admin writes
app.use('/api',               require('./routes/casePlan'));    // case plan + stage tracking
app.use('/api',               require('./routes/court'));       // court workflow
app.use('/api',               require('./routes/timeline'));    // timeline + chat

// ── 404 ────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ message: `Route ${req.originalUrl} not found` });
});

// ── Global error handler ───────────────────────────────────────
app.use(errorHandler);

// ── Start ──────────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;
const ensureCasePlanTables = require('./models/ensureCasePlanTables');
const ensureBlogTables     = require('./models/ensureBlogTables');
const ensureAdvocateExtras = require('./models/ensureAdvocateExtras');

// Make sure the case-plan tables exist (no-op if they do), then start listening.
// A failure here is logged but doesn't stop the server — the rest of the API still works.
ensureCasePlanTables()
  .then(() => ensureBlogTables())
  .then(() => ensureAdvocateExtras())
  .then(() => console.log('✅ Case-plan + blog + advocate/AI tables ready'))
  .catch((err) => console.error('⚠️  Could not verify case-plan/blog tables:', err.message, '\n   Run: node models/migrate.js'))
  .finally(() => {
    app.listen(PORT, () => {
      console.log(`🗂  File storage: ${storage.enabled ? `Supabase (${storage.BUCKET})` : 'local uploads/ folder'}`);
      console.log(`\n🚀 Ukil API running at http://localhost:${PORT}`);
      console.log(`📋 Health check: http://localhost:${PORT}/api/health\n`);
    });
  });