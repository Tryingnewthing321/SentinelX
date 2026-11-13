
const express = require("express");

const { getNetworkActivity } = require("../controllers/networkController");

const {
    protect,
    authorize
} = require("../middleware/authMiddleware");

const router = express.Router();

// Retrieve network activity - all authenticated roles
router.get(
    "/",
    protect,
    authorize("ADMIN", "ANALYST", "VIEWER"),
    getNetworkActivity
);

module.exports = router;
