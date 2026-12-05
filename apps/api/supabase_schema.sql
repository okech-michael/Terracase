-- TerraCase PostgreSQL schema for a new, empty Supabase database.
-- Generated from the Alembic migration chain through revision 20261205_0007.
-- This is not idempotent; do not run against a database with existing TerraCase tables or data.

BEGIN;

CREATE TABLE alembic_version (
    version_num VARCHAR(32) NOT NULL, 
    CONSTRAINT alembic_version_pkc PRIMARY KEY (version_num)
);

-- Running upgrade  -> 20261201_0001

CREATE TYPE role_name AS ENUM ('complainant', 'huduma_staff', 'registry_officer', 'investigator', 'adr_officer', 'admin', 'advocate');

CREATE TABLE roles (
    id UUID NOT NULL, 
    name role_name NOT NULL, 
    description VARCHAR(255), 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    UNIQUE (name)
);

CREATE TABLE users (
    id UUID NOT NULL, 
    email VARCHAR(255) NOT NULL, 
    full_name VARCHAR(255) NOT NULL, 
    password_hash VARCHAR(255) NOT NULL, 
    is_active BOOLEAN NOT NULL, 
    role_id UUID NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    UNIQUE (email), 
    FOREIGN KEY(role_id) REFERENCES roles (id)
);

CREATE INDEX ix_users_email ON users (email);

CREATE INDEX ix_users_role_id ON users (role_id);

CREATE TABLE complaints (
    id UUID NOT NULL, 
    reference VARCHAR(50) NOT NULL, 
    title VARCHAR(255) NOT NULL, 
    description TEXT NOT NULL, 
    category VARCHAR(100) NOT NULL, 
    status VARCHAR(30) NOT NULL, 
    complainant_id UUID NOT NULL, 
    advocate_name VARCHAR(255), 
    completeness_status VARCHAR(30) NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    UNIQUE (reference), 
    FOREIGN KEY(complainant_id) REFERENCES users (id)
);

CREATE INDEX ix_complaints_reference ON complaints (reference);

CREATE INDEX ix_complaints_complainant_id ON complaints (complainant_id);

CREATE INDEX ix_complaints_status_created ON complaints (status, created_at);

CREATE TABLE cases (
    id UUID NOT NULL, 
    reference VARCHAR(50) NOT NULL, 
    complaint_id UUID NOT NULL, 
    status VARCHAR(30) NOT NULL, 
    deadline TIMESTAMP WITH TIME ZONE, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    UNIQUE (reference), 
    UNIQUE (complaint_id), 
    FOREIGN KEY(complaint_id) REFERENCES complaints (id)
);

CREATE INDEX ix_cases_status_deadline ON cases (status, deadline);

CREATE INDEX ix_cases_reference ON cases (reference);

CREATE TABLE case_assignments (
    id UUID NOT NULL, 
    case_id UUID NOT NULL, 
    user_id UUID NOT NULL, 
    role_at_assignment role_name NOT NULL, 
    active BOOLEAN NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    CONSTRAINT uq_case_assignment UNIQUE (case_id, user_id), 
    FOREIGN KEY(case_id) REFERENCES cases (id), 
    FOREIGN KEY(user_id) REFERENCES users (id)
);

CREATE INDEX ix_case_assignments_case_id ON case_assignments (case_id);

CREATE INDEX ix_case_assignments_user_id ON case_assignments (user_id);

CREATE TABLE documents (
    id UUID NOT NULL, 
    complaint_id UUID, 
    case_id UUID, 
    file_name VARCHAR(255) NOT NULL, 
    storage_key VARCHAR(1024) NOT NULL, 
    content_type VARCHAR(127) NOT NULL, 
    file_size INTEGER NOT NULL, 
    category VARCHAR(100) NOT NULL, 
    processing_status VARCHAR(30) NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(complaint_id) REFERENCES complaints (id), 
    FOREIGN KEY(case_id) REFERENCES cases (id)
);

CREATE INDEX ix_documents_complaint_id ON documents (complaint_id);

CREATE INDEX ix_documents_case_id ON documents (case_id);

CREATE TABLE case_activities (
    id UUID NOT NULL, 
    case_id UUID NOT NULL, 
    actor_id UUID NOT NULL, 
    activity_type VARCHAR(100) NOT NULL, 
    description TEXT NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(case_id) REFERENCES cases (id), 
    FOREIGN KEY(actor_id) REFERENCES users (id)
);

