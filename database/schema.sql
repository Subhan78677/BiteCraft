-- PostgreSQL schema for BiteCraft (only needed when DB_HOST is set in backend/.env)
CREATE TABLE IF NOT EXISTS orders (
    id              SERIAL PRIMARY KEY,
    customer_name   VARCHAR(80)  NOT NULL,
    customer_phone  VARCHAR(30)  NOT NULL,
    customer_email  VARCHAR(120),
    address         VARCHAR(250),
    mode            VARCHAR(10)  NOT NULL CHECK (mode IN ('delivery','pickup')),
    payment         VARCHAR(10)  NOT NULL CHECK (payment IN ('cash','card')),
    note            VARCHAR(140),
    subtotal        NUMERIC(10,2) NOT NULL,
    delivery_fee    NUMERIC(10,2) NOT NULL DEFAULT 0,
    tax             NUMERIC(10,2) NOT NULL,
    total_amount    NUMERIC(10,2) NOT NULL,
    items_json      JSONB        NOT NULL,
    status          VARCHAR(20)  NOT NULL DEFAULT 'PENDING'
                    CHECK (status IN ('PENDING','PREPARING','READY','COMPLETED','CANCELLED')),
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ,
    completed_at    TIMESTAMPTZ
);
-- If you created the table with the earlier version of this file, run these once:
ALTER TABLE orders ADD COLUMN IF NOT EXISTS updated_at   TIMESTAMPTZ;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS orders_created_idx ON orders (created_at DESC);
