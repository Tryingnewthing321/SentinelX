
const express = require("express");
const router = express.Router();

const {
    register,
    login,
    getMe
} = require("../controllers/authController");

const { protect } = require("../middleware/authMiddleware");

const {
    loginLimiter,
    registerLimiter
} = require("../middleware/rateLimitMiddleware");

// Public routes with rate limiting
router.post("/register", registerLimiter, register);
router.post("/login", loginLimiter, login);

// Protected route
router.get("/me", protect, getMe);

module.exports = router;
