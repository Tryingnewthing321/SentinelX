
const {
    detectBruteForce,
    detectDistributedBruteForce
} = require("../services/detectionService");

const pool = require("../config/db");
const { z } = require("zod");
const { isIP } = require("node:net");

// ======================================================
// SOCKET.IO PAYLOAD SANITIZATION
// ======================================================

const toSocketEvent = (event) => ({
    id: event.id,
    source_ip: event.source_ip,
    event_type: event.event_type,
    event_source: event.event_source,
    username: event.username,
    hostname: event.hostname,
    raw_log: event.raw_log,
    created_at: event.created_at
});

const toSocketAlert = (alert) => ({
    id: alert.id,
    alert_type: alert.alert_type,
    description: alert.description,
    source_ip: alert.source_ip,
    severity: alert.severity,
    event_count: alert.event_count,
    status: alert.status,
    created_at: alert.created_at
});

// ======================================================
// VALIDATION SCHEMA
// ======================================================

const eventSchema = z.object({
    source_ip: z.union([
        z.ipv4(),
        z.ipv6()
    ]).nullable().optional(),

    event_type: z.string()
        .trim()
        .min(1, "Event type is required")
        .max(100),

    event_source: z.string()
        .trim()
        .min(1, "Event source is required")
        .max(100),

    username: z.string()
        .trim()
        .max(100)
        .nullable()
        .optional(),

    hostname: z.string()
        .trim()
        .max(255)
        .nullable()
        .optional(),

    raw_log: z.string()
        .max(10000)
        .nullable()
        .optional(),

    metadata: z.record(
        z.string(),
        z.unknown()
    ).optional()
});

// ======================================================
// PAGINATION VALIDATION HELPER
// ======================================================

const parsePaginationParameter = (
    value,
    defaultValue,
    maximum = Number.MAX_SAFE_INTEGER
) => {
    // Use default when parameter is omitted
    if (value === undefined) {
        return defaultValue;
    }

    // Reject duplicate parameters or non-string values
    if (typeof value !== "string") {
        return null;
    }

    const normalizedValue = value.trim();

    // Accept only positive integer strings
    if (!/^[1-9]\d*$/.test(normalizedValue)) {
        return null;
    }

    const parsedValue = Number(normalizedValue);

    if (
        !Number.isSafeInteger(parsedValue) ||
        parsedValue > maximum
    ) {
        return null;
    }

    return parsedValue;
};

// ======================================================
// POST: CREATE SECURITY EVENT
// ======================================================

const createEvent = async (req, res) => {
    try {
        const validation = eventSchema.safeParse(req.body);

        if (!validation.success) {
            return res.status(400).json({
                error: "Invalid security event",
                details: validation.error.issues
            });
        }

        const {
            source_ip,
            event_type,
            event_source,
            username,
            hostname,
            raw_log,
            metadata
        } = validation.data;

        const query = `
            INSERT INTO security_events
            (
                source_ip,
                event_type,
                event_source,
                username,
                hostname,
                raw_log,
                metadata
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7)
            RETURNING *
        `;

        const values = [
            source_ip ?? null,
            event_type,
            event_source,
            username ?? null,
            hostname ?? null,
            raw_log ?? null,
            JSON.stringify(metadata ?? {})
        ];

        const result = await pool.query(query, values);
        const event = result.rows[0];

        const io = req.app.get("io");

        // Broadcast only the fields required by the frontend.
        // The complete event remains available through the REST API.
        if (io) {
            io.emit("new_security_event", toSocketEvent(event));
        }

        let alert = null;
        let distributedAlert = null;

        // Run detection for SSH failed login events
        if (
            event_type === "SSH_LOGIN_FAILED" &&
            source_ip
        ) {
            try {
                alert = await detectBruteForce(source_ip);

                if (alert && io) {
                    io.emit("new_security_alert", toSocketAlert(alert));
                }

                distributedAlert = await detectDistributedBruteForce();

                if (distributedAlert && io) {
                    io.emit(
                        "new_security_alert",
                        toSocketAlert(distributedAlert)
                    );
                }

            } catch (detectionError) {
                console.error(
                    "Threat detection failed:",
                    detectionError.message
                );
            }
        }

        return res.status(201).json({
            message: "Security event recorded successfully",
            event,
            alert,
            distributed_alert: distributedAlert
        });

    } catch (error) {
        console.error("Event creation error:", error.message);

        return res.status(500).json({
            error: "Failed to record security event"
        });
    }
};

// ======================================================
// GET: RETRIEVE SECURITY EVENTS
// ======================================================

