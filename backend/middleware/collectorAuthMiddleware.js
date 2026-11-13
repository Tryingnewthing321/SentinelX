const crypto = require("node:crypto");

const authenticateCollector = (req, res, next) => {
    try {
        const configuredKey = process.env.COLLECTOR_API_KEY;
        const providedKey = req.get("x-collector-key");

        if (!configuredKey) {
            console.error("Collector authentication is not configured.");

            return res.status(503).json({
                success: false,
                message: "Collector authentication is unavailable."
            });
        }

        if (!providedKey || typeof providedKey !== "string") {
            return res.status(401).json({
                success: false,
                message: "Collector authentication required."
            });
        }

        const expectedBuffer = Buffer.from(configuredKey, "utf8");
        const providedBuffer = Buffer.from(providedKey, "utf8");

        if (
            expectedBuffer.length !== providedBuffer.length ||
            !crypto.timingSafeEqual(expectedBuffer, providedBuffer)
        ) {
            return res.status(401).json({
                success: false,
                message: "Invalid collector API key."
            });
        }

        next();

    } catch (error) {
        console.error("Collector authentication error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Collector authentication error."
        });
    }
};

module.exports = authenticateCollector;