CREATE INDEX ix_case_activities_case_id ON case_activities (case_id);

CREATE INDEX ix_case_activities_actor_id ON case_activities (actor_id);

CREATE TABLE notifications (
    id UUID NOT NULL, 
    user_id UUID NOT NULL, 
    title VARCHAR(255) NOT NULL, 
    body TEXT NOT NULL, 
    channel VARCHAR(30) NOT NULL, 
    read_at TIMESTAMP WITH TIME ZONE, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(user_id) REFERENCES users (id)
);

CREATE INDEX ix_notifications_user_id ON notifications (user_id);

CREATE TABLE audit_logs (
    id UUID NOT NULL, 
    actor_id UUID, 
    action VARCHAR(100) NOT NULL, 
    resource_type VARCHAR(100) NOT NULL, 
    resource_id VARCHAR(100), 
    ip_address VARCHAR(45), 
    metadata_json TEXT, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(actor_id) REFERENCES users (id)
);

CREATE INDEX ix_audit_logs_actor_id ON audit_logs (actor_id);

INSERT INTO alembic_version (version_num) VALUES ('20261201_0001') RETURNING alembic_version.version_num;

-- Running upgrade 20261201_0001 -> 20261201_0002

DO $$
            BEGIN
                IF EXISTS (
                    SELECT 1 FROM pg_enum
                    WHERE enumlabel = 'huduma_centre_staff'
                      AND enumtypid = 'role_name'::regtype
                ) THEN
                    ALTER TYPE role_name RENAME VALUE 'huduma_centre_staff' TO 'huduma_staff';
                END IF;
                IF EXISTS (
                    SELECT 1 FROM pg_enum
                    WHERE enumlabel = 'administrator'
                      AND enumtypid = 'role_name'::regtype
                ) THEN
                    ALTER TYPE role_name RENAME VALUE 'administrator' TO 'admin';
                END IF;
                IF NOT EXISTS (
                    SELECT 1 FROM pg_enum
                    WHERE enumlabel = 'huduma_staff'
                      AND enumtypid = 'role_name'::regtype
                ) THEN
                    ALTER TYPE role_name ADD VALUE 'huduma_staff';
                END IF;
                IF NOT EXISTS (
                    SELECT 1 FROM pg_enum
                    WHERE enumlabel = 'admin'
                      AND enumtypid = 'role_name'::regtype
                ) THEN
                    ALTER TYPE role_name ADD VALUE 'admin';
                END IF;
            END $$;;

