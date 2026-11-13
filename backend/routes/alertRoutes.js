
const express = require("express");

const {
    getAlerts,
    getAlertById,
    updateAlertStatus
} = require("../controllers/alertController");

const {
    protect,
    authorize
} = require("../middleware/authMiddleware");

const router = express.Router();

// Retrieve all alerts - all authenticated roles
router.get("/", protect, authorize("ADMIN", "ANALYST", "VIEWER"), getAlerts);

// Retrieve one alert - all authenticated roles
router.get("/:id", protect, authorize("ADMIN", "ANALYST", "VIEWER"), getAlertById);

// Update alert status - ADMIN and ANALYST only
router.patch(
    "/:id/status",
    protect,
    authorize("ADMIN", "ANALYST"),
    updateAlertStatus
);

module.exports = router;
