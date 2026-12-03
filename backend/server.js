
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const http = require("http");
const jwt = require("jsonwebtoken");
const { Server } = require("socket.io");

require("dotenv").config();

// ======================================================
// ENVIRONMENT VALIDATION
// ======================================================

if (
    !process.env.JWT_SECRET ||
    Buffer.byteLength(process.env.JWT_SECRET, "utf8") < 32
) {
    console.error(
        "FATAL ERROR: JWT_SECRET must be configured and contain at least 32 bytes."
    );
    process.exit(1);
}

const pool = require("./config/db");

// ======================================================
// IMPORT ROUTES
// ======================================================

const eventRoutes = require("./routes/eventRoutes");
const collectorRoutes = require("./routes/collectorRoutes");
const alertRoutes = require("./routes/alertRoutes");
const analyticsRoutes = require("./routes/analyticsRoutes");
const networkRoutes = require("./routes/networkRoutes");
const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");

// ======================================================
// EXPRESS AND HTTP SERVER
// ======================================================

const app = express();
const server = http.createServer(app);

// ======================================================
// CORS CONFIGURATION
// ======================================================

const productionOrigins = process.env.FRONTEND_URL
    ? process.env.FRONTEND_URL
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean)
    : [];

const allowedOrigins = [
    "http://localhost:5173",
    "http://localhost:5174",
    ...productionOrigins
];

const corsOptions = {
    origin: (origin, callback) => {
        // Allow requests without an Origin header, such as
        // health checks and server-to-server requests.
        if (!origin || allowedOrigins.includes(origin)) {
            return callback(null, true);
        }

        return callback(new Error("Origin not allowed by CORS."));
    },
    methods: ["GET", "POST", "PATCH"],
    allowedHeaders: ["Content-Type", "Authorization"]
};

// ======================================================
// SOCKET.IO CONFIGURATION
// ======================================================

const io = new Server(server, {
    cors: corsOptions
});

// ======================================================
// SOCKET.IO JWT AUTHENTICATION
// ======================================================

io.use(async (socket, next) => {
    try {
        const token = socket.handshake.auth?.token;

        if (!token) {
            return next(new Error("Authentication required."));
        }

        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        if (
            typeof decoded.exp !== "number" ||
            decoded.exp <= Math.floor(Date.now() / 1000)
        ) {
            return next(new Error("Token expiration is required."));
        }

        const result = await pool.query(
            `SELECT id, username, role, is_active
             FROM users
             WHERE id = $1`,
            [decoded.id]
        );

        if (
            result.rows.length === 0 ||
            !result.rows[0].is_active
        ) {
            return next(
                new Error("User account is inactive or unavailable.")
            );
        }

        socket.data.user = {
            id: result.rows[0].id,
            username: result.rows[0].username,
            role: result.rows[0].role
        };

        socket.data.tokenExpiresAt = decoded.exp;

        next();

    } catch (error) {
        console.error(
            "Socket authentication failed:",
            error.message
        );

        next(
            new Error("Invalid or expired authentication token.")
        );
    }
});

// Make Socket.IO available to Express routes
app.set("io", io);

// ======================================================
// SECURITY MIDDLEWARE
// ======================================================

app.use(helmet());

app.use(cors(corsOptions));

app.use(express.json({
    limit: "100kb"
}));

// ======================================================
// API ROUTES
// ======================================================

app.use("/api/events", eventRoutes);
app.use("/api/collector/events", collectorRoutes);
app.use("/api/alerts", alertRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/network", networkRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);

// ======================================================
// ROOT ENDPOINT
// ======================================================

app.get("/", (req, res) => {
    res.json({
        project: "SentinelX",
        status: "online"
    });
});

// ======================================================
// HEALTH ENDPOINT
// ======================================================

app.get("/api/health", async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT NOW() AS database_time"
        );

        res.status(200).json({
            status: "healthy",
            service: "SentinelX Backend",
            database: "connected",
            databaseTime: result.rows[0].database_time
        });

    } catch (error) {
        console.error(
            "Database connection error:",
            error.message
        );

        res.status(503).json({
            status: "unhealthy",
            database: "disconnected"
        });
    }
});

// ======================================================
// 404 HANDLER
// ======================================================

app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: "API endpoint not found."
    });
});

// ======================================================
// CENTRALIZED ERROR HANDLER
// ======================================================

app.use((err, req, res, next) => {
    if (res.headersSent) {
        return next(err);
    }

    if (err.type === "entity.too.large") {
        return res.status(413).json({
            success: false,
            message: "Request body exceeds the 100 KB limit."
        });
    }

    if (err.type === "entity.parse.failed") {
        return res.status(400).json({
            success: false,
            message: "Invalid JSON request body."
        });
    }

    console.error("Unhandled application error:", err);

    return res.status(500).json({
        success: false,
        message: "Internal server error."
    });
});

// ======================================================
// AUTHENTICATED SOCKET CONNECTION
// ======================================================

io.on("connection", (socket) => {
    const user = socket.data.user;

    console.log(
        `Authenticated dashboard connected: ${user.username} (${user.role})`
    );

    let validationInProgress = false;

    const expiryDelay = Math.max(
        0,
        (socket.data.tokenExpiresAt * 1000) - Date.now()
    );

    const tokenExpiryTimeout = setTimeout(() => {
        socket.disconnect(true);
    }, expiryDelay);

    const validationInterval = setInterval(async () => {
        if (validationInProgress || !socket.connected) {
            return;
        }

        validationInProgress = true;

        try {
            const currentTime = Math.floor(Date.now() / 1000);

            if (currentTime >= socket.data.tokenExpiresAt) {
                socket.disconnect(true);
                return;
            }

            const result = await pool.query(
                `SELECT id, username, role, is_active
                 FROM users
                 WHERE id = $1`,
                [user.id]
            );

            if (
                result.rows.length === 0 ||
                !result.rows[0].is_active
            ) {
                socket.disconnect(true);
                return;
            }

            socket.data.user = {
                id: result.rows[0].id,
                username: result.rows[0].username,
                role: result.rows[0].role
            };

        } catch (error) {
            console.error(
                "Socket account validation failed:",
                error.message
            );

            socket.disconnect(true);

        } finally {
            validationInProgress = false;
        }

    }, 60 * 1000);

    socket.on("disconnect", () => {
        clearInterval(validationInterval);
        clearTimeout(tokenExpiryTimeout);

        console.log(
            `Dashboard disconnected: ${socket.data.user.username}`
        );
    });
});

// ======================================================
// START SERVER
// ======================================================

const PORT = process.env.PORT || 5000;

server.listen(PORT, "0.0.0.0", () => {
    console.log(`SentinelX server running on port ${PORT}`);
    console.log("Socket.IO server is ready");
    console.log("Socket.IO JWT authentication is enabled");
    console.log("Socket account revalidation is enabled");
    console.log("Socket token expiry enforcement is enabled");
    console.log("Collector API-key authentication is enabled");
});
