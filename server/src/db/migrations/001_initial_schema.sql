-- =====================================================================
-- FarmChain Trace - Initial schema
-- Centralised PostgreSQL database with SHA-256 hash-linked custody events.
-- gen_random_uuid() is built into PostgreSQL 13+.
-- =====================================================================

-- ---------- Enumerated types ----------
CREATE TYPE user_role AS ENUM ('FARMER', 'DISTRIBUTOR', 'RETAILER', 'ADMIN');
CREATE TYPE account_status AS ENUM ('PENDING', 'ACTIVE', 'SUSPENDED');
CREATE TYPE batch_unit AS ENUM ('KG', 'TON', 'PIECE', 'DOZEN', 'CRATE', 'SACK', 'LITRE');
CREATE TYPE batch_status AS ENUM ('AT_FARM', 'WITH_DISTRIBUTOR', 'WITH_RETAILER');
CREATE TYPE availability_status AS ENUM ('IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK');
CREATE TYPE transfer_status AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED');
CREATE TYPE custody_event_type AS ENUM (
  'BATCH_REGISTERED',
  'BATCH_UPDATED',
  'TRANSFER_REQUESTED',
  'TRANSFER_ACCEPTED',
  'TRANSFER_REJECTED',
  'TRANSFER_CANCELLED',
  'MOVEMENT_RECORDED',
  'AVAILABILITY_UPDATED',
  'QR_GENERATED'
);
CREATE TYPE movement_type AS ENUM (
  'PICKED_UP', 'IN_TRANSIT', 'AT_WAREHOUSE', 'OUT_FOR_DELIVERY', 'DELIVERED'
);