CREATE TABLE auth_sessions (
    id UUID NOT NULL, 
    user_id UUID NOT NULL, 
    token_hash VARCHAR(64) NOT NULL, 
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    revoked_at TIMESTAMP WITH TIME ZONE, 
    replaced_by_hash VARCHAR(64), 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    UNIQUE (token_hash), 
    FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX ix_auth_sessions_user_id ON auth_sessions (user_id);

CREATE UNIQUE INDEX ix_auth_sessions_token_hash ON auth_sessions (token_hash);

CREATE TABLE password_reset_tokens (
    id UUID NOT NULL, 
    user_id UUID NOT NULL, 
    token_hash VARCHAR(64) NOT NULL, 
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    used_at TIMESTAMP WITH TIME ZONE, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    UNIQUE (token_hash), 
    FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX ix_password_reset_tokens_user_id ON password_reset_tokens (user_id);

CREATE UNIQUE INDEX ix_password_reset_tokens_token_hash ON password_reset_tokens (token_hash);

INSERT INTO roles (id, name, description, created_at, updated_at) SELECT gen_random_uuid(), CAST('complainant' AS role_name), 'Complainant', now(), now() WHERE NOT EXISTS (SELECT 1 FROM roles WHERE name = CAST('complainant' AS role_name));

INSERT INTO roles (id, name, description, created_at, updated_at) SELECT gen_random_uuid(), CAST('huduma_staff' AS role_name), 'Huduma Centre staff', now(), now() WHERE NOT EXISTS (SELECT 1 FROM roles WHERE name = CAST('huduma_staff' AS role_name));

INSERT INTO roles (id, name, description, created_at, updated_at) SELECT gen_random_uuid(), CAST('registry_officer' AS role_name), 'Registry officer', now(), now() WHERE NOT EXISTS (SELECT 1 FROM roles WHERE name = CAST('registry_officer' AS role_name));

INSERT INTO roles (id, name, description, created_at, updated_at) SELECT gen_random_uuid(), CAST('investigator' AS role_name), 'Investigator', now(), now() WHERE NOT EXISTS (SELECT 1 FROM roles WHERE name = CAST('investigator' AS role_name));

INSERT INTO roles (id, name, description, created_at, updated_at) SELECT gen_random_uuid(), CAST('adr_officer' AS role_name), 'ADR officer', now(), now() WHERE NOT EXISTS (SELECT 1 FROM roles WHERE name = CAST('adr_officer' AS role_name));

INSERT INTO roles (id, name, description, created_at, updated_at) SELECT gen_random_uuid(), CAST('admin' AS role_name), 'Administrator', now(), now() WHERE NOT EXISTS (SELECT 1 FROM roles WHERE name = CAST('admin' AS role_name));

INSERT INTO roles (id, name, description, created_at, updated_at) SELECT gen_random_uuid(), CAST('advocate' AS role_name), 'Advocate', now(), now() WHERE NOT EXISTS (SELECT 1 FROM roles WHERE name = CAST('advocate' AS role_name));

UPDATE alembic_version SET version_num='20261201_0002' WHERE alembic_version.version_num = '20261201_0001';

-- Running upgrade 20261201_0002 -> 20261201_0003

ALTER TYPE complaint_status ADD VALUE IF NOT EXISTS 'awaiting_information';

ALTER TYPE complaint_status ADD VALUE IF NOT EXISTS 'registry_review';

ALTER TYPE complaint_status ADD VALUE IF NOT EXISTS 'case_registered';

ALTER TYPE complaint_status ADD VALUE IF NOT EXISTS 'out_of_scope';

ALTER TABLE complaints ADD COLUMN advocate_law_firm VARCHAR(255);

ALTER TABLE complaints ADD COLUMN advocate_reference VARCHAR(255);

ALTER TABLE complaints ADD COLUMN advocate_contact VARCHAR(255);

ALTER TABLE complaints ADD COLUMN complainant_phone VARCHAR(50);

ALTER TABLE complaints ADD COLUMN complainant_address TEXT;

ALTER TABLE complaints ADD COLUMN preferred_communication VARCHAR(50);

ALTER TABLE complaints ADD COLUMN incident_date TIMESTAMP WITH TIME ZONE;

ALTER TABLE complaints ADD COLUMN amount_involved VARCHAR(100);

ALTER TABLE complaints ADD COLUMN matter_reference VARCHAR(255);

ALTER TABLE complaints ADD COLUMN other_parties TEXT;

ALTER TABLE complaints ADD COLUMN declaration_accepted BOOLEAN DEFAULT false NOT NULL;

ALTER TABLE complaints ADD COLUMN privacy_accepted BOOLEAN DEFAULT false NOT NULL;

ALTER TABLE cases ADD COLUMN registered_by_id UUID;

ALTER TABLE cases ADD FOREIGN KEY(registered_by_id) REFERENCES users (id);

ALTER TABLE cases ADD COLUMN registered_at TIMESTAMP WITH TIME ZONE;

CREATE INDEX ix_cases_registered_by_id ON cases (registered_by_id);

ALTER TABLE documents ADD COLUMN uploaded_by_id UUID;

ALTER TABLE documents ADD FOREIGN KEY(uploaded_by_id) REFERENCES users (id);

CREATE INDEX ix_documents_uploaded_by_id ON documents (uploaded_by_id);

CREATE TABLE complaint_assessments (
    id UUID NOT NULL, 
    complaint_id UUID NOT NULL, 
    status VARCHAR(40) NOT NULL, 
    completeness_score INTEGER, 
    missing_information TEXT DEFAULT '[]' NOT NULL, 
    missing_documents TEXT DEFAULT '[]' NOT NULL, 
    unclear_statements TEXT DEFAULT '[]' NOT NULL, 
    clarification_questions TEXT DEFAULT '[]' NOT NULL, 
    extracted_key_information TEXT DEFAULT '{}' NOT NULL, 
    explanation TEXT NOT NULL, 
    jurisdiction_concern TEXT, 
    confidence VARCHAR(20) DEFAULT 'unknown' NOT NULL, 
    provider VARCHAR(50) NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(complaint_id) REFERENCES complaints (id) ON DELETE CASCADE
);

CREATE INDEX ix_complaint_assessments_complaint_id ON complaint_assessments (complaint_id);

CREATE INDEX ix_complaint_assessment_status ON complaint_assessments (complaint_id, status);

CREATE TABLE complaint_information_requests (
    id UUID NOT NULL, 
    complaint_id UUID NOT NULL, 
    requested_by_id UUID NOT NULL, 
    message TEXT NOT NULL, 
    required_items TEXT DEFAULT '[]' NOT NULL, 
    resolved_at TIMESTAMP WITH TIME ZONE, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(complaint_id) REFERENCES complaints (id) ON DELETE CASCADE, 
    FOREIGN KEY(requested_by_id) REFERENCES users (id)
);

CREATE INDEX ix_complaint_information_requests_complaint_id ON complaint_information_requests (complaint_id);

CREATE INDEX ix_complaint_information_requests_requested_by_id ON complaint_information_requests (requested_by_id);

CREATE TABLE complaint_responses (
    id UUID NOT NULL, 
    complaint_id UUID NOT NULL, 
    submitted_by_id UUID NOT NULL, 
    request_id UUID, 
    message TEXT NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(complaint_id) REFERENCES complaints (id) ON DELETE CASCADE, 
    FOREIGN KEY(submitted_by_id) REFERENCES users (id), 
    FOREIGN KEY(request_id) REFERENCES complaint_information_requests (id) ON DELETE SET NULL
);

CREATE INDEX ix_complaint_responses_complaint_id ON complaint_responses (complaint_id);

CREATE INDEX ix_complaint_responses_submitted_by_id ON complaint_responses (submitted_by_id);

CREATE INDEX ix_complaint_responses_request_id ON complaint_responses (request_id);

CREATE TABLE complaint_status_history (
    id UUID NOT NULL, 
    complaint_id UUID NOT NULL, 
    actor_id UUID, 
    from_status VARCHAR(40), 
    to_status VARCHAR(40) NOT NULL, 
    note TEXT, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(complaint_id) REFERENCES complaints (id) ON DELETE CASCADE, 
    FOREIGN KEY(actor_id) REFERENCES users (id)
);

CREATE INDEX ix_complaint_status_history_complaint_id ON complaint_status_history (complaint_id);

CREATE INDEX ix_complaint_status_history_actor_id ON complaint_status_history (actor_id);

UPDATE alembic_version SET version_num='20261201_0003' WHERE alembic_version.version_num = '20261201_0002';

-- Running upgrade 20261201_0003 -> 20261201_0004

DO $$
        BEGIN
            IF NOT EXISTS (
                SELECT 1 FROM pg_type WHERE typname = 'complaint_status'
            ) THEN
                CREATE TYPE complaint_status AS ENUM (
                    'draft', 'submitted', 'incomplete', 'assessment', 'accepted',
                    'rejected', 'closed', 'awaiting_information', 'registry_review',
                    'case_registered', 'out_of_scope'
                );
            ELSE
                ALTER TYPE complaint_status ADD VALUE IF NOT EXISTS 'awaiting_information';
                ALTER TYPE complaint_status ADD VALUE IF NOT EXISTS 'registry_review';
                ALTER TYPE complaint_status ADD VALUE IF NOT EXISTS 'case_registered';
                ALTER TYPE complaint_status ADD VALUE IF NOT EXISTS 'out_of_scope';
            END IF;
        END $$;;

ALTER TABLE complaints
        ALTER COLUMN status TYPE complaint_status
        USING (
            CASE
                WHEN status IN (
                    'draft', 'submitted', 'incomplete', 'assessment', 'accepted',
                    'rejected', 'closed', 'awaiting_information', 'registry_review',
                    'case_registered', 'out_of_scope'
                ) THEN status
                ELSE 'draft'
            END
        )::complaint_status;

UPDATE alembic_version SET version_num='20261201_0004' WHERE alembic_version.version_num = '20261201_0003';

-- Running upgrade 20261201_0004 -> 20261201_0005

DO $$
        BEGIN
            IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'case_status') THEN
                CREATE TYPE case_status AS ENUM (
                    'open', 'assigned', 'investigation', 'adr', 'resolved', 'closed'
                );
            END IF;
        END $$;;

ALTER TABLE cases
        ALTER COLUMN status TYPE case_status
        USING (
            CASE
                WHEN status IN ('open', 'assigned', 'investigation', 'adr', 'resolved', 'closed')
                THEN status
                ELSE 'open'
            END
        )::case_status;

UPDATE alembic_version SET version_num='20261201_0005' WHERE alembic_version.version_num = '20261201_0004';

-- Running upgrade 20261201_0005 -> 1f35c8247942

CREATE TABLE background_jobs (
    task_type VARCHAR(50) NOT NULL, 
    entity_type VARCHAR(50) NOT NULL, 
    entity_id VARCHAR(64) NOT NULL, 
    status VARCHAR(30) NOT NULL, 
    attempts INTEGER NOT NULL, 
    error_message VARCHAR(500), 
    idempotency_key VARCHAR(120) NOT NULL, 
    id UUID NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    UNIQUE (idempotency_key)
);

CREATE INDEX ix_background_jobs_entity_id ON background_jobs (entity_id);

CREATE INDEX ix_background_jobs_task_type ON background_jobs (task_type);

CREATE TABLE complaint_categories (
    name VARCHAR(100) NOT NULL, 
    description TEXT, 
    active BOOLEAN NOT NULL, 
    id UUID NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    UNIQUE (name)
);

CREATE TABLE system_settings (
    key VARCHAR(120) NOT NULL, 
    value TEXT NOT NULL, 
    updated_by_id UUID, 
    id UUID NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(updated_by_id) REFERENCES users (id), 
    UNIQUE (key)
);

CREATE TABLE complaint_ai_triage (
    complaint_id UUID NOT NULL, 
    provider VARCHAR(50) NOT NULL, 
    status VARCHAR(30) NOT NULL, 
    result_json TEXT, 
    error_message VARCHAR(500), 
    reviewed_by_id UUID, 
    reviewed_at TIMESTAMP WITH TIME ZONE, 
    id UUID NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(complaint_id) REFERENCES complaints (id) ON DELETE CASCADE, 
    FOREIGN KEY(reviewed_by_id) REFERENCES users (id)
);

CREATE INDEX ix_complaint_ai_triage_complaint_id ON complaint_ai_triage (complaint_id);

CREATE TABLE adr_referrals (
    case_id UUID NOT NULL, 
    referred_by_id UUID NOT NULL, 
    assigned_officer_id UUID, 
    status VARCHAR(30) NOT NULL, 
    eligibility_reason TEXT NOT NULL, 
    outcome VARCHAR(40), 
    completed_at TIMESTAMP WITH TIME ZONE, 
    id UUID NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(assigned_officer_id) REFERENCES users (id), 
    FOREIGN KEY(case_id) REFERENCES cases (id) ON DELETE CASCADE, 
    FOREIGN KEY(referred_by_id) REFERENCES users (id), 
    UNIQUE (case_id)
);

CREATE INDEX ix_adr_referrals_assigned_officer_id ON adr_referrals (assigned_officer_id);

CREATE TABLE advocate_case_access (
    case_id UUID NOT NULL, 
    user_id UUID NOT NULL, 
    granted_by_id UUID NOT NULL, 
    active BOOLEAN NOT NULL, 
    id UUID NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(case_id) REFERENCES cases (id) ON DELETE CASCADE, 
    FOREIGN KEY(granted_by_id) REFERENCES users (id), 
    FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE, 
    CONSTRAINT uq_advocate_case_access UNIQUE (case_id, user_id)
);

CREATE INDEX ix_advocate_case_access_case_id ON advocate_case_access (case_id);

CREATE INDEX ix_advocate_case_access_user_id ON advocate_case_access (user_id);

CREATE TABLE advocate_responses (
    case_id UUID NOT NULL, 
    advocate_id UUID NOT NULL, 
    submitted_by_id UUID NOT NULL, 
    response_text TEXT NOT NULL, 
    status VARCHAR(30) NOT NULL, 
    id UUID NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(advocate_id) REFERENCES users (id), 
    FOREIGN KEY(case_id) REFERENCES cases (id) ON DELETE CASCADE, 
    FOREIGN KEY(submitted_by_id) REFERENCES users (id)
);

CREATE INDEX ix_advocate_responses_advocate_id ON advocate_responses (advocate_id);

CREATE INDEX ix_advocate_responses_case_id ON advocate_responses (case_id);

CREATE TABLE case_assignment_history (
    case_id UUID NOT NULL, 
    actor_id UUID NOT NULL, 
    from_user_id UUID, 
    to_user_id UUID NOT NULL, 
    reason TEXT, 
    id UUID NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(actor_id) REFERENCES users (id), 
    FOREIGN KEY(case_id) REFERENCES cases (id) ON DELETE CASCADE, 
    FOREIGN KEY(from_user_id) REFERENCES users (id), 
    FOREIGN KEY(to_user_id) REFERENCES users (id)
);

CREATE INDEX ix_case_assignment_history_case_id ON case_assignment_history (case_id);

CREATE TABLE case_briefings (
    case_id UUID NOT NULL, 
    created_by_id UUID NOT NULL, 
    version INTEGER NOT NULL, 
    content TEXT NOT NULL, 
    status VARCHAR(30) NOT NULL, 
    approved_by_id UUID, 
    approved_at TIMESTAMP WITH TIME ZONE, 
    id UUID NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(approved_by_id) REFERENCES users (id), 
    FOREIGN KEY(case_id) REFERENCES cases (id) ON DELETE CASCADE, 
    FOREIGN KEY(created_by_id) REFERENCES users (id), 
    CONSTRAINT uq_case_briefing_version UNIQUE (case_id, version)
);

CREATE INDEX ix_case_briefings_case_id ON case_briefings (case_id);

CREATE TABLE case_status_history (
    case_id UUID NOT NULL, 
    actor_id UUID NOT NULL, 
    from_status VARCHAR(40), 
    to_status VARCHAR(40) NOT NULL, 
    reason TEXT, 
    id UUID NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(actor_id) REFERENCES users (id), 
    FOREIGN KEY(case_id) REFERENCES cases (id) ON DELETE CASCADE
);

CREATE INDEX ix_case_status_history_case_id ON case_status_history (case_id);

CREATE TABLE case_tasks (
    case_id UUID NOT NULL, 
    assigned_to_id UUID, 
    created_by_id UUID NOT NULL, 
    title VARCHAR(255) NOT NULL, 
    description TEXT, 
    status VARCHAR(30) NOT NULL, 
    due_at TIMESTAMP WITH TIME ZONE, 
    completed_at TIMESTAMP WITH TIME ZONE, 
    id UUID NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(assigned_to_id) REFERENCES users (id), 
    FOREIGN KEY(case_id) REFERENCES cases (id) ON DELETE CASCADE, 
    FOREIGN KEY(created_by_id) REFERENCES users (id)
);

CREATE INDEX ix_case_tasks_assigned_to_id ON case_tasks (assigned_to_id);

CREATE INDEX ix_case_tasks_case_id ON case_tasks (case_id);

CREATE INDEX ix_case_tasks_due_at ON case_tasks (due_at);

CREATE TABLE investigation_notes (
    case_id UUID NOT NULL, 
    author_id UUID NOT NULL, 
    body TEXT NOT NULL, 
    visibility VARCHAR(30) NOT NULL, 
    id UUID NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(author_id) REFERENCES users (id), 
    FOREIGN KEY(case_id) REFERENCES cases (id) ON DELETE CASCADE
);

CREATE INDEX ix_investigation_notes_case_id ON investigation_notes (case_id);

CREATE TABLE adr_sessions (
    referral_id UUID NOT NULL, 
    scheduled_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    location VARCHAR(255), 
    status VARCHAR(30) NOT NULL, 
    confidential_record TEXT, 
    id UUID NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(referral_id) REFERENCES adr_referrals (id) ON DELETE CASCADE
);

CREATE INDEX ix_adr_sessions_referral_id ON adr_sessions (referral_id);

CREATE TABLE audio_briefings (
    briefing_id UUID NOT NULL, 
    provider VARCHAR(50) NOT NULL, 
    storage_key VARCHAR(1024), 
    status VARCHAR(30) NOT NULL, 
    error_message VARCHAR(500), 
    duration_seconds INTEGER, 
    id UUID NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(briefing_id) REFERENCES case_briefings (id) ON DELETE CASCADE, 
    CONSTRAINT uq_audio_briefing_per_version UNIQUE (briefing_id)
);

CREATE INDEX ix_audio_briefings_briefing_id ON audio_briefings (briefing_id);

CREATE TABLE document_processing_jobs (
    document_id UUID NOT NULL, 
    operation VARCHAR(30) NOT NULL, 
    provider VARCHAR(50) NOT NULL, 
    status VARCHAR(30) NOT NULL, 
    error_message VARCHAR(500), 
    idempotency_key VARCHAR(120) NOT NULL, 
    id UUID NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(document_id) REFERENCES documents (id) ON DELETE CASCADE, 
    UNIQUE (idempotency_key)
);

CREATE INDEX ix_document_processing_jobs_document_id ON document_processing_jobs (document_id);

CREATE TABLE evidence_observations (
    case_id UUID NOT NULL, 
    document_id UUID, 
    author_id UUID NOT NULL, 
    observation TEXT NOT NULL, 
    verified BOOLEAN NOT NULL, 
    id UUID NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(author_id) REFERENCES users (id), 
    FOREIGN KEY(case_id) REFERENCES cases (id) ON DELETE CASCADE, 
    FOREIGN KEY(document_id) REFERENCES documents (id) ON DELETE SET NULL
);

CREATE INDEX ix_evidence_observations_case_id ON evidence_observations (case_id);

CREATE INDEX ix_evidence_observations_document_id ON evidence_observations (document_id);

CREATE TABLE settlement_agreements (
    referral_id UUID NOT NULL, 
    created_by_id UUID NOT NULL, 
    amount NUMERIC(14, 2) NOT NULL, 
    currency VARCHAR(3) NOT NULL, 
    terms TEXT NOT NULL, 
    status VARCHAR(30) NOT NULL, 
    complainant_accepted BOOLEAN NOT NULL, 
    advocate_accepted BOOLEAN NOT NULL, 
    id UUID NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    CONSTRAINT ck_settlement_amount_nonnegative CHECK (amount >= 0), 
    FOREIGN KEY(created_by_id) REFERENCES users (id), 
    FOREIGN KEY(referral_id) REFERENCES adr_referrals (id) ON DELETE CASCADE
);

CREATE INDEX ix_settlement_agreements_referral_id ON settlement_agreements (referral_id);

CREATE TABLE financial_obligations (
    case_id UUID NOT NULL, 
    agreement_id UUID, 
    obligation_type VARCHAR(30) NOT NULL, 
    amount NUMERIC(14, 2) NOT NULL, 
    currency VARCHAR(3) NOT NULL, 
    description TEXT NOT NULL, 
    status VARCHAR(30) NOT NULL, 
    id UUID NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    CONSTRAINT ck_obligation_amount_nonnegative CHECK (amount >= 0), 
    FOREIGN KEY(agreement_id) REFERENCES settlement_agreements (id) ON DELETE SET NULL, 
    FOREIGN KEY(case_id) REFERENCES cases (id) ON DELETE CASCADE, 
    CONSTRAINT uq_financial_obligation_agreement UNIQUE (agreement_id)
);

CREATE INDEX ix_financial_obligations_agreement_id ON financial_obligations (agreement_id);

CREATE INDEX ix_financial_obligations_case_id ON financial_obligations (case_id);

CREATE TABLE financial_transactions (
    obligation_id UUID, 
    case_id UUID NOT NULL, 
    recorded_by_id UUID NOT NULL, 
    transaction_reference VARCHAR(120) NOT NULL, 
    amount NUMERIC(14, 2) NOT NULL, 
    currency VARCHAR(3) NOT NULL, 
    transaction_type VARCHAR(30) NOT NULL, 
    channel VARCHAR(30) NOT NULL, 
    transaction_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    status VARCHAR(30) NOT NULL, 
    idempotency_key VARCHAR(120), 
    notes TEXT, 
    id UUID NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    CONSTRAINT ck_transaction_amount_positive CHECK (amount > 0), 
    FOREIGN KEY(case_id) REFERENCES cases (id) ON DELETE CASCADE, 
    FOREIGN KEY(obligation_id) REFERENCES financial_obligations (id) ON DELETE SET NULL, 
    FOREIGN KEY(recorded_by_id) REFERENCES users (id), 
    UNIQUE (idempotency_key), 
    UNIQUE (transaction_reference)
);

CREATE INDEX ix_financial_transactions_case_id ON financial_transactions (case_id);

CREATE INDEX ix_financial_transactions_obligation_id ON financial_transactions (obligation_id);

CREATE TABLE instalments (
    obligation_id UUID NOT NULL, 
    due_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    amount NUMERIC(14, 2) NOT NULL, 
    status VARCHAR(30) NOT NULL, 
    id UUID NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    CONSTRAINT ck_instalment_amount_positive CHECK (amount > 0), 
    FOREIGN KEY(obligation_id) REFERENCES financial_obligations (id) ON DELETE CASCADE
);

CREATE INDEX ix_instalments_obligation_id ON instalments (obligation_id);

CREATE TABLE reconciliation_records (
    transaction_id UUID NOT NULL, 
    reconciled_by_id UUID NOT NULL, 
    status VARCHAR(30) NOT NULL, 
    external_reference VARCHAR(120), 
    note TEXT, 
    id UUID NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    PRIMARY KEY (id), 
    FOREIGN KEY(reconciled_by_id) REFERENCES users (id), 
    FOREIGN KEY(transaction_id) REFERENCES financial_transactions (id) ON DELETE CASCADE
);

CREATE INDEX ix_reconciliation_records_transaction_id ON reconciliation_records (transaction_id);

ALTER TABLE audit_logs ADD COLUMN request_id VARCHAR(100);

ALTER TABLE audit_logs ADD COLUMN previous_values TEXT;

ALTER TABLE audit_logs ADD COLUMN new_values TEXT;

CREATE INDEX ix_audit_logs_request_id ON audit_logs (request_id);

ALTER TABLE cases ADD COLUMN priority VARCHAR(30) DEFAULT 'normal' NOT NULL;

ALTER TABLE cases ADD COLUMN category VARCHAR(100);

ALTER TABLE cases ADD COLUMN closed_at TIMESTAMP WITH TIME ZONE;

ALTER TABLE complaints ADD COLUMN claimed_amount NUMERIC(14, 2);

ALTER TABLE complaints ADD COLUMN claimed_currency VARCHAR(3) DEFAULT 'KES' NOT NULL;

ALTER TABLE documents ADD COLUMN version INTEGER DEFAULT '1' NOT NULL;

ALTER TABLE documents ADD COLUMN malware_scan_status VARCHAR(30) DEFAULT 'pending' NOT NULL;

ALTER TABLE documents ADD COLUMN extraction_status VARCHAR(30) DEFAULT 'pending' NOT NULL;

ALTER TABLE documents ADD COLUMN extracted_text TEXT;

ALTER TABLE documents ADD COLUMN extracted_at TIMESTAMP WITH TIME ZONE;

ALTER TABLE notifications ADD COLUMN delivery_status VARCHAR(30) DEFAULT 'delivered' NOT NULL;

ALTER TABLE notifications ADD COLUMN delivery_attempts INTEGER DEFAULT '0' NOT NULL;

ALTER TABLE notifications ADD COLUMN last_error VARCHAR(500);

UPDATE alembic_version SET version_num='1f35c8247942' WHERE alembic_version.version_num = '20261201_0005';

-- Running upgrade 1f35c8247942 -> 20261205_0006

COMMIT;

ALTER TYPE role_name ADD VALUE IF NOT EXISTS 'finance_officer';

BEGIN;

INSERT INTO roles (id, name, description, created_at, updated_at) VALUES (gen_random_uuid(), 'finance_officer'::role_name, 'Finance Officer role', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) ON CONFLICT (name) DO NOTHING;

UPDATE alembic_version SET version_num='20261205_0006' WHERE alembic_version.version_num = '1f35c8247942';

-- Running upgrade 20261205_0006 -> 20261205_0007

ALTER TABLE background_jobs ADD COLUMN next_attempt_at TIMESTAMP WITH TIME ZONE;

UPDATE alembic_version SET version_num='20261205_0007' WHERE alembic_version.version_num = '20261205_0006';

COMMIT;

