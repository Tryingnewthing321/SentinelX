
const getAlerts = async (req, res) => {
    try {
        const {
            severity,
            status,
            source_ip,
            page = 1,
            limit = 10,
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
                error: "Invalid pagination parameters"
            });
        }

        // Validate severity
        const allowedSeverities = [
            "LOW", "MEDIUM", "HIGH", "CRITICAL"
        ];

        if (
            severity &&
            !allowedSeverities.includes(severity)
        ) {
            return res.status(400).json({
                error: "Invalid severity",
                allowedSeverities
            });
        }

        // Validate status
        const allowedStatuses = [
            "OPEN", "INVESTIGATING", "RESOLVED"
        ];

        if (
            status &&
            !allowedStatuses.includes(status)
        ) {
            return res.status(400).json({
                error: "Invalid status",
                allowedStatuses
            });
        }

        // Validate sorting
        const sortOrder = sort.toLowerCase();

        if (!["asc", "desc"].includes(sortOrder)) {
            return res.status(400).json({
                error: "Sort must be asc or desc"
            });
        }

        // Build parameterised filters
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

        // Count matching alerts
        const countResult = await pool.query(
            `SELECT COUNT(*) FROM security_alerts ${whereClause}`,
            values
        );

        const total = Number(countResult.rows[0].count);

        // Pagination
        const offset = (pageNumber - 1) * limitNumber;

        values.push(limitNumber);
        const limitPosition = values.length;

        values.push(offset);
        const offsetPosition = values.length;

        // Retrieve alerts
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
