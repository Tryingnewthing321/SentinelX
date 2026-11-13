
const { z } = require("zod");

const eventSchema = z.object({
    source_ip: z.union([
        z.ipv4(),
        z.ipv6()
    ]).nullable().optional(),

    event_type: z.string()
        .trim()
        .min(1)
        .max(100),

    event_source: z.string()
        .trim()
        .min(1)
        .max(100),

    username: z.string()
        .trim()
        .max(100)
        .nullable()
        .optional(),

    hostname: z.string()
        .trim()
        .max(255)
        .nullable()
        .optional(),

    raw_log: z.string()
        .max(10000)
        .nullable()
        .optional(),

    metadata: z.record(
        z.string(),
        z.unknown()
    ).optional()
});

describe("SentinelX Security Event Validation", () => {

    test("accepts a valid security event", () => {
        const event = {
            source_ip: "192.168.1.100",
            event_type: "SSH_LOGIN_FAILED",
            event_source: "SENTINELX_TEST",
            username: "admin",
            hostname: "test-machine",
            raw_log: "Failed SSH login",
            metadata: {}
        };

        expect(eventSchema.safeParse(event).success).toBe(true);
    });

    test("rejects an invalid IP address", () => {
        const event = {
            source_ip: "999.999.999.999",
            event_type: "SSH_LOGIN_FAILED",
            event_source: "SENTINELX_TEST"
        };

        expect(eventSchema.safeParse(event).success).toBe(false);
    });

    test("rejects an empty event type", () => {
        const event = {
            event_type: "   ",
            event_source: "SENTINELX_TEST"
        };

        expect(eventSchema.safeParse(event).success).toBe(false);
    });

    test("rejects an empty event source", () => {
        const event = {
            event_type: "SSH_LOGIN_FAILED",
            event_source: "   "
        };

        expect(eventSchema.safeParse(event).success).toBe(false);
    });

    test("rejects event types exceeding 100 characters", () => {
        const event = {
            event_type: "A".repeat(101),
            event_source: "SENTINELX_TEST"
        };

        expect(eventSchema.safeParse(event).success).toBe(false);
    });

    test("rejects raw logs exceeding 10000 characters", () => {
        const event = {
            event_type: "SSH_LOGIN_FAILED",
            event_source: "SENTINELX_TEST",
            raw_log: "A".repeat(10001)
        };

        expect(eventSchema.safeParse(event).success).toBe(false);
    });

    test("accepts an IPv6 address", () => {
        const event = {
            source_ip: "2001:db8::1",
            event_type: "SSH_LOGIN_FAILED",
            event_source: "SENTINELX_TEST"
        };

        expect(eventSchema.safeParse(event).success).toBe(true);
    });

});
