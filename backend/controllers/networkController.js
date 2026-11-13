
const pool = require("../config/db");

const getNetworkActivity = async (req, res) => {
    try {
        // 1. Network activity summary
        const summaryQuery = `
            SELECT
                COUNT(*)::int AS total_events,
                COUNT(DISTINCT source_ip)::int AS unique_source_ips
            FROM security_events
            WHERE source_ip IS NOT NULL
        `;

        // 2. Top 10 source IP addresses
        const topSourcesQuery = `
            SELECT
                source_ip::text AS source_ip,
                COUNT(*)::int AS event_count,
                MAX(created_at) AS last_seen
            FROM security_events
            WHERE source_ip IS NOT NULL
            GROUP BY source_ip
            ORDER BY event_count DESC
            LIMIT 10
        `;

        // 3. Recent network events
        const recentEventsQuery = `
            SELECT
                id,
                source_ip::text AS source_ip,
                event_type,
                event_source,
                username,
                hostname,
                created_at
            FROM security_events
            WHERE source_ip IS NOT NULL
            ORDER BY created_at DESC
            LIMIT 50
        `;

        const [
            summaryResult,
            topSourcesResult,
            recentEventsResult
        ] = await Promise.all([
            pool.query(summaryQuery),
            pool.query(topSourcesQuery),
            pool.query(recentEventsQuery)
        ]);

        res.status(200).json({
            summary: summaryResult.rows[0],
            top_sources: topSourcesResult.rows,
            recent_events: recentEventsResult.rows
        });

    } catch (error) {
        console.error("Network activity error:", error);

        res.status(500).json({
            message: "Failed to retrieve network activity."
        });
    }
};

module.exports = { getNetworkActivity };
