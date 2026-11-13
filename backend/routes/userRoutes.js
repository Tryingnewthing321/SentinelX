
const express = require("express");

const {
    getUsers,
    updateUserRole,
    updateUserStatus
} = require("../controllers/userController");

const {
    protect,
    authorize
} = require("../middleware/authMiddleware");

const router = express.Router();

// List all users - ADMIN only
router.get(
    "/",
    protect,
    authorize("ADMIN"),
    getUsers
);

// Update user role - ADMIN only
router.patch(
    "/:id/role",
    protect,
    authorize("ADMIN"),
    updateUserRole
);

// Activate or deactivate user - ADMIN only
router.patch(
    "/:id/status",
    protect,
    authorize("ADMIN"),
    updateUserStatus
);

module.exports = router;
