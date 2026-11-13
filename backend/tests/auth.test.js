
const express = require("express");
const request = require("supertest");
const jwt = require("jsonwebtoken");

// Mock database connection
jest.mock("../config/db", () => ({
    query: jest.fn()
}));

const pool = require("../config/db");

const {
    protect,
    authorize
} = require("../middleware/authMiddleware");

const app = express();

app.use(express.json());

// Test route: Any authenticated user
app.get("/protected", protect, (req, res) => {
    res.status(200).json({
        success: true,
        user: req.user
    });
});

// Test route: ADMIN only
app.get(
    "/admin",
    protect,
    authorize("ADMIN"),
    (req, res) => {
        res.status(200).json({
            success: true,
            message: "Admin access granted"
        });
    }
);

// Test route: ADMIN and ANALYST
app.get(
    "/events",
    protect,
    authorize("ADMIN", "ANALYST"),
    (req, res) => {
        res.status(200).json({
            success: true,
            message: "Event access granted"
        });
    }
);

const JWT_SECRET = "sentinelx-test-secret";

const generateToken = (id, expiresIn = "15m") => {
    return jwt.sign(
        { id },
        JWT_SECRET,
        { expiresIn }
    );
};

const mockUser = (role = "ANALYST", isActive = true) => ({
    id: "test-user-001",
    username: "testuser",
    email: "test@example.com",
    role,
    is_active: isActive
});

describe("SentinelX Authentication and Authorization", () => {

    beforeAll(() => {
        process.env.JWT_SECRET = JWT_SECRET;
    });

    beforeEach(() => {
        jest.clearAllMocks();
    });

    test("rejects requests without an authorization token", async () => {
        const response = await request(app)
            .get("/protected");

        expect(response.status).toBe(401);
        expect(response.body.success).toBe(false);
    });

    test("rejects invalid JWT tokens", async () => {
        const response = await request(app)
            .get("/protected")
            .set("Authorization", "Bearer invalid-token");

        expect(response.status).toBe(401);
        expect(response.body.message).toBe(
            "Invalid or expired token."
        );
    });

    test("rejects expired JWT tokens", async () => {
        const token = generateToken("test-user-001", "-1s");

        const response = await request(app)
            .get("/protected")
            .set("Authorization", `Bearer ${token}`);

        expect(response.status).toBe(401);
        expect(response.body.message).toBe(
            "Invalid or expired token."
        );
    });

    test("rejects requests from inactive users", async () => {
        pool.query.mockResolvedValue({
            rows: [mockUser("ANALYST", false)]
        });

        const token = generateToken("test-user-001");

        const response = await request(app)
            .get("/protected")
            .set("Authorization", `Bearer ${token}`);

        expect(response.status).toBe(401);
        expect(response.body.message).toBe(
            "User account not found or inactive."
        );
    });

    test("allows authenticated ADMIN users", async () => {
        pool.query.mockResolvedValue({
            rows: [mockUser("ADMIN")]
        });

        const token = generateToken("test-user-001");

        const response = await request(app)
            .get("/admin")
            .set("Authorization", `Bearer ${token}`);

        expect(response.status).toBe(200);
        expect(response.body.message).toBe(
            "Admin access granted"
        );
    });

    test("blocks VIEWER users from ADMIN-only routes", async () => {
        pool.query.mockResolvedValue({
            rows: [mockUser("VIEWER")]
        });

        const token = generateToken("test-user-001");

        const response = await request(app)
            .get("/admin")
            .set("Authorization", `Bearer ${token}`);

        expect(response.status).toBe(403);
        expect(response.body.message).toBe(
            "You do not have permission to perform this action."
        );
    });

    test("allows ANALYST users to access event routes", async () => {
        pool.query.mockResolvedValue({
            rows: [mockUser("ANALYST")]
        });

        const token = generateToken("test-user-001");

        const response = await request(app)
            .get("/events")
            .set("Authorization", `Bearer ${token}`);

        expect(response.status).toBe(200);
        expect(response.body.message).toBe(
            "Event access granted"
        );
    });

    test("blocks VIEWER users from event submission routes", async () => {
        pool.query.mockResolvedValue({
            rows: [mockUser("VIEWER")]
        });

        const token = generateToken("test-user-001");

        const response = await request(app)
            .get("/events")
            .set("Authorization", `Bearer ${token}`);

        expect(response.status).toBe(403);
    });

    test("allows authenticated VIEWER users on protected routes", async () => {
        pool.query.mockResolvedValue({
            rows: [mockUser("VIEWER")]
        });

        const token = generateToken("test-user-001");

        const response = await request(app)
            .get("/protected")
            .set("Authorization", `Bearer ${token}`);

        expect(response.status).toBe(200);
        expect(response.body.user.role).toBe("VIEWER");
    });

});
