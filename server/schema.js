import { query } from './db.js';

export async function runMigrations() {
  console.log('[DB] Running schema migrations...');

  await query(`
    CREATE TABLE IF NOT EXISTS contacts (
      id            SERIAL PRIMARY KEY,
      email         VARCHAR(255) UNIQUE NOT NULL,
      name          VARCHAR(255),
      phone         VARCHAR(50),
      source        VARCHAR(50) DEFAULT 'website',
      language      VARCHAR(5)  DEFAULT 'en',
      notion_page_id VARCHAR(255),
      ghl_contact_id VARCHAR(255),
      created_at    TIMESTAMPTZ DEFAULT NOW(),
      updated_at    TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  await query(`
    CREATE TABLE IF NOT EXISTS inquiries (
      id               SERIAL PRIMARY KEY,
      contact_id       INTEGER REFERENCES contacts(id) ON DELETE SET NULL,
      name             VARCHAR(255) NOT NULL,
      email            VARCHAR(255) NOT NULL,
      phone            VARCHAR(50),
      zip_code         VARCHAR(20),
      backyard_size    VARCHAR(100),
      budget_range     VARCHAR(100),
      package_interest VARCHAR(100),
      timeline         VARCHAR(100),
      message          TEXT,
      language         VARCHAR(5)  DEFAULT 'en',
      status           VARCHAR(50) DEFAULT 'new',
      source           VARCHAR(50) DEFAULT 'contact_form',
      notion_page_id   VARCHAR(255),
      ghl_contact_id   VARCHAR(255),
      created_at       TIMESTAMPTZ DEFAULT NOW(),
      updated_at       TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  await query(`
    CREATE TABLE IF NOT EXISTS orders (
      id               SERIAL PRIMARY KEY,
      contact_id       INTEGER REFERENCES contacts(id) ON DELETE SET NULL,
      customer_name    VARCHAR(255),
      customer_email   VARCHAR(255),
      customer_phone   VARCHAR(50),
      items            JSONB    NOT NULL DEFAULT '[]',
      subtotal         DECIMAL(12,2) NOT NULL DEFAULT 0,
      total            DECIMAL(12,2) NOT NULL DEFAULT 0,
      payment_method   VARCHAR(20) DEFAULT 'pending',
      status           VARCHAR(50) DEFAULT 'pending',
      stripe_session_id VARCHAR(255),
      tc_accepted      BOOLEAN  DEFAULT FALSE,
      tc_version       VARCHAR(20) DEFAULT '1.0',
      tc_accepted_at   TIMESTAMPTZ,
      language         VARCHAR(5) DEFAULT 'en',
      notes            TEXT,
      notion_page_id   VARCHAR(255),
      ghl_contact_id   VARCHAR(255),
      created_at       TIMESTAMPTZ DEFAULT NOW(),
      updated_at       TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  await query(`
    CREATE TABLE IF NOT EXISTS tc_logs (
      id         SERIAL PRIMARY KEY,
      order_id   INTEGER REFERENCES orders(id) ON DELETE CASCADE,
      ip_address VARCHAR(45),
      user_agent TEXT,
      tc_version VARCHAR(20) DEFAULT '1.0',
      language   VARCHAR(5)  DEFAULT 'en',
      accepted   BOOLEAN DEFAULT TRUE,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  // Indexes
  await query(`CREATE INDEX IF NOT EXISTS idx_inquiries_email   ON inquiries(email);`);
  await query(`CREATE INDEX IF NOT EXISTS idx_inquiries_status  ON inquiries(status);`);
  await query(`CREATE INDEX IF NOT EXISTS idx_orders_status     ON orders(status);`);
  await query(`CREATE INDEX IF NOT EXISTS idx_orders_email      ON orders(customer_email);`);

  // Auto-update updated_at trigger
  await query(`
    CREATE OR REPLACE FUNCTION update_updated_at()
    RETURNS TRIGGER AS $$
    BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
    $$ LANGUAGE plpgsql;
  `);

  for (const tbl of ['contacts', 'inquiries', 'orders']) {
    await query(`
      DROP TRIGGER IF EXISTS trg_${tbl}_updated_at ON ${tbl};
      CREATE TRIGGER trg_${tbl}_updated_at
        BEFORE UPDATE ON ${tbl}
        FOR EACH ROW EXECUTE FUNCTION update_updated_at();
    `);
  }

  console.log('[DB] Migrations complete.');
}
