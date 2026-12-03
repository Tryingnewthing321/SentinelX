
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const pool = require("../config/db");

// Dummy bcrypt hash used to reduce login timing differences.
// This is not a real user's password hash.
const DUMMY_PASSWORD_HASH =
  "$2b$12$.dK8A17UJnRuwUgOelclt.AtyenWpy7w.5Vaxr5B10AafUKRhaRMG";
// Generate JWT access token
const generateToken = (user) => {
  return jwt.sign(
    {
      id: user.id,
      username: user.username,
      role: user.role
    },
    process.env.JWT_SECRET,
    { expiresIn: "15m" }
  );
};

// Register user
const register = async (req, res, next) => {
  try {
    const { username, email, password } = req.body;

    // Required fields
    if (!username || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Username, email and password are required."
      });
    }

    // Validate username
    if (
      typeof username !== "string" ||
      username.trim().length < 3 ||
      username.trim().length > 50
    ) {
      return res.status(400).json({
        success: false,
        message: "Username must contain 3 to 50 characters."
      });
    }

    // Validate email
    if (typeof email !== "string") {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email address."
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedUsername = username.trim();

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email address."
      });
    }

    // Validate password
    if (
      typeof password !== "string" ||
      password.length < 12 ||
      password.length > 72
    ) {
      return res.status(400).json({
        success: false,
        message: "Password must contain 12 to 72 characters."
      });
    }

    // Check for existing username or email
    const existingUser = await pool.query(
      `SELECT id
       FROM users
       WHERE LOWER(email) = $1
          OR LOWER(username) = LOWER($2)
       LIMIT 1`,
      [normalizedEmail, normalizedUsername]
    );

    if (existingUser.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: "Username or email already exists."
      });
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 12);

    // Public registration always creates an ANALYST.
    // Never accept a role supplied by the client.
    const result = await pool.query(
      `INSERT INTO users
       (username, email, password_hash, role)
       VALUES ($1, $2, $3, $4)
       RETURNING id, username, email, role, is_active, created_at`,
      [
        normalizedUsername,
        normalizedEmail,
        passwordHash,
        "ANALYST"
      ]
    );

    return res.status(201).json({
      success: true,
      message: "Account created successfully.",
      user: result.rows[0]
    });

  } catch (error) {
    // Handle PostgreSQL duplicate-key violations
    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Username or email already exists."
      });
    }

    next(error);
  }
};

// Login user
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required."
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const result = await pool.query(
      `SELECT id, username, email, password_hash, role, is_active
       FROM users
       WHERE LOWER(email) = $1`,
      [normalizedEmail]
    );

    // Unknown email: perform a dummy bcrypt comparison
    // to reduce account-enumeration timing differences.
    if (result.rows.length === 0) {
      await bcrypt.compare(password, DUMMY_PASSWORD_HASH);

      return res.status(401).json({
        success: false,
        message: "Invalid email or password."
      });
    }

    const user = result.rows[0];

    // Disabled account
    if (!user.is_active) {
      return res.status(403).json({
        success: false,
        message: "This account has been disabled."
      });
    }

    // Verify password
    const passwordMatch = await bcrypt.compare(
      password,
      user.password_hash
    );

    if (!passwordMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password."
      });
    }

    const token = generateToken(user);

    return res.status(200).json({
      success: true,
      message: "Login successful.",
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role
      }
    });

  } catch (error) {
    next(error);
  }
};

// Get authenticated user profile
const getMe = async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT id, username, email, role, is_active, created_at
       FROM users
       WHERE id = $1`,
      [req.user.id]
    );

    if (
      result.rows.length === 0 ||
      !result.rows[0].is_active
    ) {
      return res.status(404).json({
        success: false,
        message: "User account not found or disabled."
      });
    }

    return res.status(200).json({
      success: true,
      user: result.rows[0]
    });

  } catch (error) {
    next(error);
  }
};

// Export controller functions
module.exports = {
  register,
  login,
  getMe
};
