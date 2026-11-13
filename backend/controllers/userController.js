
const pool = require("../config/db");

// Get all users - ADMIN only
const getUsers = async (req, res, next) => {
    try {
        const result = await pool.query(
            `SELECT id, username, email, role, is_active, created_at
             FROM users
             ORDER BY created_at DESC`
        );

        return res.status(200).json({
            success: true,
            count: result.rows.length,
            users: result.rows
        });
    } catch (error) {
        next(error);
    }
};

// Update a user's role - ADMIN only
const updateUserRole = async (req, res, next) => {
    const { id } = req.params;
    const { role } = req.body;

    const allowedRoles = ["ADMIN", "ANALYST", "VIEWER"];

    if (!allowedRoles.includes(role)) {
        return res.status(400).json({
            success: false,
            message: "Invalid role. Allowed roles: ADMIN, ANALYST, VIEWER."
        });
    }

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        // Serialize administrator role changes.
        await client.query(
            "LOCK TABLE users IN EXCLUSIVE MODE"
        );

        const targetResult = await client.query(
            "SELECT id, username, role, is_active FROM users WHERE id = $1 FOR UPDATE",
            [id]
        );

        if (targetResult.rows.length === 0) {
            await client.query("ROLLBACK");

            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        const targetUser = targetResult.rows[0];

        if (
            targetUser.role === "ADMIN" &&
            targetUser.is_active &&
            role !== "ADMIN"
        ) {
            const adminCount = await client.query(
                `SELECT COUNT(*)::int AS count
                 FROM users
                 WHERE role = 'ADMIN' AND is_active = TRUE`
            );

            if (adminCount.rows[0].count <= 1) {
                await client.query("ROLLBACK");

                return res.status(409).json({
                    success: false,
                    message: "Cannot demote the last active administrator."
                });
            }
        }

        const result = await client.query(
            `UPDATE users
             SET role = $1, updated_at = NOW()
             WHERE id = $2
             RETURNING id, username, email, role, is_active, updated_at`,
            [role, id]
        );

        await client.query("COMMIT");

        return res.status(200).json({
            success: true,
            message: "User role updated successfully.",
            user: result.rows[0]
        });

    } catch (error) {
        await client.query("ROLLBACK");
        next(error);
    } finally {
        client.release();
    }
};

// Activate or deactivate a user - ADMIN only
const updateUserStatus = async (req, res, next) => {
    const { id } = req.params;
    const { is_active } = req.body;

    if (typeof is_active !== "boolean") {
        return res.status(400).json({
            success: false,
            message: "is_active must be true or false."
        });
    }

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        await client.query(
            "LOCK TABLE users IN EXCLUSIVE MODE"
        );

        const targetResult = await client.query(
            "SELECT id, username, role, is_active FROM users WHERE id = $1 FOR UPDATE",
            [id]
        );

        if (targetResult.rows.length === 0) {
            await client.query("ROLLBACK");

            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        const targetUser = targetResult.rows[0];

        if (
            targetUser.role === "ADMIN" &&
            targetUser.is_active &&
            is_active === false
        ) {
            const adminCount = await client.query(
                `SELECT COUNT(*)::int AS count
                 FROM users
                 WHERE role = 'ADMIN' AND is_active = TRUE`
            );

            if (adminCount.rows[0].count <= 1) {
                await client.query("ROLLBACK");

                return res.status(409).json({
                    success: false,
                    message: "Cannot deactivate the last active administrator."
                });
            }
        }

        const result = await client.query(
            `UPDATE users
             SET is_active = $1, updated_at = NOW()
             WHERE id = $2
             RETURNING id, username, email, role, is_active, updated_at`,
            [is_active, id]
        );

        await client.query("COMMIT");

        return res.status(200).json({
            success: true,
            message: "User status updated successfully.",
            user: result.rows[0]
        });

    } catch (error) {
        await client.query("ROLLBACK");
        next(error);
    } finally {
        client.release();
    }
};

module.exports = {
    getUsers,
    updateUserRole,
    updateUserStatus
};