const getEvents = async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT *
            FROM security_events
            ORDER BY created_at DESC
            LIMIT 100
        `);

        return res.status(200).json({
            total: result.rowCount,
            events: result.rows
        });

    } catch (error) {
        console.error("Event retrieval error:", error.message);

        return res.status(500).json({
            error: "Failed to retrieve security events"
        });
    }
};

// ======================================================
// GET: RETRIEVE EVENTS ASSOCIATED WITH AN ALERT
// Supports:
// Source IP
// Username
// Hostname
// Event Type
// Time Range
// Custom Date Range
// Pagination
// ======================================================

const getRelatedEvents = async (req, res) => {
    try {
        const { alertId } = req.params;

        // Validate alert UUID before querying PostgreSQL
        const uuidRegex =
            /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

        if (!uuidRegex.test(alertId)) {
            return res.status(400).json({
                error: "Invalid alert ID"
            });
        }

        // ==================================================
        // STRICT PAGINATION VALIDATION
        // ==================================================

        const page = parsePaginationParameter(
            req.query.page,
            1
        );

        const limit = parsePaginationParameter(
            req.query.limit,
            50,
            100
        );

        if (page === null) {
            return res.status(400).json({
                error: "Page must be a positive integer"
            });
        }

        if (limit === null) {
            return res.status(400).json({
                error: "Limit must be a positive integer between 1 and 100"
            });
        }

        const offset = (page - 1) * limit;

        // Prevent unsafe pagination offsets
        if (!Number.isSafeInteger(offset)) {
            return res.status(400).json({
                error: "Requested page is too large"
            });
        }

        // ==================================================
        // SEARCH FILTERS
        // ==================================================

        const requestedSourceIp =
            typeof req.query.sourceIp === "string"
                ? req.query.sourceIp.trim()
                : "";

        const username =
            typeof req.query.username === "string"
                ? req.query.username.trim()
                : "";

        const hostname =
            typeof req.query.hostname === "string"
                ? req.query.hostname.trim()
                : "";

        const eventType =
            typeof req.query.eventType === "string"
                ? req.query.eventType.trim()
                : "";

        // Time filters
        const timeRange =
            typeof req.query.timeRange === "string"
                ? req.query.timeRange.trim()
                : "all";

        const startDate =
            typeof req.query.startDate === "string"
                ? req.query.startDate.trim()
                : "";

        const endDate =
            typeof req.query.endDate === "string"
                ? req.query.endDate.trim()
                : "";

        // Validate filter lengths
        if (
            requestedSourceIp.length > 45 ||
            username.length > 100 ||
            hostname.length > 255 ||
            eventType.length > 100 ||
            startDate.length > 50 ||
            endDate.length > 50
        ) {
            return res.status(400).json({
                error: "One or more search filters exceed the allowed length"
            });
        }

        // ==================================================
        // VALIDATE TIME RANGE
        // ==================================================

        const allowedTimeRanges = [
            "15m",
            "1h",
            "24h",
            "7d",
            "all",
            "custom"
        ];

        if (!allowedTimeRanges.includes(timeRange)) {
            return res.status(400).json({
                error: "Invalid time range"
            });
        }

        // ==================================================
        // VALIDATE CUSTOM DATE RANGE
        // ==================================================

        let parsedStartDate = null;
        let parsedEndDate = null;

        if (timeRange === "custom") {
            if (!startDate || !endDate) {
                return res.status(400).json({
                    error: "Both startDate and endDate are required for custom time range"
                });
            }

            parsedStartDate = new Date(startDate);
            parsedEndDate = new Date(endDate);

            if (
                Number.isNaN(parsedStartDate.getTime()) ||
                Number.isNaN(parsedEndDate.getTime())
            ) {
                return res.status(400).json({
                    error: "Invalid custom date values"
                });
            }

            if (parsedStartDate >= parsedEndDate) {
                return res.status(400).json({
                    error: "Start date must be earlier than end date"
                });
            }

        } else if (startDate || endDate) {
            return res.status(400).json({
                error: "startDate and endDate can only be used with custom time range"
            });
        }

        // ==================================================
        // VALIDATE SOURCE IP
        // ==================================================

        const normalizedRequestedIp =
            requestedSourceIp.replace(/\/(32|128)$/, "");

        if (
            requestedSourceIp &&
            !isIP(normalizedRequestedIp)
        ) {
            return res.status(400).json({
                error: "Invalid source IP address"
            });
        }

        // ==================================================
        // RETRIEVE ALERT
        // ==================================================

        const alertResult = await pool.query(
            `SELECT id, source_ip, source_ips, alert_type
             FROM security_alerts
             WHERE id = $1`,
            [alertId]
        );

        if (alertResult.rowCount === 0) {
            return res.status(404).json({
                error: "Alert not found"
            });
        }

        const alert = alertResult.rows[0];

        // ==================================================
        // RETRIEVE PARTICIPATING IP ADDRESSES
        // ==================================================

        let sourceIps = alert.source_ips || [];

        if (typeof sourceIps === "string") {
            sourceIps = JSON.parse(sourceIps);
        }

        if (!Array.isArray(sourceIps)) {
            sourceIps = [];
        }

        // Fall back to single source IP
        if (sourceIps.length === 0 && alert.source_ip) {
            sourceIps = [alert.source_ip];
        }

        // Handle alerts without source IPs
        if (sourceIps.length === 0) {
            return res.status(200).json({
                alert_id: alertId,
                total: 0,
                page,
                limit,
                total_pages: 0,
                applied_filters: {
                    source_ip: null,
                    username: username || null,
                    hostname: hostname || null,
                    event_type: eventType || null,
                    time_range: timeRange,
                    start_date: timeRange === "custom"
                        ? parsedStartDate.toISOString()
                        : null,
                    end_date: timeRange === "custom"
                        ? parsedEndDate.toISOString()
                        : null
                },
                events: []
            });
        }

        // ==================================================
        // VERIFY REQUESTED IP BELONGS TO THIS ALERT
        // ==================================================

        if (requestedSourceIp) {
            const isParticipatingIp = sourceIps.some(
                ip =>
                    String(ip).replace(/\/(32|128)$/, "") ===
                    normalizedRequestedIp
            );

            if (!isParticipatingIp) {
                return res.status(400).json({
                    error: "Source IP is not associated with this alert"
                });
            }
        }

        // ==================================================
        // BUILD PARAMETERIZED SQL CONDITIONS
        // ==================================================

        const queryParams = [sourceIps];

        let whereClause = "source_ip = ANY($1::inet[])";

        // Source IP filter
        if (requestedSourceIp) {
            queryParams.push(normalizedRequestedIp);

            whereClause +=
                ` AND source_ip = $${queryParams.length}::inet`;
        }

        // Username filter
        if (username) {
            queryParams.push(`%${username}%`);

            whereClause +=
                ` AND username ILIKE $${queryParams.length}`;
        }

        // Hostname filter
        if (hostname) {
            queryParams.push(`%${hostname}%`);

            whereClause +=
                ` AND hostname ILIKE $${queryParams.length}`;
        }

        // Event type filter
        if (eventType) {
            queryParams.push(`%${eventType}%`);

            whereClause +=
                ` AND event_type ILIKE $${queryParams.length}`;
        }

        // ==================================================
        // RELATIVE TIME-RANGE FILTERS
        // ==================================================

        const timeRangeConditions = {
            "15m": "created_at >= NOW() - INTERVAL '15 minutes'",
            "1h": "created_at >= NOW() - INTERVAL '1 hour'",
            "24h": "created_at >= NOW() - INTERVAL '24 hours'",
            "7d": "created_at >= NOW() - INTERVAL '7 days'"
        };

        if (timeRangeConditions[timeRange]) {
            whereClause +=
                ` AND ${timeRangeConditions[timeRange]}`;
        }

        // ==================================================
        // CUSTOM DATE-RANGE FILTER
        // ==================================================

        if (timeRange === "custom") {
            queryParams.push(parsedStartDate.toISOString());

            const startParam = queryParams.length;

            queryParams.push(parsedEndDate.toISOString());

            const endParam = queryParams.length;

            whereClause +=
                ` AND created_at >= $${startParam}::timestamptz
                  AND created_at <= $${endParam}::timestamptz`;
        }

        // ==================================================
        // COUNT MATCHING EVENTS
        // ==================================================

        const countResult = await pool.query(
            `SELECT COUNT(*)::int AS total
             FROM security_events
             WHERE ${whereClause}`,
            queryParams
        );

        const total = countResult.rows[0].total;

        // ==================================================
        // PAGINATION PARAMETERS
        // ==================================================

        const eventsParams = [
            ...queryParams,
            limit,
            offset
        ];

        // ==================================================
        // RETRIEVE MATCHING EVENTS
        // ==================================================

        const eventsResult = await pool.query(
            `SELECT *
             FROM security_events
             WHERE ${whereClause}
             ORDER BY created_at DESC
             LIMIT $${eventsParams.length - 1}
             OFFSET $${eventsParams.length}`,
            eventsParams
        );

        return res.status(200).json({
            alert_id: alertId,
            total,
            page,
            limit,
            total_pages: Math.ceil(total / limit),

            applied_filters: {
                source_ip: requestedSourceIp || null,
                username: username || null,
                hostname: hostname || null,
                event_type: eventType || null,
                time_range: timeRange,
                start_date: timeRange === "custom"
                    ? parsedStartDate.toISOString()
                    : null,
                end_date: timeRange === "custom"
                    ? parsedEndDate.toISOString()
                    : null
            },

            events: eventsResult.rows
        });

    } catch (error) {
        console.error("Related events error:", error);

        return res.status(500).json({
            error: "Failed to retrieve related security events"
        });
    }
};

// ======================================================
// EXPORT CONTROLLERS
// ======================================================

module.exports = {
    createEvent,
    getEvents,
    getRelatedEvents
};
