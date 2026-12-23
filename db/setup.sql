BEGIN;

CREATE TYPE channel AS ENUM ('whatsapp', 'email', 'website', 'manual');
CREATE TYPE intake_status AS ENUM ('received', 'needs_review', 'converted', 'rejected', 'failed');
CREATE TYPE customer_status AS ENUM ('active', 'suspended', 'closed');
CREATE TYPE order_status AS ENUM ('draft', 'confirmed', 'processing', 'dispatched', 'delivered', 'cancelled');
CREATE TYPE approval_status AS ENUM ('pending', 'approved', 'rejected', 'cancelled');
CREATE TYPE approval_type AS ENUM ('credit_override', 'order_change', 'other');

CREATE TABLE customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_number varchar(32) NOT NULL UNIQUE,
  name varchar(160) NOT NULL,
  email varchar(320),
  phone varchar(40),
  credit_limit numeric(12,2) NOT NULL DEFAULT 0,
  outstanding_balance numeric(12,2) NOT NULL DEFAULT 0,
  status customer_status NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sku varchar(40) NOT NULL UNIQUE,
  name varchar(160) NOT NULL,
  aliases jsonb NOT NULL DEFAULT '[]',
  unit_price numeric(12,2) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE inventory (
  product_id uuid PRIMARY KEY REFERENCES products(id),
  quantity_on_hand integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE intake_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  channel channel NOT NULL,
  external_id varchar(200),
  sender varchar(320),
  raw_text text NOT NULL,
  extraction jsonb,
  status intake_status NOT NULL DEFAULT 'received',
  customer_id uuid REFERENCES customers(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX intake_channel_external_unique
  ON intake_messages (channel, external_id);

CREATE TABLE orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number varchar(32) NOT NULL UNIQUE,
  customer_id uuid NOT NULL REFERENCES customers(id),
  intake_message_id uuid UNIQUE REFERENCES intake_messages(id),
  status order_status NOT NULL DEFAULT 'draft',
  total_amount numeric(12,2) NOT NULL DEFAULT 0,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES products(id),
  quantity integer NOT NULL,
  unit_price numeric(12,2) NOT NULL
);

CREATE TABLE approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type approval_type NOT NULL,
  status approval_status NOT NULL DEFAULT 'pending',
  customer_id uuid REFERENCES customers(id),
  order_id uuid REFERENCES orders(id),
  reason text NOT NULL,
  requested_by varchar(80) NOT NULL,
  reviewed_by varchar(80),
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_type varchar(20) NOT NULL,
  actor_id varchar(100),
  action varchar(100) NOT NULL,
  entity_type varchar(50),
  entity_id uuid,
  metadata text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Login tables (Better Auth)
CREATE TABLE "user" (
  id text PRIMARY KEY,
  name text NOT NULL,
  email text NOT NULL UNIQUE,
  email_verified boolean NOT NULL DEFAULT false,
  image text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE session (
  id text PRIMARY KEY,
  expires_at timestamptz NOT NULL,
  token text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  ip_address text,
  user_agent text,
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE
);

CREATE TABLE account (
  id text PRIMARY KEY,
  account_id text NOT NULL,
  provider_id text NOT NULL,
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  access_token text,
  refresh_token text,
  id_token text,
  access_token_expires_at timestamptz,
  refresh_token_expires_at timestamptz,
  scope text,
  password text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX account_provider_account_unique
  ON account (provider_id, account_id);

CREATE TABLE verification (
  id text PRIMARY KEY,
  identifier text NOT NULL,
  value text NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMIT;
