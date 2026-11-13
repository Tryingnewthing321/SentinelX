
const pool = require("../config/db");
const net = require("net");

// GET: Retrieve security alerts with filtering, pagination and sorting
const getAlerts = async (req, res) => {
    try {
        const {
            severity,
            status,
            source_ip,
            page = "1",
            limit = "10",
            sort = "desc"
        } = req.query;

        // Validate pagination
        const pageNumber = Number(page);
        const limitNumber = Number(limit);

        if (
            !Number.isInteger(pageNumber) ||
            !Number.isInteger(limitNumber) ||
            pageNumber < 1 ||
            limitNumber < 1 ||
            limitNumber > 100
        ) {
            return res.status(400).json({
                error: "Invalid pagination parameters. Page must be at least 1 and limit must be between 1 and 100."
            });
        }

        // Validate severity
        const allowedSeverities = [
            "LOW",
            "MEDIUM",
            "HIGH",
            "CRITICAL"
        ];

        if (severity && !allowedSeverities.includes(severity)) {
            return res.status(400).json({
                error: "Invalid severity",
                allowedSeverities
            });
        }

        // Validate status
        const allowedStatuses = [
            "OPEN",
            "INVESTIGATING",
            "RESOLVED"
        ];

        if (status && !allowedStatuses.includes(status)) {
            return res.status(400).json({
                error: "Invalid status",
                allowedStatuses
            });
        }

        // Validate source IP
        if (source_ip && net.isIP(source_ip) === 0) {
            return res.status(400).json({
                error: "Invalid IP address"
            });
        }

        // Validate sorting order
        const sortOrder = sort.toLowerCase();

        if (!["asc", "desc"].includes(sortOrder)) {
            return res.status(400).json({
                error: "Sort must be either asc or desc"
            });
        }

        // Build SQL filters safely
        const conditions = [];
        const values = [];

        if (severity) {
            values.push(severity);
            conditions.push(`severity = $${values.length}`);
        }

        if (status) {
            values.push(status);
            conditions.push(`status = $${values.length}`);
        }

        if (source_ip) {
            values.push(source_ip);
            conditions.push(`source_ip = $${values.length}::INET`);
        }

        const whereClause = conditions.length
            ? `WHERE ${conditions.join(" AND ")}`
            : "";

        // Get total number of matching alerts
        const countResult = await pool.query(
            `SELECT COUNT(*) FROM security_alerts ${whereClause}`,
            values
        );

        const total = Number(countResult.rows[0].count);

        // Calculate pagination
        const offset = (pageNumber - 1) * limitNumber;

        values.push(limitNumber);
        const limitPosition = values.length;

        values.push(offset);
        const offsetPosition = values.length;

        // Retrieve paginated alerts
        const result = await pool.query(
            `SELECT *
             FROM security_alerts
             ${whereClause}
             ORDER BY created_at ${sortOrder.toUpperCase()}, id ASC
             LIMIT $${limitPosition}
             OFFSET $${offsetPosition}`,
            values
        );

        res.status(200).json({
            total,
            page: pageNumber,
            limit: limitNumber,
            totalPages: Math.ceil(total / limitNumber),
            alerts: result.rows
        });

    } catch (error) {
        console.error("Alert retrieval error:", error);

        res.status(500).json({
            error: "Failed to retrieve security alerts"
        });
    }
};

// UUID validation
const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// GET: Retrieve one alert by UUID
const getAlertById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!uuidRegex.test(id)) {
            return res.status(400).json({
                error: "Invalid alert ID format"
            });
        }

        const result = await pool.query(
            `SELECT * FROM security_alerts WHERE id = $1::UUID`,
            [id]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({
                error: "Alert not found"
            });
        }

        res.status(200).json({
            alert: result.rows[0]
        });

    } catch (error) {
        console.error("Single alert retrieval error:", error);

        res.status(500).json({
            error: "Failed to retrieve alert"
        });
    }
};

// PATCH: Update alert status
const updateAlertStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body ?? {};

        if (!uuidRegex.test(id)) {
            return res.status(400).json({
                error: "Invalid alert ID format"
            });
        }

        const allowedStatuses = [
            "OPEN",
            "INVESTIGATING",
            "RESOLVED"
        ];

        if (!allowedStatuses.includes(status)) {
            return res.status(400).json({
                error: "Invalid status",
                allowedStatuses
            });
        }

        const result = await pool.query(
            `UPDATE security_alerts
             SET status = $1::VARCHAR,
                 resolved_at = CASE
                     WHEN $1::VARCHAR = 'RESOLVED'
                     THEN CURRENT_TIMESTAMP
                     ELSE NULL
                 END
             WHERE id = $2::UUID
             RETURNING *`,
            [status, id]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({
                error: "Alert not found"
            });
        }

        res.status(200).json({
            message: "Alert status updated successfully",
            alert: result.rows[0]
        });

    } catch (error) {
        console.error("Alert status update error:", error);

        res.status(500).json({
            error: "Failed to update alert status"
        });
    }
};

// Export all controller functions
module.exports = {
    getAlerts,
    getAlertById,
    updateAlertStatus
};
