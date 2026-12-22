/** Safe to run repeatedly. One statement per entry: Neon's HTTP driver runs one at a time. */
export const SCHEMA = [
  `CREATE SEQUENCE IF NOT EXISTS truck_ref_seq START 25001`,
  `CREATE SEQUENCE IF NOT EXISTS clearing_ref_seq START 2001`,
  `CREATE TABLE IF NOT EXISTS requests (
    id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    ref            text NOT NULL UNIQUE,
    owner_hash     text NOT NULL,
    type           text NOT NULL CHECK (type IN ('quick', 'trucks', 'clearing')),
    status         text NOT NULL DEFAULT 'Pending'
                   CHECK (status IN ('Pending', 'Confirmed', 'In transit', 'Delivered')),
    title          text NOT NULL,
    route          text NOT NULL,
    detail         text NOT NULL,
    temp           text,
    contact_name   text NOT NULL,
    contact_phone  text NOT NULL,
    details        jsonb NOT NULL,
    rating         smallint CHECK (rating BETWEEN 1 AND 5),
    rating_tags    text[] NOT NULL DEFAULT '{}',
    rating_comment text,
    created_at     timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS requests_owner_idx ON requests (owner_hash, created_at DESC)`,
  `ALTER TABLE requests ADD COLUMN IF NOT EXISTS updated_by text`,
  `ALTER TABLE requests ADD COLUMN IF NOT EXISTS updated_at timestamptz`,
  `ALTER TABLE requests ADD COLUMN IF NOT EXISTS alerted_at timestamptz`,
  `ALTER TABLE requests ADD COLUMN IF NOT EXISTS alert_claimed_at timestamptz`,
  `CREATE SEQUENCE IF NOT EXISTS partner_ref_seq START 1001`,
  `CREATE TABLE IF NOT EXISTS partner_applications (
    id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    ref              text NOT NULL UNIQUE DEFAULT 'PT-' || nextval('partner_ref_seq'),
    type             text NOT NULL CHECK (type IN ('trucking', 'clearing')),
    status           text NOT NULL DEFAULT 'New' CHECK (status IN ('New', 'Contacted', 'Approved', 'Declined')),
    company          text NOT NULL,
    contact_name     text NOT NULL,
    contact_phone    text NOT NULL,
    details          jsonb NOT NULL,
    created_at       timestamptz NOT NULL DEFAULT now(),
    updated_by       text,
    updated_at       timestamptz,
    alerted_at       timestamptz,
    alert_claimed_at timestamptz
  )`,
  `CREATE TABLE IF NOT EXISTS rate_limits (
    key        text PRIMARY KEY,
    count      int NOT NULL,
    expires_at timestamptz NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS staff (
    id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email         text NOT NULL UNIQUE,
    name          text NOT NULL,
    password_hash text NOT NULL,
    created_at    timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS staff_sessions (
    token_hash text PRIMARY KEY,
    staff_id   bigint NOT NULL REFERENCES staff (id) ON DELETE CASCADE,
    expires_at timestamptz NOT NULL
  )`,
  // Staff who signed up themselves wait for another staff member to approve them.
  // The default approves only the staff who existed before sign-up did.
  `ALTER TABLE staff ADD COLUMN IF NOT EXISTS approved_at timestamptz DEFAULT now()`,
  `ALTER TABLE staff ALTER COLUMN approved_at DROP DEFAULT`,
  `ALTER TABLE staff ADD COLUMN IF NOT EXISTS approved_by text`,
  `CREATE TABLE IF NOT EXISTS customers (
    id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name          text NOT NULL,
    phone         text NOT NULL UNIQUE,
    email         text UNIQUE,
    password_hash text NOT NULL,
    created_at    timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS customer_sessions (
    token_hash  text PRIMARY KEY,
    customer_id bigint NOT NULL REFERENCES customers (id) ON DELETE CASCADE,
    expires_at  timestamptz NOT NULL
  )`,
  `ALTER TABLE requests ADD COLUMN IF NOT EXISTS customer_id bigint REFERENCES customers (id) ON DELETE SET NULL`,
  `CREATE INDEX IF NOT EXISTS requests_customer_idx ON requests (customer_id, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS customer_resets (
    token_hash  text PRIMARY KEY,
    customer_id bigint NOT NULL REFERENCES customers (id) ON DELETE CASCADE,
    expires_at  timestamptz NOT NULL,
    created_by  text
  )`,
]
