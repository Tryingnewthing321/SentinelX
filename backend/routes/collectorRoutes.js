
const express = require("express");

const { createEvent } = require("../controllers/eventController");

const authenticateCollector = require("../middleware/collectorAuthMiddleware");

const {
    collectorLimiter
} = require("../middleware/rateLimitMiddleware");

const router = express.Router();

// Submit security events using API-key authentication and rate limiting
router.post(
    "/",
    collectorLimiter,
    authenticateCollector,
    createEvent
);

module.exports = router;