-- ---------- Shared trigger: maintain updated_at ----------
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ---------- users ----------
-- Consumers never have accounts; they use the public traceability pages.
CREATE TABLE users (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name         VARCHAR(100) NOT NULL CHECK (char_length(btrim(full_name)) >= 2),
  email             VARCHAR(255) NOT NULL CHECK (email = lower(email) AND email LIKE '%_@_%'),
  password_hash     VARCHAR(255) NOT NULL,
  role              user_role NOT NULL,
  organization_name VARCHAR(150),
  phone             VARCHAR(20),
  location          VARCHAR(200),
  status            account_status NOT NULL DEFAULT 'ACTIVE',
  last_login_at     TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_email_uq ON users (email);
CREATE INDEX users_role_status_idx ON users (role, status);
CREATE TRIGGER users_updated_at BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------- products (a farmer's catalogue of agricultural products) ----------
CREATE TABLE products (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farmer_id   UUID NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
  name        VARCHAR(120) NOT NULL CHECK (char_length(btrim(name)) >= 2),
  category    VARCHAR(60)  NOT NULL CHECK (char_length(btrim(category)) >= 2),
  variety     VARCHAR(80),
  description TEXT,
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX products_farmer_name_variety_uq
  ON products (farmer_id, lower(name), lower(coalesce(variety, '')));
CREATE INDEX products_farmer_idx ON products (farmer_id);
CREATE TRIGGER products_updated_at BEFORE UPDATE ON products
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------- batches ----------
-- product_name / category / variety are an intentional snapshot taken at
-- registration time, so later catalogue edits never rewrite batch history.
CREATE SEQUENCE batch_code_seq START 1;

CREATE TABLE batches (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_code           VARCHAR(32) NOT NULL UNIQUE,
  public_trace_id      VARCHAR(32) NOT NULL UNIQUE CHECK (public_trace_id ~ '^[A-Za-z0-9_-]{12,32}$'),
  product_id           UUID NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
  farmer_id            UUID NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
  current_custodian_id UUID NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
  product_name         VARCHAR(120) NOT NULL,
  category             VARCHAR(60)  NOT NULL,
  variety              VARCHAR(80),
  quantity             NUMERIC(12, 2) NOT NULL CHECK (quantity > 0),
  unit                 batch_unit NOT NULL,
  harvest_date         DATE NOT NULL,
  origin_farm          VARCHAR(150) NOT NULL,
  origin_location      VARCHAR(200) NOT NULL,
  notes                TEXT,
  status               batch_status NOT NULL DEFAULT 'AT_FARM',
  availability_status  availability_status,
  available_quantity   NUMERIC(12, 2) CHECK (available_quantity >= 0),
  qr_generated_at      TIMESTAMPTZ,
  event_count          INTEGER NOT NULL DEFAULT 0 CHECK (event_count >= 0),
  chain_head_hash      CHAR(64) CHECK (chain_head_hash ~ '^[0-9a-f]{64}$'),
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT batches_available_lte_quantity CHECK (available_quantity IS NULL OR available_quantity <= quantity),
  CONSTRAINT batches_availability_only_at_retailer CHECK (
    status = 'WITH_RETAILER' OR (availability_status IS NULL AND available_quantity IS NULL)
  )
);
CREATE INDEX batches_farmer_idx ON batches (farmer_id);
CREATE INDEX batches_custodian_idx ON batches (current_custodian_id);
CREATE INDEX batches_status_idx ON batches (status);
CREATE INDEX batches_created_idx ON batches (created_at DESC);
CREATE TRIGGER batches_updated_at BEFORE UPDATE ON batches
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------- custody_transfers ----------
CREATE TABLE custody_transfers (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id      UUID NOT NULL REFERENCES batches (id) ON DELETE RESTRICT,
  from_user_id  UUID NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
  to_user_id    UUID NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
  status        transfer_status NOT NULL DEFAULT 'PENDING',
  note          VARCHAR(500),
  response_note VARCHAR(500),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  responded_at  TIMESTAMPTZ,
  CONSTRAINT transfers_distinct_parties CHECK (from_user_id <> to_user_id),
  CONSTRAINT transfers_response_consistency CHECK ((status = 'PENDING') = (responded_at IS NULL))
);
-- At most ONE pending transfer per batch - enforced by the database itself.
CREATE UNIQUE INDEX transfers_one_pending_per_batch
  ON custody_transfers (batch_id) WHERE status = 'PENDING';
CREATE INDEX transfers_to_status_idx ON custody_transfers (to_user_id, status);
CREATE INDEX transfers_from_status_idx ON custody_transfers (from_user_id, status);
CREATE INDEX transfers_batch_idx ON custody_transfers (batch_id);

-- ---------- custody_events (SHA-256 hash chain, append-only) ----------
CREATE TABLE custody_events (
  id                    BIGSERIAL PRIMARY KEY,
  batch_id              UUID NOT NULL REFERENCES batches (id) ON DELETE RESTRICT,
  sequence_no           INTEGER NOT NULL CHECK (sequence_no >= 1),
  event_type            custody_event_type NOT NULL,
  actor_id              UUID NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
  previous_custodian_id UUID REFERENCES users (id) ON DELETE RESTRICT,
  new_custodian_id      UUID REFERENCES users (id) ON DELETE RESTRICT,
  transfer_id           UUID REFERENCES custody_transfers (id) ON DELETE RESTRICT,
  event_data            JSONB NOT NULL DEFAULT '{}'::jsonb,
  event_timestamp       TIMESTAMPTZ(3) NOT NULL,
  previous_hash         CHAR(64) NOT NULL CHECK (previous_hash ~ '^[0-9a-f]{64}$'),
  event_hash            CHAR(64) NOT NULL UNIQUE CHECK (event_hash ~ '^[0-9a-f]{64}$'),
  recorded_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT custody_events_batch_sequence_uq UNIQUE (batch_id, sequence_no)
);
CREATE INDEX custody_events_transfer_idx ON custody_events (transfer_id);
CREATE INDEX custody_events_actor_idx ON custody_events (actor_id);

-- Append-only guard: the application can never UPDATE or DELETE history.
-- (A database superuser could still disable this trigger - which is exactly
-- the scenario the hash-chain verification is designed to detect.)
CREATE OR REPLACE FUNCTION prevent_custody_event_modification() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'custody_events is append-only: % is not permitted', TG_OP
    USING ERRCODE = 'restrict_violation';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER custody_events_append_only
  BEFORE UPDATE OR DELETE ON custody_events
  FOR EACH ROW EXECUTE FUNCTION prevent_custody_event_modification();

-- ---------- product_movements (distributor movement / location records) ----------
-- Each movement record is also anchored in the hash chain via custody_event_id.
CREATE TABLE product_movements (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id         UUID NOT NULL REFERENCES batches (id) ON DELETE RESTRICT,
  custody_event_id BIGINT NOT NULL UNIQUE REFERENCES custody_events (id) ON DELETE RESTRICT,
  recorded_by      UUID NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
  movement_type    movement_type NOT NULL,
  location         VARCHAR(200) NOT NULL CHECK (char_length(btrim(location)) >= 2),
  note             VARCHAR(500),
  recorded_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX product_movements_batch_idx ON product_movements (batch_id, recorded_at);

-- ---------- integrity_checks (history of verification results) ----------
CREATE TABLE integrity_checks (
  id             BIGSERIAL PRIMARY KEY,
  batch_id       UUID NOT NULL REFERENCES batches (id) ON DELETE RESTRICT,
  result         VARCHAR(4) NOT NULL CHECK (result IN ('PASS', 'FAIL')),
  events_checked INTEGER NOT NULL CHECK (events_checked >= 0),
  issues         JSONB NOT NULL DEFAULT '[]'::jsonb,
  source         VARCHAR(10) NOT NULL CHECK (source IN ('ADMIN', 'USER', 'PUBLIC')),
  checked_by     UUID REFERENCES users (id) ON DELETE SET NULL,
  checked_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX integrity_checks_batch_idx ON integrity_checks (batch_id, checked_at DESC);
CREATE INDEX integrity_checks_result_idx ON integrity_checks (result, checked_at DESC);

-- ---------- audit_logs (system activity monitoring) ----------
CREATE TABLE audit_logs (
  id          BIGSERIAL PRIMARY KEY,
  actor_id    UUID REFERENCES users (id) ON DELETE SET NULL,
  action      VARCHAR(60) NOT NULL,
  entity_type VARCHAR(40),
  entity_id   VARCHAR(64),
  details     JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip_address  VARCHAR(64),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX audit_logs_created_idx ON audit_logs (created_at DESC);
CREATE INDEX audit_logs_actor_idx ON audit_logs (actor_id, created_at DESC);
CREATE INDEX audit_logs_action_idx ON audit_logs (action);
