
const express = require("express");

const { getAnalytics } = require("../controllers/analyticsController");

const {
    protect,
    authorize
} = require("../middleware/authMiddleware");

const router = express.Router();

// Retrieve analytics - all authenticated roles
router.get(
    "/",
    protect,
    authorize("ADMIN", "ANALYST", "VIEWER"),
    getAnalytics
);

module.exports = router;
