const pool = require('../config/db');

// The case-plan feature's tables. Every statement is IF NOT EXISTS, so this is
// safe to run on every start: a database that missed `node models/migrate.js`
// (or was migrated before a newer table was added) heals itself instead of
// failing with: relation "case_stage_updates" does not exist.
// models/migrate.js creates the same tables for a fresh setup.
const ensureCasePlanTables = async () => {
  await pool.query(`CREATE TABLE IF NOT EXISTS case_plans (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    case_id UUID UNIQUE NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
    note TEXT,
    created_by UUID NOT NULL REFERENCES users(id),
    sent_at TIMESTAMP DEFAULT NOW(), created_at TIMESTAMP DEFAULT NOW(), updated_at TIMESTAMP DEFAULT NOW())`);

  await pool.query(`CREATE TABLE IF NOT EXISTS case_plan_stages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    plan_id UUID NOT NULL REFERENCES case_plans(id) ON DELETE CASCADE,
    case_id UUID NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
    stage_key VARCHAR(50) NOT NULL, title VARCHAR(200) NOT NULL, description TEXT,
    has_hearing BOOLEAN DEFAULT FALSE, hearing_date DATE,
    hearing_id UUID REFERENCES hearings(id) ON DELETE SET NULL,
    amount NUMERIC(12,2) DEFAULT 0, stage_order INT NOT NULL DEFAULT 1,
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending','completed')),
    completed_at TIMESTAMP, created_at TIMESTAMP DEFAULT NOW(), updated_at TIMESTAMP DEFAULT NOW())`);
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_case_plan_stages_case ON case_plan_stages(case_id, stage_order)`);

  await pool.query(`CREATE TABLE IF NOT EXISTS case_stage_updates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    stage_id UUID NOT NULL REFERENCES case_plan_stages(id) ON DELETE CASCADE,
    case_id UUID NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
    sender_id UUID NOT NULL REFERENCES users(id), sender_role VARCHAR(20) NOT NULL,
    message TEXT, files JSONB NOT NULL DEFAULT '[]', created_at TIMESTAMP DEFAULT NOW())`);
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_case_stage_updates_stage ON case_stage_updates(stage_id, created_at)`);
};

module.exports = ensureCasePlanTables;
