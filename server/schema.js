import { query } from './db.js';

export async function runMigrations() {
  console.log('[DB] Running schema migrations...');

  // ── contacts ─────────────────────────────────────────────
  await query(`
    CREATE TABLE IF NOT EXISTS contacts (
      id               SERIAL PRIMARY KEY,
      email            VARCHAR(255) UNIQUE NOT NULL,
      name             VARCHAR(255),
      phone            VARCHAR(50),
      zip_code         VARCHAR(20),
      language         VARCHAR(5)   DEFAULT 'en',
      source           VARCHAR(50)  DEFAULT 'website',

      -- CRM lifecycle
      pipeline_stage   VARCHAR(50)  DEFAULT 'lead',
      -- lead → prospect → proposal_sent → client → vip_client → inactive
      lead_score       INTEGER      DEFAULT 0,
      -- 0-100, auto-calculated by classify_contact()

      -- Aggregates (kept in sync by triggers / classify function)
      total_inquiries  INTEGER      DEFAULT 0,
      total_orders     INTEGER      DEFAULT 0,
      ltv              DECIMAL(12,2) DEFAULT 0,
      -- lifetime value: sum of confirmed order totals

      last_activity_at TIMESTAMPTZ,
      tags             TEXT[]       DEFAULT '{}',
      notes            TEXT,

      -- External IDs
      notion_page_id   VARCHAR(255),
      ghl_contact_id   VARCHAR(255),

      created_at       TIMESTAMPTZ  DEFAULT NOW(),
      updated_at       TIMESTAMPTZ  DEFAULT NOW()
    );
  `);

  // ── inquiries ─────────────────────────────────────────────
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
      language         VARCHAR(5)   DEFAULT 'en',
      status           VARCHAR(50)  DEFAULT 'new',
      -- new → contacted → qualified → proposal_sent → closed_won → closed_lost
      source           VARCHAR(50)  DEFAULT 'contact_form',
      notion_page_id   VARCHAR(255),
      ghl_contact_id   VARCHAR(255),
      created_at       TIMESTAMPTZ  DEFAULT NOW(),
      updated_at       TIMESTAMPTZ  DEFAULT NOW()
    );
  `);

  // ── orders ────────────────────────────────────────────────
  await query(`
    CREATE TABLE IF NOT EXISTS orders (
      id                SERIAL PRIMARY KEY,
      contact_id        INTEGER REFERENCES contacts(id) ON DELETE SET NULL,
      customer_name     VARCHAR(255),
      customer_email    VARCHAR(255),
      customer_phone    VARCHAR(50),
      items             JSONB        NOT NULL DEFAULT '[]',
      subtotal          DECIMAL(12,2) NOT NULL DEFAULT 0,
      total             DECIMAL(12,2) NOT NULL DEFAULT 0,
      payment_method    VARCHAR(20)  DEFAULT 'pending',
      status            VARCHAR(50)  DEFAULT 'pending',
      -- pending → pending_payment → confirmed → processing → shipped → delivered → cancelled
      stripe_session_id VARCHAR(255),
      tc_accepted       BOOLEAN      DEFAULT FALSE,
      tc_version        VARCHAR(20)  DEFAULT '1.0',
      tc_accepted_at    TIMESTAMPTZ,
      language          VARCHAR(5)   DEFAULT 'en',
      notes             TEXT,
      notion_page_id    VARCHAR(255),
      ghl_contact_id    VARCHAR(255),
      created_at        TIMESTAMPTZ  DEFAULT NOW(),
      updated_at        TIMESTAMPTZ  DEFAULT NOW()
    );
  `);

  // ── tc_logs ───────────────────────────────────────────────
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

  // ── contact_events — activity log ────────────────────────
  await query(`
    CREATE TABLE IF NOT EXISTS contact_events (
      id          SERIAL PRIMARY KEY,
      contact_id  INTEGER REFERENCES contacts(id) ON DELETE CASCADE,
      event_type  VARCHAR(50) NOT NULL,
      -- inquiry_submitted | order_placed | order_confirmed | stage_changed |
      -- email_sent | call_logged | note_added | ad_click | page_view
      event_data  JSONB DEFAULT '{}',
      created_at  TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  // ── Add new lifecycle columns to contacts if missing ─────
  const newCols = [
    `ALTER TABLE contacts ADD COLUMN IF NOT EXISTS pipeline_stage   VARCHAR(50)   DEFAULT 'lead'`,
    `ALTER TABLE contacts ADD COLUMN IF NOT EXISTS lead_score       INTEGER       DEFAULT 0`,
    `ALTER TABLE contacts ADD COLUMN IF NOT EXISTS total_inquiries  INTEGER       DEFAULT 0`,
    `ALTER TABLE contacts ADD COLUMN IF NOT EXISTS total_orders     INTEGER       DEFAULT 0`,
    `ALTER TABLE contacts ADD COLUMN IF NOT EXISTS ltv              DECIMAL(12,2) DEFAULT 0`,
    `ALTER TABLE contacts ADD COLUMN IF NOT EXISTS last_activity_at TIMESTAMPTZ`,
    `ALTER TABLE contacts ADD COLUMN IF NOT EXISTS tags             TEXT[]        DEFAULT '{}'`,
    `ALTER TABLE contacts ADD COLUMN IF NOT EXISTS notes            TEXT`,
    `ALTER TABLE contacts ADD COLUMN IF NOT EXISTS zip_code         VARCHAR(20)`,
  ];
  for (const col of newCols) {
    await query(col);
  }

  // ── Indexes ───────────────────────────────────────────────
  await query(`CREATE INDEX IF NOT EXISTS idx_contacts_stage    ON contacts(pipeline_stage);`);
  await query(`CREATE INDEX IF NOT EXISTS idx_contacts_score    ON contacts(lead_score DESC);`);
  await query(`CREATE INDEX IF NOT EXISTS idx_contacts_email    ON contacts(email);`);
  await query(`CREATE INDEX IF NOT EXISTS idx_inquiries_email   ON inquiries(email);`);
  await query(`CREATE INDEX IF NOT EXISTS idx_inquiries_status  ON inquiries(status);`);
  await query(`CREATE INDEX IF NOT EXISTS idx_orders_status     ON orders(status);`);
  await query(`CREATE INDEX IF NOT EXISTS idx_orders_email      ON orders(customer_email);`);
  await query(`CREATE INDEX IF NOT EXISTS idx_events_contact    ON contact_events(contact_id, created_at DESC);`);

  // ── Auto updated_at trigger ───────────────────────────────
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

  // ── classify_contact() — intelligent auto-scoring ────────
  // Recalculates lead_score and pipeline_stage for a contact
  // based on all available signals. Call after every inquiry or order event.
  await query(`
    CREATE OR REPLACE FUNCTION classify_contact(p_contact_id INTEGER)
    RETURNS void AS $$
    DECLARE
      v_inquiries       INTEGER;
      v_orders_total    INTEGER;
      v_orders_confirmed INTEGER;
      v_ltv             DECIMAL;
      v_score           INTEGER := 0;
      v_stage           VARCHAR(50);
      v_budget          VARCHAR(100);
      v_last_budget     VARCHAR(100);
    BEGIN
      -- Count inquiries
      SELECT COUNT(*) INTO v_inquiries
        FROM inquiries WHERE contact_id = p_contact_id;

      -- Count and sum orders
      SELECT
        COUNT(*),
        COUNT(*) FILTER (WHERE status IN ('confirmed','processing','shipped','delivered')),
        COALESCE(SUM(total) FILTER (WHERE status IN ('confirmed','processing','shipped','delivered')), 0)
      INTO v_orders_total, v_orders_confirmed, v_ltv
        FROM orders WHERE contact_id = p_contact_id;

      -- Budget signal from most recent inquiry
      SELECT budget_range INTO v_last_budget
        FROM inquiries WHERE contact_id = p_contact_id
        ORDER BY created_at DESC LIMIT 1;

      -- ── Scoring rules ──────────────────────────────────
      -- Inquiry submitted                    +10
      v_score := v_score + LEAST(v_inquiries * 10, 30);

      -- Package interest provided            +15
      v_score := v_score + (
        SELECT COALESCE(MIN(15), 0) FROM inquiries
        WHERE contact_id = p_contact_id AND package_interest IS NOT NULL AND package_interest <> ''
      );

      -- Phone provided                       +10
      v_score := v_score + (
        SELECT COALESCE(MIN(10), 0) FROM contacts
        WHERE id = p_contact_id AND phone IS NOT NULL AND phone <> ''
      );

      -- Budget signals
      IF v_last_budget IN ('160k+', '120k-160k', '80k-120k') THEN
        v_score := v_score + 20;
      ELSIF v_last_budget IN ('40k-80k', '20k-40k') THEN
        v_score := v_score + 10;
      END IF;

      -- Order placed                         +20 each (max 40)
      v_score := v_score + LEAST(v_orders_total * 20, 40);

      -- Confirmed order                      +25 extra each (max 50)
      v_score := v_score + LEAST(v_orders_confirmed * 25, 50);

      -- Cap at 100
      v_score := LEAST(v_score, 100);

      -- ── Stage classification ────────────────────────────
      IF v_orders_confirmed >= 3 OR v_ltv >= 5000 THEN
        v_stage := 'vip_client';
      ELSIF v_orders_confirmed >= 1 THEN
        v_stage := 'client';
      ELSIF v_orders_total >= 1 THEN
        v_stage := 'proposal_sent';
      ELSIF v_score >= 40 THEN
        v_stage := 'prospect';
      ELSE
        v_stage := 'lead';
      END IF;

      -- ── Update contact ──────────────────────────────────
      UPDATE contacts SET
        lead_score       = v_score,
        pipeline_stage   = v_stage,
        total_inquiries  = v_inquiries,
        total_orders     = v_orders_total,
        ltv              = v_ltv,
        last_activity_at = NOW()
      WHERE id = p_contact_id;
    END;
    $$ LANGUAGE plpgsql;
  `);

  // ── Pipeline summary view ─────────────────────────────────
  await query(`
    CREATE OR REPLACE VIEW pipeline_summary AS
    SELECT
      pipeline_stage,
      COUNT(*)                                    AS total_contacts,
      ROUND(AVG(lead_score))                      AS avg_score,
      SUM(ltv)                                    AS total_ltv,
      COUNT(*) FILTER (WHERE last_activity_at > NOW() - INTERVAL '30 days') AS active_30d
    FROM contacts
    GROUP BY pipeline_stage
    ORDER BY
      CASE pipeline_stage
        WHEN 'vip_client'     THEN 1
        WHEN 'client'         THEN 2
        WHEN 'proposal_sent'  THEN 3
        WHEN 'prospect'       THEN 4
        WHEN 'lead'           THEN 5
        WHEN 'inactive'       THEN 6
        ELSE 7
      END;
  `);

  // ── users ─────────────────────────────────────────────────
  await query(`
    CREATE TABLE IF NOT EXISTS users (
      id            SERIAL PRIMARY KEY,
      email         VARCHAR(255) UNIQUE NOT NULL,
      name          VARCHAR(255) NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      role          VARCHAR(20)  NOT NULL DEFAULT 'client',
      contact_id    INTEGER REFERENCES contacts(id) ON DELETE SET NULL,
      created_at    TIMESTAMPTZ  DEFAULT NOW(),
      updated_at    TIMESTAMPTZ  DEFAULT NOW()
    );
  `);

  // ── sessions ──────────────────────────────────────────────
  await query(`
    CREATE TABLE IF NOT EXISTS sessions (
      id         SERIAL PRIMARY KEY,
      user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token      TEXT    NOT NULL UNIQUE,
      expires_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);
  await query(`CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token);`);
  await query(`CREATE INDEX IF NOT EXISTS idx_sessions_user  ON sessions(user_id);`);

  // ── page_views ────────────────────────────────────────────
  await query(`
    CREATE TABLE IF NOT EXISTS page_views (
      id         SERIAL PRIMARY KEY,
      path       VARCHAR(255) NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);
  await query(`CREATE INDEX IF NOT EXISTS idx_page_views_path ON page_views(path);`);
  await query(`CREATE INDEX IF NOT EXISTS idx_page_views_time ON page_views(created_at);`);

  // ── google_oauth ──────────────────────────────────────────
  await query(`
    CREATE TABLE IF NOT EXISTS google_oauth (
      id             SERIAL PRIMARY KEY,
      access_token   TEXT,
      refresh_token  TEXT,
      token_expiry   TIMESTAMPTZ,
      account_name   VARCHAR(255),
      location_name  VARCHAR(255),
      updated_at     TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  // ── Add google_id to users if missing ────────────────────
  await query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS google_id VARCHAR(255) UNIQUE`);
  // ── Add google_login_disabled to block email-fallback auto-link after admin unlink
  await query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS google_login_disabled BOOLEAN NOT NULL DEFAULT false`);

  // Trigger for users updated_at
  await query(`
    DROP TRIGGER IF EXISTS trg_users_updated_at ON users;
    CREATE TRIGGER trg_users_updated_at
      BEFORE UPDATE ON users
      FOR EACH ROW EXECUTE FUNCTION update_updated_at();
  `);

  // Clean expired sessions periodically (on startup)
  query(`DELETE FROM sessions WHERE expires_at < NOW()`).catch(() => {});

  // ── chat_sessions ──────────────────────────────────────────
  await query(`
    CREATE TABLE IF NOT EXISTS chat_sessions (
      id              SERIAL PRIMARY KEY,
      name            VARCHAR(255) NOT NULL,
      email           VARCHAR(255),
      phone           VARCHAR(50),
      status          VARCHAR(20)  DEFAULT 'open',
      message_count   INTEGER      DEFAULT 0,
      last_message_at TIMESTAMPTZ,
      created_at      TIMESTAMPTZ  DEFAULT NOW()
    );
  `);

  // ── chat_messages ──────────────────────────────────────────
  await query(`
    CREATE TABLE IF NOT EXISTS chat_messages (
      id         SERIAL PRIMARY KEY,
      session_id INTEGER NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE,
      sender     VARCHAR(10) NOT NULL,
      content    TEXT        NOT NULL,
      flagged    BOOLEAN     DEFAULT false,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);
  await query(`CREATE INDEX IF NOT EXISTS idx_chat_messages_session ON chat_messages(session_id, created_at);`);

  // ── blog_posts ────────────────────────────────────────────
  await query(`
    CREATE TABLE IF NOT EXISTS blog_posts (
      id           SERIAL PRIMARY KEY,
      title        VARCHAR(255)  NOT NULL,
      slug         VARCHAR(255)  UNIQUE,
      content      TEXT,
      excerpt      TEXT,
      author_name  VARCHAR(255),
      author_email VARCHAR(255),
      type         VARCHAR(20)   DEFAULT 'admin',
      status       VARCHAR(20)   DEFAULT 'draft',
      cover_image  TEXT,
      created_at   TIMESTAMPTZ   DEFAULT NOW(),
      updated_at   TIMESTAMPTZ   DEFAULT NOW(),
      published_at TIMESTAMPTZ
    );
  `);
  await query(`CREATE INDEX IF NOT EXISTS idx_blog_posts_status ON blog_posts(status, published_at DESC);`);

  // ── site_reviews ──────────────────────────────────────────
  await query(`
    CREATE TABLE IF NOT EXISTS site_reviews (
      id         SERIAL PRIMARY KEY,
      name       VARCHAR(255) NOT NULL,
      email      VARCHAR(255),
      rating     INTEGER      DEFAULT 5 CHECK (rating BETWEEN 1 AND 5),
      content    TEXT         NOT NULL,
      status     VARCHAR(20)  DEFAULT 'pending',
      post_id    INTEGER      REFERENCES blog_posts(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ  DEFAULT NOW()
    );
  `);
  await query(`CREATE INDEX IF NOT EXISTS idx_site_reviews_status ON site_reviews(status, created_at DESC);`);

  // ── site_settings — generic key/value store for site-wide toggles ──
  await query(`
    CREATE TABLE IF NOT EXISTS site_settings (
      key        VARCHAR(100) PRIMARY KEY,
      value      JSONB        NOT NULL DEFAULT '{}',
      updated_at TIMESTAMPTZ  DEFAULT NOW()
    );
  `);

  console.log('[DB] Migrations complete ✓');
}
