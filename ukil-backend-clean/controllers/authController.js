const bcrypt        = require('bcryptjs');
const pool          = require('../config/db');
const generateToken = require('../utils/generateToken');

// Bar Council enrolment / bar number: letters, digits, space, / . - only.
const BAR_NUMBER_RE = /^[A-Za-z0-9][A-Za-z0-9 /.\-]{2,49}$/;

const register = async (req, res) => {
  const { name, email, password, role } = req.body;
  const bar_number = String(req.body.bar_number ?? '').trim();
  const phone = String(req.body.phone ?? '').trim().slice(0, 20) || null;
  if (!name || !email || !password || !role)
    return res.status(400).json({ message: 'name, email, password and role are required' });
  if (!['user', 'advocate'].includes(role))
    return res.status(400).json({ message: 'role must be user or advocate' });
  if (role === 'advocate') {
    if (!bar_number) return res.status(400).json({ message: 'Bar number is required for advocates' });
    if (!BAR_NUMBER_RE.test(bar_number))
      return res.status(400).json({ message: 'Enter a valid bar number (3–50 letters, digits, / . -)' });
  }

  try {
    if (role === 'advocate') {
      const dup = await pool.query(
        `SELECT 1 FROM advocate_profiles WHERE lower(bar_number)=lower($1)`, [bar_number]);
      if (dup.rows.length)
        return res.status(409).json({ message: 'This bar number is already registered' });
    }

    const exists = await pool.query('SELECT id FROM users WHERE email=$1', [email]);
    if (exists.rows.length) return res.status(409).json({ message: 'Email already registered' });

    const hashed = await bcrypt.hash(password, 12);
    const result = await pool.query(
      `INSERT INTO users (name,email,password,role) VALUES ($1,$2,$3,$4)
       RETURNING id,name,email,role,created_at`,
      [name, email, hashed, role]
    );
    const user = result.rows[0];

    if (role === 'advocate') {
      await pool.query(
        `INSERT INTO advocate_profiles (user_id, bar_number, phone) VALUES ($1,$2,$3)`,
        [user.id, bar_number, phone]
      );
    }

    return res.status(201).json({
      success: true,
      message: role === 'advocate'
        ? 'Advocate account created. Waiting for admin approval.'
        : 'Registration successful.',
      token: generateToken(user),
      user: role === 'advocate' ? { ...user, advocate_status: 'pending' } : user,
    });
  } catch (err) {
    if (err.code === '23505' && /bar_number/.test(err.constraint || ''))
      return res.status(409).json({ message: 'This bar number is already registered' });
    return res.status(500).json({ message: err.message });
  }
};

const login = async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password)
    return res.status(400).json({ message: 'email and password are required' });

  try {
    const result = await pool.query(
      `SELECT u.*, ap.status AS advocate_status
       FROM users u LEFT JOIN advocate_profiles ap ON ap.user_id=u.id
       WHERE u.email=$1`,
      [email]
    );
    const user = result.rows[0];
    if (!user) return res.status(401).json({ message: 'Invalid email or password' });

    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(401).json({ message: 'Invalid email or password' });

    if (!user.is_active)
      return res.status(403).json({ message: 'Account is deactivated. Contact admin.' });

    if (user.role === 'advocate' && user.advocate_status === 'rejected')
      return res.status(403).json({
        message: 'Your advocate account was rejected. Please contact admin.'
      });

    // A pending advocate is let in so the app can show the "waiting for approval" screen;
    // every advocate API is still blocked until approval (middleware/approvedAdvocate.js).
    const out = { id: user.id, name: user.name, email: user.email, role: user.role };
    if (user.role === 'advocate') out.advocate_status = user.advocate_status || 'pending';
    return res.json({ success: true, token: generateToken(user), user: out });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

const getMe = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT u.id,u.name,u.email,u.role,u.created_at,u.is_active, ap.status AS advocate_status
       FROM users u LEFT JOIN advocate_profiles ap ON ap.user_id=u.id WHERE u.id=$1`, [req.user.id]
    );
    const user = result.rows[0];
    if (!user || !user.is_active) return res.status(401).json({ message: 'Account unavailable' });
    if (user.role !== 'advocate') delete user.advocate_status;
    delete user.is_active;
    return res.json({ success: true, user });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

module.exports = { register, login, getMe };
