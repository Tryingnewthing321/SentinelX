
require("dotenv").config();

const bcrypt = require("bcryptjs");
const pool = require("../config/db");

const createAdmin = async () => {
    const username = process.env.ADMIN_USERNAME;
    const email = process.env.ADMIN_EMAIL;
    const password = process.env.ADMIN_PASSWORD;

    try {
        if (!username || !email || !password) {
            throw new Error("Admin environment variables are missing.");
        }

        if (username.trim().length < 3 || username.trim().length > 50) {
            throw new Error("Username must contain 3 to 50 characters.");
        }

        if (password.length < 12 || password.length > 72) {
            throw new Error("Password must contain 12 to 72 characters.");
        }

        const normalizedEmail = email.trim().toLowerCase();

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
            throw new Error("Invalid administrator email address.");
        }

        const existingAdmin = await pool.query(
            "SELECT id FROM users WHERE role = 'ADMIN' LIMIT 1"
        );

        if (existingAdmin.rows.length > 0) {
            throw new Error("An ADMIN account already exists. Bootstrap refused.");
        }

        const existingUser = await pool.query(
            `SELECT id FROM users
             WHERE LOWER(email) = $1
                OR LOWER(username) = LOWER($2)
             LIMIT 1`,
            [normalizedEmail, username.trim()]
        );

        if (existingUser.rows.length > 0) {
            throw new Error("This username or email is already registered.");
        }

        const passwordHash = await bcrypt.hash(password, 12);

        const result = await pool.query(
            `INSERT INTO users
             (username, email, password_hash, role)
             VALUES ($1, $2, $3, 'ADMIN')
             RETURNING id, username, email, role, is_active`,
            [username.trim(), normalizedEmail, passwordHash]
        );

        console.log("Administrator created successfully:");
        console.log(result.rows[0]);

    } catch (error) {
        console.error("Admin bootstrap failed:", error.message);
        process.exitCode = 1;
    } finally {
        await pool.end();
    }
};

createAdmin();
