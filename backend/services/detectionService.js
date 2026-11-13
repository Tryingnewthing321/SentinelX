
const pool = require("../config/db");

// =========================================
// 1. SINGLE-SOURCE SSH BRUTE FORCE DETECTION
// =========================================

const detectBruteForce = async (sourceIp) => {
    if (!sourceIp) return null;

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        await client.query(
            "SELECT pg_advisory_xact_lock(hashtext($1))",
            [sourceIp]
        );

        const ruleResult = await client.query(
            `SELECT *
             FROM detection_rules
             WHERE rule_name = $1
               AND enabled = TRUE`,
            ["SSH Brute Force Detection"]
        );

        if (ruleResult.rowCount === 0) {
            await client.query("COMMIT");
            return null;
        }

        const rule = ruleResult.rows[0];

        const countResult = await client.query(
            `SELECT
                COUNT(*) AS attempts,
                MIN(created_at) AS first_seen,
                MAX(created_at) AS last_seen
             FROM security_events
             WHERE source_ip = $1
               AND event_type = $2
               AND event_source IN (
                   'SSH',
                   'SENTINELX_PYTHON_COLLECTOR'
               )
               AND created_at >= NOW() -
                   ($3 * INTERVAL '1 second')`,
            [sourceIp, rule.event_type, rule.window_seconds]
        );

        const attempts = Number(countResult.rows[0].attempts);

        if (attempts < rule.threshold) {
            await client.query("COMMIT");
            return null;
        }

        const existingAlert = await client.query(
            `SELECT id, status
             FROM security_alerts
             WHERE rule_id = $1
               AND source_ip = $2
               AND last_seen >= NOW() -
                   ($3 * INTERVAL '1 second')
             ORDER BY last_seen DESC
             LIMIT 1`,
            [rule.id, sourceIp, rule.window_seconds]
        );

        let alertResult;

        const description =
            `Detected ${attempts} failed SSH login attempts ` +
            `from ${sourceIp} within ${rule.window_seconds} seconds.`;

        if (existingAlert.rowCount > 0) {
            alertResult = await client.query(
                `UPDATE security_alerts
                 SET description = $1,
                     event_count = $2,
                     last_seen = $3,
                     status = CASE
                         WHEN status = 'RESOLVED' THEN 'OPEN'
                         ELSE status
                     END,
                     resolved_at = CASE
                         WHEN status = 'RESOLVED' THEN NULL
                         ELSE resolved_at
                     END
                 WHERE id = $4
                 RETURNING *`,
                [
                    description,
                    attempts,
                    countResult.rows[0].last_seen,
                    existingAlert.rows[0].id
                ]
            );
        } else {
            alertResult = await client.query(
                `INSERT INTO security_alerts (
                    rule_id,
                    alert_type,
                    description,
                    source_ip,
                    severity,
                    event_count,
                    first_seen,
                    last_seen
                )
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
                RETURNING *`,
                [
                    rule.id,
                    "SSH_BRUTE_FORCE",
                    description,
                    sourceIp,
                    rule.severity,
                    attempts,
                    countResult.rows[0].first_seen,
                    countResult.rows[0].last_seen
                ]
            );
        }

        await client.query("COMMIT");

        return alertResult.rows[0];

    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};


// =========================================
// 2. DISTRIBUTED SSH BRUTE FORCE DETECTION
// =========================================

const detectDistributedBruteForce = async () => {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        // Serialize distributed detection.
        await client.query(
            "SELECT pg_advisory_xact_lock(hashtext($1))",
            ["SENTINELX_DISTRIBUTED_SSH"]
        );

        const ruleResult = await client.query(
            `SELECT *
             FROM detection_rules
             WHERE rule_name = $1
               AND enabled = TRUE`,
            ["Distributed SSH Brute Force Detection"]
        );

        if (ruleResult.rowCount === 0) {
            await client.query("COMMIT");
            return null;
        }

        const rule = ruleResult.rows[0];

        const countResult = await client.query(
            `SELECT
                COUNT(*)::int AS attempts,
                COUNT(DISTINCT source_ip)::int AS unique_ips,
                MIN(created_at) AS first_seen,
                MAX(created_at) AS last_seen
             FROM security_events
             WHERE event_type = $1
               AND event_source IN (
                   'SSH',
                   'SENTINELX_PYTHON_COLLECTOR'
               )
               AND source_ip IS NOT NULL
               AND created_at >= NOW() -
                   ($2 * INTERVAL '1 second')`,
            [rule.event_type, rule.window_seconds]
        );

        const {
            attempts,
            unique_ips,
            first_seen,
            last_seen
        } = countResult.rows[0];

        if (unique_ips < rule.threshold) {
            await client.query("COMMIT");
            return null;
        }

        // Retrieve all participating IP addresses.
        const sourcesResult = await client.query(
            `SELECT DISTINCT source_ip::text AS source_ip
             FROM security_events
             WHERE event_type = $1
               AND event_source IN (
                   'SSH',
                   'SENTINELX_PYTHON_COLLECTOR'
               )
               AND source_ip IS NOT NULL
               AND created_at >= NOW() -
                   ($2 * INTERVAL '1 second')
             ORDER BY source_ip::text`,
            [rule.event_type, rule.window_seconds]
        );

        const sourceIps = sourcesResult.rows.map(
            row => row.source_ip
        );

        const description =
            `Detected ${attempts} failed SSH login attempts ` +
            `from ${unique_ips} unique IP addresses within ` +
            `${rule.window_seconds} seconds.`;

        const existingAlert = await client.query(
            `SELECT id, status
             FROM security_alerts
             WHERE rule_id = $1
               AND alert_type = $2
               AND last_seen >= NOW() -
                   ($3 * INTERVAL '1 second')
             ORDER BY last_seen DESC
             LIMIT 1`,
            [
                rule.id,
                "DISTRIBUTED_SSH_BRUTE_FORCE",
                rule.window_seconds
            ]
        );

        let alertResult;

        if (existingAlert.rowCount > 0) {
            alertResult = await client.query(
                `UPDATE security_alerts
                 SET description = $1,
                     event_count = $2,
                     last_seen = $3,
                     source_ips = $4::jsonb,
                     status = CASE
                         WHEN status = 'RESOLVED' THEN 'OPEN'
                         ELSE status
                     END,
                     resolved_at = CASE
                         WHEN status = 'RESOLVED' THEN NULL
                         ELSE resolved_at
                     END
                 WHERE id = $5
                 RETURNING *`,
                [
                    description,
                    attempts,
                    last_seen,
                    JSON.stringify(sourceIps),
                    existingAlert.rows[0].id
                ]
            );
        } else {
            alertResult = await client.query(
                `INSERT INTO security_alerts (
                    rule_id,
                    alert_type,
                    description,
                    source_ip,
                    source_ips,
                    severity,
                    event_count,
                    first_seen,
                    last_seen
                )
                VALUES ($1, $2, $3, NULL, $4::jsonb, $5, $6, $7, $8)
                RETURNING *`,
                [
                    rule.id,
                    "DISTRIBUTED_SSH_BRUTE_FORCE",
                    description,
                    JSON.stringify(sourceIps),
                    rule.severity,
                    attempts,
                    first_seen,
                    last_seen
                ]
            );
        }

        await client.query("COMMIT");

        return alertResult.rows[0];

    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};


module.exports = {
    detectBruteForce,
    detectDistributedBruteForce
};
