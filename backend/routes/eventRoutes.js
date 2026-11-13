
const express = require("express");

const {
    createEvent,
    getEvents,
    getRelatedEvents
} = require("../controllers/eventController");

const {
    protect,
    authorize
} = require("../middleware/authMiddleware");

const {
    eventLimiter
} = require("../middleware/rateLimitMiddleware");

const router = express.Router();

// Submit security events - ADMIN and ANALYST only
// Rate limit: 120 requests per minute
router.post(
    "/",
    eventLimiter,
    protect,
    authorize("ADMIN", "ANALYST"),
    createEvent
);

// Retrieve related events - all authenticated roles
router.get(
    "/related/:alertId",
    protect,
    authorize("ADMIN", "ANALYST", "VIEWER"),
    getRelatedEvents
);

// Retrieve security events - all authenticated roles
router.get(
    "/",
    protect,
    authorize("ADMIN", "ANALYST", "VIEWER"),
    getEvents
);

module.exports = router;
