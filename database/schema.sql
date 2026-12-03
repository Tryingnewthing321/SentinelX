
-- =========================================
-- SENTINELX DATABASE SCHEMA
-- =========================================

-- TABLE 1: USERS

CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    username VARCHAR(50) NOT NULL,
    email VARCHAR(255) NOT NULL,
    password_hash TEXT NOT NULL,

    role VARCHAR(20) NOT NULL DEFAULT 'ANALYST'
        CHECK (role IN ('ADMIN', 'ANALYST', 'VIEWER')),

    is_active BOOLEAN NOT NULL DEFAULT TRUE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT users_username_key UNIQUE (username),
    CONSTRAINT users_email_key UNIQUE (email)
);

-- Case-insensitive uniqueness for accounts

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username_lower
ON users (LOWER(username));

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_lower
ON users (LOWER(email));


-- TABLE 2: SECURITY EVENTS

CREATE TABLE IF NOT EXISTS security_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    source_ip INET,
    event_type VARCHAR(100) NOT NULL,
    event_source VARCHAR(100) NOT NULL,

    username VARCHAR(100),
    hostname VARCHAR(255),

    raw_log TEXT,

    metadata JSONB DEFAULT '{}'::jsonb,

    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);


-- TABLE 3: DETECTION RULES

CREATE TABLE IF NOT EXISTS detection_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    rule_name VARCHAR(150) UNIQUE NOT NULL,
    description TEXT,

    event_type VARCHAR(100) NOT NULL,

    threshold INTEGER NOT NULL CHECK (threshold > 0),
    window_seconds INTEGER NOT NULL CHECK (window_seconds > 0),

    severity VARCHAR(20) NOT NULL
        CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),

    enabled BOOLEAN DEFAULT TRUE,

    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);


-- TABLE 4: SECURITY ALERTS

CREATE TABLE IF NOT EXISTS security_alerts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    rule_id UUID REFERENCES detection_rules(id),

    alert_type VARCHAR(100) NOT NULL,
    description TEXT,

    source_ip INET,

    severity VARCHAR(20) NOT NULL
        CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),

    event_count INTEGER DEFAULT 0 CHECK (event_count >= 0),

    status VARCHAR(20) DEFAULT 'OPEN'
        CHECK (status IN ('OPEN', 'INVESTIGATING', 'RESOLVED')),

    first_seen TIMESTAMPTZ,
    last_seen TIMESTAMPTZ,

    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    resolved_at TIMESTAMPTZ
);


-- =========================================
-- INDEXES FOR FASTER EVENT SEARCHES
-- =========================================

CREATE INDEX IF NOT EXISTS idx_events_source_ip
ON security_events(source_ip);

CREATE INDEX IF NOT EXISTS idx_events_created_at
ON security_events(created_at);

CREATE INDEX IF NOT EXISTS idx_events_type
ON security_events(event_type);

CREATE INDEX IF NOT EXISTS idx_alerts_severity
ON security_alerts(severity);

CREATE INDEX IF NOT EXISTS idx_alerts_status
ON security_alerts(status);


-- =========================================
-- INITIAL DETECTION RULE
-- =========================================

INSERT INTO detection_rules (
    rule_name,
    description,
    event_type,
    threshold,
    window_seconds,
    severity
)
VALUES (
    'SSH Brute Force Detection',
    'Detect repeated failed SSH login attempts from one IP address.',
    'SSH_LOGIN_FAILED',
    10,
    60,
    'HIGH'
)
ON CONFLICT (rule_name) DO NOTHING;
