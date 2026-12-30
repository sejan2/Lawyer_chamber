require('dotenv').config();
const pool = require('../config/db');

const runAllMigrations = async () => {
  console.log('\n🚀 Ukil — running full database setup...\n');
  try {
    await pool.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp";`);
    console.log('✅ uuid extension ready');

    await pool.query(`CREATE TABLE IF NOT EXISTS users (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), name VARCHAR(100) NOT NULL, email VARCHAR(150) UNIQUE NOT NULL, password VARCHAR(255) NOT NULL, role VARCHAR(20) NOT NULL CHECK (role IN ('user','advocate','admin')), is_active BOOLEAN DEFAULT TRUE, created_at TIMESTAMP DEFAULT NOW(), updated_at TIMESTAMP DEFAULT NOW());`);
    console.log('✅ users');

    await pool.query(`CREATE TABLE IF NOT EXISTS advocate_profiles (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE, status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')), bar_number VARCHAR(100), phone VARCHAR(20), photo_url VARCHAR(255), location VARCHAR(150), district VARCHAR(100), division VARCHAR(100), practice_areas TEXT[], bio TEXT, experience_years INT DEFAULT 0, court_name VARCHAR(150), created_at TIMESTAMP DEFAULT NOW(), updated_at TIMESTAMP DEFAULT NOW());`);
    console.log('✅ advocate_profiles');

    // profile_status is read/written by adminController and advocateController but was
    // never created above — added here (idempotent) so profile approval actually works.
    // designation is new: a display title like "Assistant Attorney General".
    await pool.query(`ALTER TABLE advocate_profiles ADD COLUMN IF NOT EXISTS profile_status VARCHAR(20) DEFAULT 'pending' CHECK (profile_status IN ('pending','approved','rejected'));`);
    await pool.query(`ALTER TABLE advocate_profiles ADD COLUMN IF NOT EXISTS designation VARCHAR(150);`);
    console.log('✅ advocate_profiles.profile_status / designation');

    await pool.query(`CREATE TABLE IF NOT EXISTS cases (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE, advocate_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE, title VARCHAR(200) NOT NULL, description TEXT, status VARCHAR(30) DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','in_progress','closed')), files TEXT[], created_at TIMESTAMP DEFAULT NOW(), updated_at TIMESTAMP DEFAULT NOW());`);
    console.log('✅ cases');

    await pool.query(`CREATE TABLE IF NOT EXISTS case_messages (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), case_id UUID NOT NULL REFERENCES cases(id) ON DELETE CASCADE, sender_id UUID NOT NULL REFERENCES users(id), message TEXT NOT NULL, created_at TIMESTAMP DEFAULT NOW());`);
    console.log('✅ case_messages');

    await pool.query(`CREATE TABLE IF NOT EXISTS notifications (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE, type VARCHAR(50) NOT NULL, title VARCHAR(200) NOT NULL, body TEXT, is_read BOOLEAN DEFAULT FALSE, meta JSONB, created_at TIMESTAMP DEFAULT NOW());`);
    console.log('✅ notifications');

    await pool.query(`CREATE TABLE IF NOT EXISTS payments (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), case_id UUID UNIQUE NOT NULL REFERENCES cases(id) ON DELETE CASCADE, advocate_id UUID NOT NULL REFERENCES users(id), user_id UUID NOT NULL REFERENCES users(id), amount NUMERIC(10,2), method VARCHAR(50), account_number VARCHAR(100), instructions TEXT, status VARCHAR(20) DEFAULT 'unpaid' CHECK (status IN ('unpaid','paid','refunded')), created_at TIMESTAMP DEFAULT NOW(), updated_at TIMESTAMP DEFAULT NOW());`);
    console.log('✅ payments');

    await pool.query(`CREATE TABLE IF NOT EXISTS case_court_info (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), case_id UUID UNIQUE NOT NULL REFERENCES cases(id) ON DELETE CASCADE, court_name VARCHAR(200), court_number VARCHAR(50), judge_name VARCHAR(150), case_number VARCHAR(100), filing_date DATE, case_type VARCHAR(100), district VARCHAR(100), notes TEXT, created_at TIMESTAMP DEFAULT NOW(), updated_at TIMESTAMP DEFAULT NOW());`);
    console.log('✅ case_court_info');

    await pool.query(`CREATE TABLE IF NOT EXISTS hearings (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), case_id UUID NOT NULL REFERENCES cases(id) ON DELETE CASCADE, hearing_number INT NOT NULL DEFAULT 1, hearing_type VARCHAR(50) NOT NULL CHECK (hearing_type IN ('summons','document_submission','argument','evidence','witness_examination','final_argument','order','judgment','other')), scheduled_date DATE NOT NULL, actual_date DATE, court_note TEXT, outcome VARCHAR(50) DEFAULT 'pending' CHECK (outcome IN ('pending','adjourned','argument_heard','evidence_submitted','witness_examined','order_passed','final_argument','judgment_delivered','cancelled')), next_date DATE, adjournment_reason TEXT, is_fee_charged BOOLEAN DEFAULT FALSE, fee_amount NUMERIC(10,2), created_by UUID NOT NULL REFERENCES users(id), created_at TIMESTAMP DEFAULT NOW(), updated_at TIMESTAMP DEFAULT NOW());`);
    console.log('✅ hearings');

    await pool.query(`CREATE TABLE IF NOT EXISTS hearing_documents (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), hearing_id UUID NOT NULL REFERENCES hearings(id) ON DELETE CASCADE, case_id UUID NOT NULL REFERENCES cases(id) ON DELETE CASCADE, uploaded_by UUID NOT NULL REFERENCES users(id), uploader_role VARCHAR(20) NOT NULL CHECK (uploader_role IN ('user','advocate','admin')), doc_type VARCHAR(100), title VARCHAR(200) NOT NULL, file_url VARCHAR(255) NOT NULL, description TEXT, created_at TIMESTAMP DEFAULT NOW());`);
    console.log('✅ hearing_documents');

    await pool.query(`CREATE TABLE IF NOT EXISTS witnesses (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), hearing_id UUID NOT NULL REFERENCES hearings(id) ON DELETE CASCADE, case_id UUID NOT NULL REFERENCES cases(id) ON DELETE CASCADE, name VARCHAR(150) NOT NULL, side VARCHAR(20) NOT NULL CHECK (side IN ('plaintiff','defendant')), statement_summary TEXT, affidavit_url VARCHAR(255), examined BOOLEAN DEFAULT FALSE, created_at TIMESTAMP DEFAULT NOW());`);
    console.log('✅ witnesses');

    await pool.query(`CREATE TABLE IF NOT EXISTS court_orders (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), hearing_id UUID NOT NULL REFERENCES hearings(id) ON DELETE CASCADE, case_id UUID NOT NULL REFERENCES cases(id) ON DELETE CASCADE, order_type VARCHAR(100) NOT NULL CHECK (order_type IN ('injunction','stay_order','attachment','bail','summons_order','interim_order','other')), title VARCHAR(200) NOT NULL, description TEXT, file_url VARCHAR(255), issued_date DATE, created_at TIMESTAMP DEFAULT NOW());`);
    console.log('✅ court_orders');

    await pool.query(`CREATE TABLE IF NOT EXISTS judgments (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), case_id UUID UNIQUE NOT NULL REFERENCES cases(id) ON DELETE CASCADE, result VARCHAR(30) NOT NULL CHECK (result IN ('won','lost','partial','compromise','withdrawn')), summary TEXT, file_url VARCHAR(255), judgment_date DATE, created_at TIMESTAMP DEFAULT NOW());`);
    console.log('✅ judgments');

    await pool.query(`CREATE TABLE IF NOT EXISTS appeals (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), original_case_id UUID NOT NULL REFERENCES cases(id), new_case_id UUID REFERENCES cases(id), court_level VARCHAR(100) NOT NULL, reason TEXT, filed_by UUID NOT NULL REFERENCES users(id), status VARCHAR(30) DEFAULT 'filed' CHECK (status IN ('filed','admitted','rejected','pending')), created_at TIMESTAMP DEFAULT NOW());`);
    console.log('✅ appeals');

    await pool.query(`CREATE TABLE IF NOT EXISTS hearing_fees (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), hearing_id UUID NOT NULL REFERENCES hearings(id) ON DELETE CASCADE, case_id UUID NOT NULL REFERENCES cases(id) ON DELETE CASCADE, advocate_id UUID NOT NULL REFERENCES users(id), user_id UUID NOT NULL REFERENCES users(id), amount NUMERIC(10,2) NOT NULL, description VARCHAR(255), method VARCHAR(50), account_number VARCHAR(100), status VARCHAR(20) DEFAULT 'unpaid' CHECK (status IN ('unpaid','paid','waived')), created_at TIMESTAMP DEFAULT NOW(), updated_at TIMESTAMP DEFAULT NOW());`);
    console.log('✅ hearing_fees');

    await pool.query(`CREATE TABLE IF NOT EXISTS timeline_stages (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), case_id UUID NOT NULL REFERENCES cases(id) ON DELETE CASCADE, stage_type VARCHAR(50) NOT NULL CHECK (stage_type IN ('finalize','filing','consult','advice','review','evaluate','strategy','prep','evidence','doc_review','research','other')), title VARCHAR(200) NOT NULL, description TEXT, fee_amount NUMERIC(10,2) DEFAULT 0, fee_note VARCHAR(255), status VARCHAR(20) DEFAULT 'in_progress' CHECK (status IN ('in_progress','completed','cancelled')), stage_order INT NOT NULL DEFAULT 1, created_by UUID NOT NULL REFERENCES users(id), created_at TIMESTAMP DEFAULT NOW(), updated_at TIMESTAMP DEFAULT NOW());`);
    console.log('✅ timeline_stages');

    await pool.query(`CREATE TABLE IF NOT EXISTS timeline_updates (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), stage_id UUID NOT NULL REFERENCES timeline_stages(id) ON DELETE CASCADE, case_id UUID NOT NULL REFERENCES cases(id) ON DELETE CASCADE, note TEXT NOT NULL, file_url VARCHAR(255), file_name VARCHAR(255), added_by UUID NOT NULL REFERENCES users(id), created_at TIMESTAMP DEFAULT NOW());`);
    console.log('✅ timeline_updates');

    await pool.query(`CREATE TABLE IF NOT EXISTS case_chats (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), case_id UUID NOT NULL REFERENCES cases(id) ON DELETE CASCADE, sender_id UUID NOT NULL REFERENCES users(id), sender_role VARCHAR(20) NOT NULL, message TEXT, file_url VARCHAR(255), file_name VARCHAR(255), file_type VARCHAR(50), is_read BOOLEAN DEFAULT FALSE, created_at TIMESTAMP DEFAULT NOW());`);
    console.log('✅ case_chats');

    // ── Case plan: the stages an advocate sends the client, completed one by one ──
    await pool.query(`CREATE TABLE IF NOT EXISTS case_plans (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), case_id UUID UNIQUE NOT NULL REFERENCES cases(id) ON DELETE CASCADE, note TEXT, created_by UUID NOT NULL REFERENCES users(id), sent_at TIMESTAMP DEFAULT NOW(), created_at TIMESTAMP DEFAULT NOW(), updated_at TIMESTAMP DEFAULT NOW());`);
    console.log('✅ case_plans');

    await pool.query(`CREATE TABLE IF NOT EXISTS case_plan_stages (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), plan_id UUID NOT NULL REFERENCES case_plans(id) ON DELETE CASCADE, case_id UUID NOT NULL REFERENCES cases(id) ON DELETE CASCADE, stage_key VARCHAR(50) NOT NULL, title VARCHAR(200) NOT NULL, description TEXT, has_hearing BOOLEAN DEFAULT FALSE, hearing_date DATE, hearing_id UUID REFERENCES hearings(id) ON DELETE SET NULL, amount NUMERIC(12,2) DEFAULT 0, stage_order INT NOT NULL DEFAULT 1, status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending','completed')), completed_at TIMESTAMP, created_at TIMESTAMP DEFAULT NOW(), updated_at TIMESTAMP DEFAULT NOW());`);
    await pool.query(`CREATE INDEX IF NOT EXISTS idx_case_plan_stages_case ON case_plan_stages(case_id, stage_order);`);
    console.log('✅ case_plan_stages');

    // ── Stage updates: messages + files exchanged against one plan stage ──
    await pool.query(`CREATE TABLE IF NOT EXISTS case_stage_updates (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), stage_id UUID NOT NULL REFERENCES case_plan_stages(id) ON DELETE CASCADE, case_id UUID NOT NULL REFERENCES cases(id) ON DELETE CASCADE, sender_id UUID NOT NULL REFERENCES users(id), sender_role VARCHAR(20) NOT NULL, message TEXT, files JSONB NOT NULL DEFAULT '[]', created_at TIMESTAMP DEFAULT NOW());`);
    await pool.query(`CREATE INDEX IF NOT EXISTS idx_case_stage_updates_stage ON case_stage_updates(stage_id, created_at);`);
    console.log('✅ case_stage_updates');

    // ── Blog posts: image or video + caption, filed under a practice area ──
    await pool.query(`CREATE TABLE IF NOT EXISTS blog_posts (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), author_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE, category VARCHAR(100) NOT NULL, title VARCHAR(160), caption TEXT NOT NULL, media_type VARCHAR(10) NOT NULL CHECK (media_type IN ('image','video')), media_url VARCHAR(255) NOT NULL, media_name VARCHAR(255), created_at TIMESTAMP DEFAULT NOW(), updated_at TIMESTAMP DEFAULT NOW());`);
    await pool.query(`CREATE INDEX IF NOT EXISTS idx_blog_posts_created ON blog_posts(created_at DESC);`);
    await pool.query(`CREATE INDEX IF NOT EXISTS idx_blog_posts_category ON blog_posts(category);`);
    console.log('✅ blog_posts');

    await require('./ensureAdvocateExtras')();
    console.log('✅ advocate extras + AI assistant tables');

    console.log('\n🎉 ALL tables created successfully!');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('Now create admin:');
    console.log('  1. POST /api/auth/register (role: user)');
    console.log("  2. UPDATE users SET role='admin' WHERE email='your@email.com';");
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    process.exit(0);
  } catch (err) {
    console.error('\n❌ Migration failed:', err.message);
    process.exit(1);
  }
};

runAllMigrations();