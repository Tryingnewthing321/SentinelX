
const pool = require("../config/db");

const getAnalytics = async (req, res) => {
    try {
        // 1. Overall event and alert totals
        const totalsQuery = `
            SELECT
                (SELECT COUNT(*) FROM security_events)::int AS total_events,
                (SELECT COUNT(*) FROM security_alerts)::int AS total_alerts,
                (SELECT COUNT(*) FROM security_alerts
                    WHERE status = 'OPEN')::int AS open_alerts,
                (SELECT COUNT(*) FROM security_alerts
                    WHERE status = 'RESOLVED')::int AS resolved_alerts
        `;

        // 2. Events per day over the last 7 days
        const eventTrendsQuery = `
            SELECT
                days.day::date AS date,
                COUNT(events.id)::int AS event_count
            FROM generate_series(
                CURRENT_DATE - INTERVAL '6 days',
                CURRENT_DATE,
                INTERVAL '1 day'
            ) AS days(day)
            LEFT JOIN security_events events
                ON DATE_TRUNC('day', events.created_at) = days.day
            GROUP BY days.day
            ORDER BY days.day
        `;

        // 3. Alert distribution by severity
        const severityQuery = `
            SELECT
                severity,
                COUNT(*)::int AS count
            FROM security_alerts
            GROUP BY severity
            ORDER BY severity
        `;

        // 4. Top 5 source IP addresses
        const topSourcesQuery = `
            SELECT
                source_ip::text AS source_ip,
                COUNT(*)::int AS event_count
            FROM security_events
            WHERE source_ip IS NOT NULL
            GROUP BY source_ip
            ORDER BY event_count DESC
            LIMIT 5
        `;

        // 5. Alerts created per day over the last 7 days
        const alertTrendsQuery = `
            SELECT
                days.day::date AS date,
                COUNT(alerts.id)::int AS alert_count
            FROM generate_series(
                CURRENT_DATE - INTERVAL '6 days',
                CURRENT_DATE,
                INTERVAL '1 day'
            ) AS days(day)
            LEFT JOIN security_alerts alerts
                ON DATE_TRUNC('day', alerts.created_at) = days.day
            GROUP BY days.day
            ORDER BY days.day
        `;

        const [
            totalsResult,
            eventTrendsResult,
            severityResult,
            topSourcesResult,
            alertTrendsResult
        ] = await Promise.all([
            pool.query(totalsQuery),
            pool.query(eventTrendsQuery),
            pool.query(severityQuery),
            pool.query(topSourcesQuery),
            pool.query(alertTrendsQuery)
        ]);

        res.status(200).json({
            totals: totalsResult.rows[0],
            event_trends: eventTrendsResult.rows,
            severity_distribution: severityResult.rows,
            top_sources: topSourcesResult.rows,
            alert_trends: alertTrendsResult.rows
        });

    } catch (error) {
        console.error("Analytics error:", error);

        res.status(500).json({
            message: "Failed to retrieve security analytics."
        });
    }
};

module.exports = { getAnalytics };
