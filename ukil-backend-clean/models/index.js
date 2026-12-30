require('dotenv').config();
const pool = require('../config/db');

const createTables = async () => {
  try {
    await pool.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp";`);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        name       VARCHAR(100) NOT NULL,
        email      VARCHAR(150) UNIQUE NOT NULL,
        phone            VARCHAR(20),
        password   VARCHAR(255) NOT NULL,
        role       VARCHAR(20) NOT NULL CHECK (role IN ('user','advocate','admin')),
        is_active  BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      );
    `);
    console.log('✅ users table ready');

    await pool.query(`
      CREATE TABLE IF NOT EXISTS advocate_profiles (
        id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        user_id          UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        status           VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
        bar_number       VARCHAR(100),
        phone            VARCHAR(20),
        photo_url        VARCHAR(255),
        location         VARCHAR(150),
        district         VARCHAR(100),
        division         VARCHAR(100),
        practice_areas   TEXT[],
        bio              TEXT,
        experience_years INT DEFAULT 0,
        court_name       VARCHAR(150),
        created_at       TIMESTAMP DEFAULT NOW(),
        updated_at       TIMESTAMP DEFAULT NOW()
      );
    `);
    console.log('✅ advocate_profiles table ready');

    await pool.query(`
      CREATE TABLE IF NOT EXISTS cases (
        id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        advocate_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        title       VARCHAR(200) NOT NULL,
        description TEXT,
        status      VARCHAR(30) DEFAULT 'pending'
                    CHECK (status IN ('pending','approved','rejected','in_progress','closed')),
        files       TEXT[],
        created_at  TIMESTAMP DEFAULT NOW(),
        updated_at  TIMESTAMP DEFAULT NOW()
      );
    `);
    console.log('✅ cases table ready');

    await pool.query(`
      CREATE TABLE IF NOT EXISTS case_messages (
        id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        case_id    UUID NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
        sender_id  UUID NOT NULL REFERENCES users(id),
        message    TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT NOW()
      );
    `);
    console.log('✅ case_messages table ready');

    await pool.query(`
      CREATE TABLE IF NOT EXISTS notifications (
        id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        type       VARCHAR(50) NOT NULL,
        title      VARCHAR(200) NOT NULL,
        body       TEXT,
        is_read    BOOLEAN DEFAULT FALSE,
        meta       JSONB,
        created_at TIMESTAMP DEFAULT NOW()
      );
    `);
    console.log('✅ notifications table ready');

    await pool.query(`
      CREATE TABLE IF NOT EXISTS payments (
        id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        case_id        UUID UNIQUE NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
        advocate_id    UUID NOT NULL REFERENCES users(id),
        user_id        UUID NOT NULL REFERENCES users(id),
        amount         NUMERIC(10,2),
        method         VARCHAR(50),
        account_number VARCHAR(100),
        instructions   TEXT,
        status         VARCHAR(20) DEFAULT 'unpaid'
                       CHECK (status IN ('unpaid','paid','refunded')),
        created_at     TIMESTAMP DEFAULT NOW(),
        updated_at     TIMESTAMP DEFAULT NOW()
      );
    `);
    console.log('✅ payments table ready');

    console.log('\n🎉 All tables created. Database is ready!\n');
    process.exit(0);
  } catch (err) {
    console.error('\n❌ Migration failed:', err.message);
    process.exit(1);
  }
};

createTables();
