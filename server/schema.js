import { query } from './db.js';
import { migrateFurniture } from './lib/furnitureCatalog.js';
import { applyApplianceProductUpdates } from './lib/applianceProductUpdates.js';

export async function runMigrations() {
  console.log('[DB] Running schema migrations...');

  // Shared by every application instance so rate-limit quotas cannot be
  // reset merely by a load balancer sending the next request elsewhere.
  await query(`
    CREATE TABLE IF NOT EXISTS rate_limit_counters (
      namespace    TEXT        NOT NULL,
      key          TEXT        NOT NULL,
      total_hits   INTEGER     NOT NULL DEFAULT 0,
      reset_at     TIMESTAMPTZ NOT NULL,
      PRIMARY KEY (namespace, key)
    );
  `);
  await query(`
    CREATE INDEX IF NOT EXISTS idx_rate_limit_counters_reset_at
    ON rate_limit_counters(reset_at);
  `);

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
  // Materials the visitor picked from the homepage catalog mosaic before
  // submitting the quote form — [{id, name, image}, ...]. Added after the
  // table already existed in production, so it's a guarded ALTER, not part
  // of the CREATE TABLE above.
  await query(`ALTER TABLE inquiries ADD COLUMN IF NOT EXISTS selected_materials JSONB DEFAULT '[]'::jsonb;`);
  // SMS consent proof for A2P/carrier compliance — records the explicit opt-in and its timestamp.
  await query(`ALTER TABLE inquiries ADD COLUMN IF NOT EXISTS sms_consent BOOLEAN DEFAULT FALSE;`);
  await query(`ALTER TABLE inquiries ADD COLUMN IF NOT EXISTS sms_consent_at TIMESTAMPTZ;`);
  // Anti-fake-lead email verification: a 6-digit code is emailed on submit and
  // the inquiry is flagged verified once the submitter enters it. Only the
  // SHA-256 hash of the code is stored.
  await query(`ALTER TABLE inquiries ADD COLUMN IF NOT EXISTS email_verified BOOLEAN DEFAULT FALSE;`);
  await query(`ALTER TABLE inquiries ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMPTZ;`);
  await query(`ALTER TABLE inquiries ADD COLUMN IF NOT EXISTS verify_code_hash TEXT;`);
  await query(`ALTER TABLE inquiries ADD COLUMN IF NOT EXISTS verify_code_expires_at TIMESTAMPTZ;`);
  // Random opaque token identifying the inquiry in the public verify/resend
  // endpoints — sequential ids must never be accepted there, or anyone could
  // spam codes / churn other people's verifications.
  await query(`ALTER TABLE inquiries ADD COLUMN IF NOT EXISTS verify_token TEXT;`);
  await query(`ALTER TABLE inquiries ADD COLUMN IF NOT EXISTS verify_resend_count INTEGER DEFAULT 0;`);
  await query(`CREATE INDEX IF NOT EXISTS idx_inquiries_verify_token ON inquiries(verify_token);`);
  // Qualification and campaign attribution captured by the high-ticket
  // landing page. Individual columns keep the values searchable/exportable
  // for CRM follow-up instead of burying them inside one opaque JSON object.
  await query(`ALTER TABLE inquiries ADD COLUMN IF NOT EXISTS city VARCHAR(120);`);
  await query(`ALTER TABLE inquiries ADD COLUMN IF NOT EXISTS project_type VARCHAR(120);`);
  await query(`ALTER TABLE inquiries ADD COLUMN IF NOT EXISTS project_goal TEXT;`);
  await query(`ALTER TABLE inquiries ADD COLUMN IF NOT EXISTS utm_source VARCHAR(200);`);
  await query(`ALTER TABLE inquiries ADD COLUMN IF NOT EXISTS utm_medium VARCHAR(200);`);
  await query(`ALTER TABLE inquiries ADD COLUMN IF NOT EXISTS utm_campaign VARCHAR(300);`);
  await query(`ALTER TABLE inquiries ADD COLUMN IF NOT EXISTS utm_content VARCHAR(300);`);
  await query(`ALTER TABLE inquiries ADD COLUMN IF NOT EXISTS meta_campaign_id VARCHAR(200);`);
  await query(`ALTER TABLE inquiries ADD COLUMN IF NOT EXISTS meta_ad_set_id VARCHAR(200);`);
  await query(`ALTER TABLE inquiries ADD COLUMN IF NOT EXISTS meta_ad_id VARCHAR(200);`);

  // ── orders ────────────────────────────────────────────────
  await query(`
    CREATE TABLE IF NOT EXISTS orders (
      id                SERIAL PRIMARY KEY,
      contact_id        INTEGER REFERENCES contacts(id) ON DELETE SET NULL,
      customer_name     VARCHAR(255),
      customer_email    VARCHAR(255),
      customer_phone    VARCHAR(50),
      shipping_address  TEXT,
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
      archived          BOOLEAN      DEFAULT FALSE,
      archived_reason   TEXT,
      archived_at       TIMESTAMPTZ,
      created_at        TIMESTAMPTZ  DEFAULT NOW(),
      updated_at        TIMESTAMPTZ  DEFAULT NOW()
    );
  `);
  await query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS archived BOOLEAN DEFAULT FALSE;`);
  await query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS archived_reason TEXT;`);
  await query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;`);
  await query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS pricing_pending BOOLEAN NOT NULL DEFAULT false;`);
  await query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS tax_rate DECIMAL(5,4) NOT NULL DEFAULT 0;`);
  await query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS tax_amount DECIMAL(12,2) NOT NULL DEFAULT 0;`);
  await query(`ALTER TABLE orders ALTER COLUMN total DROP NOT NULL;`);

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
      -- email_sent | call_logged | note_added | ad_click | page_view |
      -- project_stage_changed | document_added | portal_login_created
      event_data  JSONB DEFAULT '{}',
      created_at  TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  // ── documents — contracts, warranty, invoices per client ──
  await query(`
    CREATE TABLE IF NOT EXISTS documents (
      id          SERIAL PRIMARY KEY,
      contact_id  INTEGER REFERENCES contacts(id) ON DELETE CASCADE,
      order_id    INTEGER REFERENCES orders(id) ON DELETE SET NULL,
      name        VARCHAR(255) NOT NULL,
      type        VARCHAR(50) DEFAULT 'other',
      -- contract | warranty | invoice | other
      file_path   VARCHAR(500) NOT NULL,
      uploaded_at TIMESTAMPTZ DEFAULT NOW()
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
    // new_lead → contacted → quote_sent → contract_signed → in_production → installation → completed → warranty
    `ALTER TABLE contacts ADD COLUMN IF NOT EXISTS project_stage    VARCHAR(50)   DEFAULT 'new_lead'`,
    // Set when pipeline_stage = 'not_interested' — the reason the client is being archived.
    `ALTER TABLE contacts ADD COLUMN IF NOT EXISTS not_interested_reason TEXT`,
    // Manual per-client finance fields: what the project cost the company, and estimated profit margin.
    `ALTER TABLE contacts ADD COLUMN IF NOT EXISTS project_cost      DECIMAL(12,2)`,
    `ALTER TABLE contacts ADD COLUMN IF NOT EXISTS estimated_profit  DECIMAL(12,2)`,
    // Free-form shipping address for the simplified "Request Order" checkout flow.
    `ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipping_address TEXT`,
  ];
  for (const col of newCols) {
    await query(col);
  }

  // ── expenses — company expense ledger (ads, agency, subscriptions, payments) ──
  await query(`
    CREATE TABLE IF NOT EXISTS expenses (
      id           SERIAL PRIMARY KEY,
      category     VARCHAR(30)  NOT NULL DEFAULT 'other',
      -- advertising | agency | subscriptions | payments | other
      description  VARCHAR(255),
      amount       DECIMAL(12,2) NOT NULL,
      expense_date DATE          NOT NULL DEFAULT CURRENT_DATE,
      created_at   TIMESTAMPTZ   DEFAULT NOW()
    );
  `);
  await query(`CREATE INDEX IF NOT EXISTS idx_expenses_date     ON expenses(expense_date DESC);`);
  await query(`CREATE INDEX IF NOT EXISTS idx_expenses_category ON expenses(category);`);

  // ── Indexes ───────────────────────────────────────────────
  await query(`CREATE INDEX IF NOT EXISTS idx_contacts_stage    ON contacts(pipeline_stage);`);
  await query(`CREATE INDEX IF NOT EXISTS idx_contacts_score    ON contacts(lead_score DESC);`);
  await query(`CREATE INDEX IF NOT EXISTS idx_contacts_email    ON contacts(email);`);
  await query(`CREATE INDEX IF NOT EXISTS idx_inquiries_email   ON inquiries(email);`);
  await query(`CREATE INDEX IF NOT EXISTS idx_inquiries_status  ON inquiries(status);`);
  await query(`CREATE INDEX IF NOT EXISTS idx_orders_status     ON orders(status);`);
  await query(`CREATE INDEX IF NOT EXISTS idx_orders_email      ON orders(customer_email);`);
  await query(`CREATE INDEX IF NOT EXISTS idx_events_contact    ON contact_events(contact_id, created_at DESC);`);
  await query(`CREATE INDEX IF NOT EXISTS idx_documents_contact ON documents(contact_id);`);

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

      -- Budget signals. Current homepage ranges are scored first; legacy
      -- values remain supported so older inquiries keep their meaning.
      IF v_last_budget IN ('50k-plus', '160k+', '120k-160k', '80k-120k') THEN
        v_score := v_score + 25;
      ELSIF v_last_budget IN ('30k-50k', '40k-80k') THEN
        v_score := v_score + 20;
      ELSIF v_last_budget IN ('15k-30k', '20k-40k') THEN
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

      -- Don't auto-reclassify a contact the admin manually marked "not interested" —
      -- new inquiries/orders shouldn't silently pull them back into the pipeline.
      IF (SELECT pipeline_stage FROM contacts WHERE id = p_contact_id) = 'not_interested' THEN
        UPDATE contacts SET
          lead_score       = v_score,
          total_inquiries  = v_inquiries,
          total_orders     = v_orders_total,
          ltv              = v_ltv,
          last_activity_at = NOW()
        WHERE id = p_contact_id;
        RETURN;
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
  // ── Add email_verified — false for public self-signups until they confirm
  // their inbox with a code; true for Google logins (Google already verifies
  // email ownership) and for accounts created directly by an admin (trusted).
  await query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT false`);

  // ── verification_codes ── one-time codes for email verification & password reset
  await query(`
    CREATE TABLE IF NOT EXISTS verification_codes (
      id         SERIAL PRIMARY KEY,
      user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      code_hash  VARCHAR(255) NOT NULL,
      type       VARCHAR(20)  NOT NULL, -- 'email_verify' | 'password_reset'
      expires_at TIMESTAMPTZ  NOT NULL,
      used_at    TIMESTAMPTZ,
      created_at TIMESTAMPTZ  DEFAULT NOW()
    );
  `);
  await query(`CREATE INDEX IF NOT EXISTS idx_verification_codes_user ON verification_codes(user_id, type);`);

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
      language     VARCHAR(5)    DEFAULT 'en',
      created_at   TIMESTAMPTZ   DEFAULT NOW(),
      updated_at   TIMESTAMPTZ   DEFAULT NOW(),
      published_at TIMESTAMPTZ
    );
  `);
  await query(`ALTER TABLE blog_posts ADD COLUMN IF NOT EXISTS language VARCHAR(5) DEFAULT 'en';`);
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
      language   VARCHAR(5)   DEFAULT 'en',
      created_at TIMESTAMPTZ  DEFAULT NOW()
    );
  `);
  await query(`ALTER TABLE site_reviews ADD COLUMN IF NOT EXISTS language VARCHAR(5) DEFAULT 'en';`);
  await query(`ALTER TABLE site_reviews ADD COLUMN IF NOT EXISTS photos JSONB DEFAULT '[]'::jsonb;`);
  await query(`CREATE INDEX IF NOT EXISTS idx_site_reviews_status ON site_reviews(status, created_at DESC);`);

  // ── site_settings — generic key/value store for site-wide toggles ──
  await query(`
    CREATE TABLE IF NOT EXISTS site_settings (
      key        VARCHAR(100) PRIMARY KEY,
      value      JSONB        NOT NULL DEFAULT '{}',
      updated_at TIMESTAMPTZ  DEFAULT NOW()
    );
  `);

  // ── faqs ──────────────────────────────────────────────────
  await query(`
    CREATE TABLE IF NOT EXISTS faqs (
      id         SERIAL PRIMARY KEY,
      question   TEXT         NOT NULL,
      answer     TEXT         NOT NULL,
      category   VARCHAR(100) DEFAULT 'General',
      sort_order INTEGER      DEFAULT 0,
      status     VARCHAR(20)  DEFAULT 'published',
      language   VARCHAR(5)   DEFAULT 'es',
      created_at TIMESTAMPTZ  DEFAULT NOW(),
      updated_at TIMESTAMPTZ  DEFAULT NOW()
    );
  `);
  await query(`ALTER TABLE faqs ADD COLUMN IF NOT EXISTS language VARCHAR(5) DEFAULT 'es';`);
  await query(`CREATE INDEX IF NOT EXISTS idx_faqs_status ON faqs(status, language, category, sort_order);`);

  // Seed default FAQs (Spanish + English) — run each language independently
  // so an English seed can backfill an existing Spanish-only install.
  const faqEsCount = await query(`SELECT COUNT(*)::int AS n FROM faqs WHERE language = 'es'`);
  const faqEnCount = await query(`SELECT COUNT(*)::int AS n FROM faqs WHERE language = 'en'`);
  const needsEs = faqEsCount.rows[0].n === 0;
  const needsEn = faqEnCount.rows[0].n === 0;
  if (needsEs || needsEn) {
    const seedFaqs = [
      ['Costos y Presupuesto', '¿Cuánto cuesta instalar una pérgola de aluminio en Florida?', 'El costo varía según tamaño, materiales y ubicación, pero la mayoría de nuestros proyectos residenciales de pérgolas de aluminio comienzan alrededor de unos pocos miles de dólares y aumentan según personalización, tamaño y extras como iluminación LED o paneles louvered motorizados. Solicita una cotización gratuita para un número exacto basado en tu propiedad.'],
      ['Costos y Presupuesto', '¿Es normal el precio que me cotizaron?', 'El precio por pie cuadrado en Florida varía según el tipo de estructura (fija, louvered/motorizada, insulada), los materiales y la complejidad del terreno. Si tienes dudas sobre una cotización, contáctanos y con gusto revisamos el detalle contigo sin compromiso.'],
      ['Costos y Presupuesto', '¿Qué diferencia de precio hay entre pérgola de madera y de aluminio?', 'El aluminio suele tener un costo inicial similar o algo mayor que la madera, pero requiere mucho menos mantenimiento a largo plazo, no se pudre, no atrae termitas y resiste mejor la humedad y el clima costero de Florida — lo que reduce el costo total de propiedad con el tiempo.'],
      ['Costos y Presupuesto', '¿Ofrecen financiamiento?', 'Actualmente no ofrecemos financiamiento propio, pero podemos orientarte sobre opciones de terceros para proyectos de renovación exterior. Consúltanos al momento de tu cotización.'],
      ['Costos y Presupuesto', '¿Qué incluye cada paquete de diseño (Essential/Signature/Master Plan)? ¿Es solo diseño o también construcción?', 'Nuestros paquetes de diseño (Essential, Signature y Master Plan) son conceptuales: incluyen planos 2D, renders 3D, mood board y lista de materiales referencial. No incluyen la construcción ni permisos salvo que se indique explícitamente en una propuesta firmada aparte. Para construcción te conectamos con nuestra red de contratistas e ingenieros.'],
      ['Costos y Presupuesto', '¿Cuánto cuesta el mantenimiento a largo plazo?', 'Las estructuras de aluminio requieren un mantenimiento mínimo: normalmente basta con limpiar con agua y jabón un par de veces al año. No necesitan pintura, sellado ni tratamiento contra termitas como la madera.'],
      ['Permisos y HOA', '¿Necesito permiso para construir una pérgola en Florida?', 'En la mayoría de los condados y ciudades de Florida sí se requiere permiso de construcción para pérgolas permanentes, especialmente si están ancladas a una losa de concreto o conectadas a la vivienda. Los requisitos varían por jurisdicción — te ayudamos a confirmar qué aplica a tu propiedad.'],
      ['Permisos y HOA', '¿Cuál es la diferencia entre pérgola attached (pegada a la casa) y freestanding (independiente)?', 'Una pérgola se considera "attached" cuando al menos el 20% de su perímetro toca o se conecta a la estructura principal de la casa; esto generalmente implica requisitos de permiso e ingeniería más estrictos que una pérgola freestanding (independiente), que se instala separada de la vivienda.'],
      ['Permisos y HOA', '¿Hay un límite de tamaño para pérgolas freestanding?', 'Sí, muchas jurisdicciones de Florida permiten estructuras freestanding de hasta aproximadamente 200 pies cuadrados sin ciertos requisitos adicionales de permiso en viviendas unifamiliares, pero esto varía por ciudad y condado — lo confirmamos como parte de tu propuesta.'],
      ['Permisos y HOA', '¿Mi HOA puede exigir cambios en el diseño aunque el condado ya lo haya aprobado?', 'Sí. La aprobación del condado o ciudad y la aprobación de tu HOA (asociación de propietarios) son procesos independientes. Tu HOA puede tener sus propias reglas estéticas o de altura, incluso si el diseño ya cumple con el código de construcción local.'],
      ['Permisos y HOA', '¿Ustedes tramitan el permiso por mí?', 'Sí, podemos ayudarte a coordinar el proceso de permisos junto con nuestra red de ingenieros y contratistas licenciados, dependiendo del alcance de tu proyecto.'],
      ['Permisos y HOA', '¿Cuánto tarda el proceso de permiso y la construcción?', 'Los tiempos de permiso varían de 2 a 8 semanas según la ciudad y la complejidad del proyecto; la construcción en sí normalmente toma entre 1 y 3 semanas una vez aprobado el permiso. Te damos un cronograma específico en tu propuesta.'],
      ['Permisos y HOA', '¿Necesito planos firmados y sellados por un ingeniero?', 'La mayoría de los permisos de pérgolas y estructuras exteriores permanentes en Florida requieren planos sellados por un ingeniero licenciado, especialmente en zonas de alto viento. Nuestra red de ingenieros puede proporcionar estos planos como parte del proceso.'],
      ['Permisos y HOA', '¿Un gazebo o pérgola comprado ya armado pasa la inspección de la ciudad?', 'No siempre. Muchas estructuras prefabricadas o compradas por internet no cumplen automáticamente con los códigos de viento e ingeniería de Florida. Antes de comprar e instalar una estructura de nuestra tienda "Patio Shopping", te recomendamos confirmar los requisitos de permiso de tu ciudad.'],
      ['Materiales y Tipos', '¿Qué diferencia hay entre aluminio, madera y vinilo?', 'El aluminio es liviano, resistente a la corrosión, no requiere mantenimiento frecuente y soporta mejor el clima húmedo y salino de Florida. La madera ofrece una estética cálida pero requiere sellado, pintura y tratamiento regular contra termitas y humedad. El vinilo es económico pero puede decolorarse y volverse quebradizo con el sol intenso.'],
      ['Materiales y Tipos', '¿Qué es una pérgola louvered o motorizada (bioclimática)?', 'Es una pérgola con paneles o lamas ajustables que se abren y cierran (manualmente o con motor/control remoto) para regular la luz solar, la ventilación y la protección contra la lluvia, adaptándose al clima en tiempo real.'],
      ['Materiales y Tipos', '¿Qué es una pérgola insulada y en qué se diferencia de una abierta?', 'Una pérgola insulada tiene un techo sólido con núcleo aislante que bloquea completamente el sol y la lluvia, funcionando casi como una extensión cerrada de la casa. Una pérgola abierta o louvered permite mayor paso de luz y aire.'],
      ['Materiales y Tipos', '¿Tienen opción de pérgola solar?', 'Sí, ofrecemos pérgolas solares que integran paneles fotovoltaicos en la estructura del techo, generando energía mientras proporcionan sombra — una opción cada vez más solicitada en Florida.'],
      ['Materiales y Tipos', '¿El aluminio se oxida con el aire salado de la costa?', 'El aluminio de calidad arquitectónica con acabado en polvo (powder coating) es altamente resistente a la corrosión, incluso en zonas costeras con aire salado, a diferencia del acero o el hierro sin tratar.'],
      ['Materiales y Tipos', '¿Puedo elegir un acabado que imite madera?', 'Sí, ofrecemos acabados de aluminio con textura y color que imitan la apariencia de la madera natural, combinando la estética cálida de la madera con la durabilidad del aluminio.'],
      ['Materiales y Tipos', '¿Cuál es la diferencia entre pérgola y gazebo?', 'Una pérgola generalmente tiene un techo abierto o de lamas ajustables y suele adosarse a la vivienda o instalarse independiente; un gazebo típicamente es una estructura independiente con techo sólido y cerrado, a menudo de forma octagonal o circular.'],
      ['Clima y Resistencia', '¿Las pérgolas de aluminio resisten huracanes?', 'Sí, nuestras estructuras de aluminio se diseñan e instalan conforme a los códigos de construcción de Florida para zonas de alto viento, con ingeniería certificada según la ubicación y exposición de tu propiedad.'],
      ['Clima y Resistencia', '¿A cuántas millas por hora (mph) de viento están certificadas?', 'La certificación exacta depende del diseño, la ubicación y los planos de ingeniería específicos de tu proyecto; muchas de nuestras estructuras se certifican para velocidades de viento de 150+ mph conforme al código de Florida. Confirmamos el rating exacto en tu propuesta de ingeniería.'],
      ['Clima y Resistencia', '¿Hay filtraciones cuando llueve?', 'Las pérgolas insuladas y los sistemas louvered motorizados de calidad están diseñados con sistemas de drenaje que evitan filtraciones cuando están cerrados. Las pérgolas abiertas, por diseño, permiten el paso de lluvia entre las lamas.'],
      ['Clima y Resistencia', '¿Debo hacer algo antes de una tormenta?', 'Las estructuras motorizadas louvered deben cerrarse o asegurarse según las recomendaciones del fabricante antes de un huracán. Te damos instrucciones específicas de cuidado según el modelo instalado.'],
      ['Diseño e Instalación', '¿Se adapta a un patio pequeño o de forma irregular?', 'Sí, diseñamos cada proyecto a la medida de tu espacio, incluyendo patios pequeños, irregulares o con restricciones de acceso.'],
      ['Diseño e Instalación', '¿Incluye iluminación LED integrada?', 'La iluminación LED integrada está disponible como opción en la mayoría de nuestros modelos de pérgola y se puede agregar a tu propuesta.'],
      ['Diseño e Instalación', '¿Puedo agregar mosquiteros o cortinas retráctiles?', 'Sí, ofrecemos mosquiteros, cortinas retráctiles y paneles laterales como accesorios opcionales para mayor privacidad y protección contra insectos.'],
      ['Diseño e Instalación', '¿También hacen cocinas exteriores y gazebos?', 'Sí, además de pérgolas diseñamos cocinas exteriores (outdoor kitchens) y gazebos de lujo, adaptados al estilo y necesidades de tu propiedad.'],
      ['Diseño e Instalación', '¿Se puede controlar con una app o control remoto?', 'Las pérgolas louvered motorizadas suelen incluir control remoto, y muchos modelos ofrecen compatibilidad con apps móviles o automatización del hogar como opción.'],
      ['Diseño e Instalación', '¿Se ancla sobre pavers o necesito una losa de concreto?', 'Depende del diseño y tamaño de la estructura; algunas se pueden anclar sobre pavers reforzados, mientras que estructuras más grandes o certificadas para viento alto suelen requerir una losa de concreto o zapatas de profundidad específica, determinada por el ingeniero del proyecto.'],
      ['Diseño e Instalación', '¿Instalan pérgolas compradas por internet o de otra marca?', 'Evaluamos caso por caso. Podemos ofrecer instalación de algunas estructuras de terceros, pero recomendamos revisar juntos si el producto cumple con los códigos de viento e ingeniería de Florida antes de comprar.'],
      ['Proceso y Tiempos', '¿Cuánto tarda todo el proceso, desde la cotización hasta la instalación?', 'El proceso completo —desde la cotización inicial, pasando por el diseño y permisos, hasta la instalación— típicamente toma entre 4 y 10 semanas, dependiendo de la complejidad del proyecto y los tiempos de permiso de tu ciudad.'],
      ['Proceso y Tiempos', '¿Cómo es el proceso de diseño (planos 2D, renders 3D)?', 'Comenzamos con un plano esquemático 2D de tu espacio, seguido de renders 3D fotorrealistas de la propuesta, un mood board de materiales y una lista de materiales referencial — todo incluido en tu paquete de diseño.'],
      ['Proceso y Tiempos', '¿Cuántas rondas de revisión incluye cada paquete?', 'El paquete Essential incluye 1 ronda de revisión; Signature y Master Plan incluyen rondas adicionales — consulta el detalle completo en la página de Paquetes.'],
      ['Proceso y Tiempos', '¿Tengo que estar en casa durante la instalación?', 'No es estrictamente necesario estar presente todo el tiempo, pero recomendamos estar disponible al inicio y al final de la instalación para revisar el trabajo junto con el equipo.'],
      ['Garantía y Confianza', '¿Qué garantía tienen los materiales y la instalación?', 'Ofrecemos garantía sobre materiales (según especificaciones del fabricante) y sobre la calidad de la instalación. Los términos exactos se detallan en tu contrato de construcción.'],
      ['Garantía y Confianza', '¿Cómo se limpia y mantiene una pérgola de aluminio?', 'Basta con lavarla con agua y jabón suave un par de veces al año, revisar tornillería y mecanismos móviles (en modelos motorizados) periódicamente, sin necesidad de pintura ni sellado.'],
      ['Garantía y Confianza', '¿Qué pasa si no quedo satisfecho con el resultado?', 'Trabajamos con rondas de revisión incluidas en cada paquete de diseño para asegurar que el resultado cumpla tus expectativas antes de avanzar a construcción. Consulta nuestra política de reembolsos en los Términos y Condiciones.'],
      ['Garantía y Confianza', '¿Están licenciados y asegurados?', 'Sí, trabajamos con contratistas e ingenieros licenciados en Florida, y contamos con seguro de responsabilidad civil. Con gusto compartimos esta información al momento de tu propuesta.'],
      ['Garantía y Confianza', '¿Vale la pena la inversión? ¿Aumenta el valor de reventa de mi casa?', 'Los espacios exteriores bien diseñados —como pérgolas y cocinas exteriores— son consistentemente citados por agentes inmobiliarios como mejoras que aumentan el atractivo y el valor de reventa de una propiedad en Florida.'],
      ['Área de Servicio', '¿En qué ciudades trabajan?', 'Damos servicio en Miami-Dade y áreas circundantes del sur de Florida. Visita nuestra página de Áreas de Servicio para ver el listado completo de ciudades.'],
      ['Área de Servicio', '¿Cubren Broward y Palm Beach además de Miami-Dade?', 'Sí, atendemos proyectos en Miami-Dade, Broward y Palm Beach — contáctanos para confirmar cobertura en tu dirección exacta.'],
      ['Tienda Patio Shopping', '¿Ustedes instalan los productos (grills, accesorios) que venden en la tienda?', 'Sí, ofrecemos instalación para muchos de los productos disponibles en nuestra tienda Patio Shopping. Consulta la ficha de cada producto o contáctanos para confirmar disponibilidad de instalación.'],
      ['Tienda Patio Shopping', '¿Tienen garantía los productos de la tienda?', 'Sí, los productos de la tienda cuentan con la garantía del fabricante correspondiente. Nosotros no almacenamos tu información de pago — todos los pagos se procesan de forma segura a través de Stripe.'],
      ['Tienda Patio Shopping', '¿Hacen envíos o solo entrega/instalación local?', 'Ofrecemos tanto envío de productos como entrega e instalación local, dependiendo del producto y tu ubicación.'],
      ['Tienda Patio Shopping', '¿Cobran impuesto de venta (sales tax)?', 'Sí, aplicamos el impuesto de venta correspondiente según la ley de Florida en todas las compras realizadas a través de la tienda.'],
    ];

    // English translations — same order/pairing as seedFaqs above
    const categoryEn = {
      'Costos y Presupuesto': 'Costs & Budget',
      'Permisos y HOA': 'Permits & HOA',
      'Materiales y Tipos': 'Materials & Types',
      'Clima y Resistencia': 'Climate & Durability',
      'Diseño e Instalación': 'Design & Installation',
      'Proceso y Tiempos': 'Process & Timeline',
      'Garantía y Confianza': 'Warranty & Trust',
      'Área de Servicio': 'Service Area',
      'Tienda Patio Shopping': 'Patio Shopping Store',
    };
    const seedFaqsEn = [
      ['How much does it cost to install an aluminum pergola in Florida?', 'Cost varies by size, materials, and location, but most of our residential aluminum pergola projects start around a few thousand dollars and increase with customization, size, and extras like LED lighting or motorized louvered panels. Request a free quote for an exact number based on your property.'],
      ['Is the price I was quoted normal?', 'Price per square foot in Florida varies by structure type (fixed, louvered/motorized, insulated), materials, and site complexity. If you have questions about a quote, contact us and we\'ll gladly review the details with you, no obligation.'],
      ['What\'s the price difference between a wood pergola and an aluminum one?', 'Aluminum usually has a similar or slightly higher upfront cost than wood, but requires much less long-term maintenance — it doesn\'t rot, doesn\'t attract termites, and holds up better against Florida\'s coastal humidity and weather, lowering the total cost of ownership over time.'],
      ['Do you offer financing?', 'We don\'t currently offer in-house financing, but we can point you toward third-party options for outdoor renovation projects. Ask us about it when you request your quote.'],
      ['What\'s included in each design package (Essential/Signature/Master Plan)? Is it just design, or construction too?', 'Our design packages (Essential, Signature, and Master Plan) are conceptual: they include 2D floor plans, 3D renders, a mood board, and a reference material list. They do not include construction or permitting unless explicitly stated in a separate signed proposal. For construction, we connect you with our network of contractors and engineers.'],
      ['How much does long-term maintenance cost?', 'Aluminum structures require minimal maintenance — usually just a wash with soap and water a couple times a year. No painting, sealing, or termite treatment needed like with wood.'],
      ['Do I need a permit to build a pergola in Florida?', 'In most Florida counties and cities, a building permit is required for permanent pergolas, especially if anchored to a concrete slab or attached to the home. Requirements vary by jurisdiction — we help confirm what applies to your property.'],
      ['What\'s the difference between an "attached" pergola and a "freestanding" one?', 'A pergola is considered "attached" when at least 20% of its perimeter touches or connects to the main structure of the house; this generally triggers stricter permit and engineering requirements than a "freestanding" pergola, which is installed separate from the home.'],
      ['Is there a size limit for freestanding pergolas?', 'Yes, many Florida jurisdictions allow freestanding structures up to about 200 square feet without certain additional permit requirements on single-family homes, but this varies by city and county — we confirm this as part of your proposal.'],
      ['Can my HOA require design changes even if the county already approved it?', 'Yes. County/city approval and your HOA (homeowners association) approval are independent processes. Your HOA may have its own aesthetic or height rules, even if the design already complies with local building code.'],
      ['Do you handle the permit for me?', 'Yes, we can help coordinate the permitting process together with our network of licensed engineers and contractors, depending on your project\'s scope.'],
      ['How long does the permit process and construction take?', 'Permit timelines vary from 2 to 8 weeks depending on the city and project complexity; construction itself typically takes 1 to 3 weeks once the permit is approved. We provide a specific timeline in your proposal.'],
      ['Do I need plans signed and sealed by an engineer?', 'Most permits for pergolas and permanent outdoor structures in Florida require plans sealed by a licensed engineer, especially in high-wind zones. Our network of engineers can provide these plans as part of the process.'],
      ['Will a pre-built gazebo or pergola pass city inspection?', 'Not always. Many prefabricated or online-purchased structures don\'t automatically meet Florida\'s wind and engineering codes. Before buying and installing a structure from our "Patio Shopping" store, we recommend confirming your city\'s permit requirements.'],
      ['What\'s the difference between aluminum, wood, and vinyl?', 'Aluminum is lightweight, corrosion-resistant, requires little maintenance, and holds up best in Florida\'s humid, salty climate. Wood offers a warm look but requires regular sealing, painting, and termite/moisture treatment. Vinyl is affordable but can discolor and become brittle under intense sun.'],
      ['What is a louvered or motorized (bioclimatic) pergola?', 'It\'s a pergola with adjustable panels or louvers that open and close (manually or via motor/remote) to control sunlight, ventilation, and rain protection, adapting to weather in real time.'],
      ['What is an insulated pergola, and how is it different from an open one?', 'An insulated pergola has a solid roof with an insulating core that fully blocks sun and rain, functioning almost like an enclosed extension of the house. An open or louvered pergola allows more light and air through.'],
      ['Do you offer a solar pergola option?', 'Yes, we offer solar pergolas that integrate photovoltaic panels into the roof structure, generating energy while providing shade — an increasingly popular option in Florida.'],
      ['Does aluminum rust in salty coastal air?', 'Architectural-grade aluminum with a powder-coat finish is highly corrosion-resistant, even in coastal areas with salt air, unlike untreated steel or iron.'],
      ['Can I choose a wood-look finish?', 'Yes, we offer aluminum finishes with texture and color that mimic the look of natural wood, combining wood\'s warm aesthetic with aluminum\'s durability.'],
      ['What\'s the difference between a pergola and a gazebo?', 'A pergola generally has an open or adjustable-louver roof and is usually attached to the home or installed as a standalone structure; a gazebo is typically a freestanding structure with a solid, enclosed roof, often octagonal or circular in shape.'],
      ['Do aluminum pergolas withstand hurricanes?', 'Yes, our aluminum structures are designed and installed in compliance with Florida building codes for high-wind zones, with certified engineering based on your property\'s location and exposure.'],
      ['What wind speed (mph) rating are they certified for?', 'The exact certification depends on your project\'s specific design, location, and engineering plans; many of our structures are certified for wind speeds of 150+ mph under Florida code. We confirm the exact rating in your engineering proposal.'],
      ['Does it leak when it rains?', 'Insulated pergolas and quality motorized louvered systems are designed with drainage systems that prevent leaks when closed. Open pergolas, by design, allow rain to pass between the slats.'],
      ['Do I need to do anything before a storm?', 'Motorized louvered structures should be closed or secured per manufacturer recommendations before a hurricane. We provide specific care instructions based on the model installed.'],
      ['Does it work for a small or irregularly shaped patio?', 'Yes, we design every project to fit your space, including small, irregular, or access-restricted patios.'],
      ['Does it include integrated LED lighting?', 'Integrated LED lighting is available as an option on most of our pergola models and can be added to your proposal.'],
      ['Can I add mosquito screens or retractable curtains?', 'Yes, we offer mosquito screens, retractable curtains, and side panels as optional accessories for added privacy and insect protection.'],
      ['Do you also build outdoor kitchens and gazebos?', 'Yes, in addition to pergolas we design outdoor kitchens and luxury gazebos, tailored to your property\'s style and needs.'],
      ['Can it be controlled with an app or remote control?', 'Motorized louvered pergolas usually include a remote control, and many models offer optional mobile app or home automation compatibility.'],
      ['Does it anchor onto pavers, or do I need a concrete slab?', 'It depends on the structure\'s design and size; some can anchor onto reinforced pavers, while larger or high-wind-certified structures usually require a concrete slab or footings of a specific depth, determined by the project engineer.'],
      ['Do you install pergolas bought online or from another brand?', 'We evaluate case by case. We can offer installation for some third-party structures, but we recommend reviewing together whether the product meets Florida\'s wind and engineering codes before you buy.'],
      ['How long does the whole process take, from quote to installation?', 'The full process — from the initial quote, through design and permitting, to installation — typically takes 4 to 10 weeks, depending on project complexity and your city\'s permit timelines.'],
      ['What\'s the design process like (2D plans, 3D renders)?', 'We start with a 2D schematic plan of your space, followed by photorealistic 3D renders of the proposal, a materials mood board, and a reference material list — all included in your design package.'],
      ['How many revision rounds does each package include?', 'The Essential package includes 1 revision round; Signature and Master Plan include additional rounds — see full details on the Packages page.'],
      ['Do I need to be home during installation?', 'It\'s not strictly necessary to be present the whole time, but we recommend being available at the start and end of installation to review the work with the team.'],
      ['What warranty do materials and installation carry?', 'We offer warranty coverage on materials (per manufacturer specs) and on installation quality. Exact terms are detailed in your construction contract.'],
      ['How do you clean and maintain an aluminum pergola?', 'Just wash it with mild soap and water a couple times a year, and periodically check hardware and moving mechanisms (on motorized models) — no painting or sealing required.'],
      ['What happens if I\'m not satisfied with the result?', 'We include revision rounds in every design package to make sure the result meets your expectations before moving into construction. See our refund policy in the Terms and Conditions.'],
      ['Are you licensed and insured?', 'Yes, we work with Florida-licensed contractors and engineers, and carry liability insurance. We\'re happy to share this information when we send your proposal.'],
      ['Is it worth the investment? Does it increase my home\'s resale value?', 'Well-designed outdoor spaces — like pergolas and outdoor kitchens — are consistently cited by real estate agents as upgrades that boost a Florida property\'s appeal and resale value.'],
      ['What cities do you serve?', 'We serve Miami-Dade and the surrounding South Florida area. Visit our Service Areas page for the full list of cities.'],
      ['Do you cover Broward and Palm Beach in addition to Miami-Dade?', 'Yes, we take on projects in Miami-Dade, Broward, and Palm Beach — contact us to confirm coverage at your exact address.'],
      ['Do you install products (grills, accessories) you sell in the store?', 'Yes, we offer installation for many of the products available in our Patio Shopping store. Check each product page or contact us to confirm installation availability.'],
      ['Do store products come with a warranty?', 'Yes, store products carry the applicable manufacturer warranty. We never store your payment information — all payments are processed securely through Stripe.'],
      ['Do you ship, or only offer local delivery/installation?', 'We offer both product shipping and local delivery/installation, depending on the product and your location.'],
      ['Do you charge sales tax?', 'Yes, we apply the applicable sales tax under Florida law on all purchases made through the store.'],
    ];

    let order = 0;
    if (needsEs) {
      for (const [category, question, answer] of seedFaqs) {
        await query(
          `INSERT INTO faqs (question, answer, category, sort_order, status, language) VALUES ($1, $2, $3, $4, 'published', 'es')`,
          [question, answer, category, order]
        );
        order += 1;
      }
      console.log(`[DB] Seeded ${seedFaqs.length} default FAQs in Spanish.`);
    }
    if (needsEn) {
      order = 0;
      for (let i = 0; i < seedFaqs.length; i++) {
        const [category] = seedFaqs[i];
        const [question, answer] = seedFaqsEn[i];
        await query(
          `INSERT INTO faqs (question, answer, category, sort_order, status, language) VALUES ($1, $2, $3, $4, 'published', 'en')`,
          [question, answer, categoryEn[category] || category, order]
        );
        order += 1;
      }
      console.log(`[DB] Seeded ${seedFaqs.length} default FAQs in English.`);
    }
  }

  // ── products ──────────────────────────────────────────────
  // Product catalog lives in Postgres (not a static JSON file) so that
  // admin edits (status toggles, price/stock changes, new products) persist
  // across deploys and are reflected for every visitor immediately. A file
  // under public/ would only ever be visible in the dev workspace — in
  // production the server serves the built `dist/` snapshot from the last
  // deploy, so admin writes to the source file would silently never appear
  // for customers, and would be wiped again on the next deploy anyway.
  await query(`
    CREATE TABLE IF NOT EXISTS products (
      id              VARCHAR(100) PRIMARY KEY,
      name_en         VARCHAR(255) NOT NULL,
      name_es         VARCHAR(255),
      category        VARCHAR(100),
      subcategory     VARCHAR(100),
      price           DECIMAL(12,2) NOT NULL DEFAULT 0,
      stripe_id       VARCHAR(255),
      status          VARCHAR(20)  DEFAULT 'active',
      badge_color     VARCHAR(20),
      cart_action     VARCHAR(30)  DEFAULT 'add_to_cart',
      tags            TEXT[]       DEFAULT '{}',
      compatible_with TEXT[]       DEFAULT '{}',
      description_en  TEXT,
      description_es  TEXT,
      images          JSONB        DEFAULT '[]',
      variant         JSONB,
      sort_order      INTEGER      DEFAULT 0,
      created_at      TIMESTAMPTZ  DEFAULT NOW(),
      updated_at      TIMESTAMPTZ  DEFAULT NOW()
    );
  `);
  await query(`CREATE INDEX IF NOT EXISTS idx_products_status ON products(status);`);

  // One-time seed from the legacy public/api/catalog.json, guarded on the
  // table being empty so it never re-runs (and never clobbers admin edits)
  // once products have been migrated into the database.
  const productCount = await query(`SELECT COUNT(*)::int AS n FROM products`);
  if (productCount.rows[0].n === 0) {
    try {
      const { readFileSync } = await import('fs');
      const { fileURLToPath } = await import('url');
      const { dirname, join } = await import('path');
      const __dirname = dirname(fileURLToPath(import.meta.url));
      const catalogPath = join(__dirname, '..', 'public', 'api', 'catalog.json');
      const catalog = JSON.parse(readFileSync(catalogPath, 'utf-8'));
      const products = Array.isArray(catalog.products) ? catalog.products : [];
      for (let i = 0; i < products.length; i++) {
        const p = products[i];
        await query(
          `INSERT INTO products (
            id, name_en, name_es, category, subcategory, price, stripe_id, status,
            badge_color, cart_action, tags, compatible_with, description_en, description_es,
            images, variant, sort_order
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
          ON CONFLICT (id) DO NOTHING`,
          [
            p.id, p.name_en, p.name_es || p.name_en, p.category || null, p.subcategory || null,
            Number(p.price) || 0, p.stripe_id || null, p.status || 'active',
            p.badge_color || null, p.cart_action || 'add_to_cart',
            p.tags || [], p.compatible_with || [], p.description_en || '', p.description_es || p.description_en || '',
            JSON.stringify(p.images || []), p.variant ? JSON.stringify(p.variant) : null, i,
          ]
        );
      }
      console.log(`[DB] Seeded ${products.length} products from catalog.json.`);
    } catch (err) {
      console.error('[DB] Product seed skipped (catalog.json not found or unreadable):', err.message);
    }
  }

  // ── catalog_materials ────────────────────────────────────
  // Homepage "Catalog" mosaic materials. Admin-managed via /api/catalog/admin.
  await query(`
    CREATE TABLE IF NOT EXISTS catalog_materials (
      id           SERIAL PRIMARY KEY,
      slug         VARCHAR(100) UNIQUE,
      name         VARCHAR(200) NOT NULL,
      name_es      VARCHAR(200),
      image        VARCHAR(500) NOT NULL,
      sort_order   INTEGER      DEFAULT 0,
      status       VARCHAR(20)  DEFAULT 'active',
      created_at   TIMESTAMPTZ  DEFAULT NOW(),
      updated_at   TIMESTAMPTZ  DEFAULT NOW()
    );
  `);
  await query(`CREATE INDEX IF NOT EXISTS idx_catalog_materials_status ON catalog_materials(status, sort_order);`);

  // One-time seed from the original hardcoded placeholder list, guarded on
  // the table being empty so it never re-runs and never clobbers admin edits
  // once materials have been migrated into the database.
  const materialCount = await query(`SELECT COUNT(*)::int AS n FROM catalog_materials`);
  if (materialCount.rows[0].n === 0) {
    try {
      const { fileURLToPath } = await import('url');
      const { dirname, join } = await import('path');
      const __dirname = dirname(fileURLToPath(import.meta.url));
      const dataUrl = 'file://' + join(__dirname, '..', 'src', 'data', 'catalogMaterials.js');
      const { CATALOG_MATERIALS } = await import(dataUrl);
      for (let i = 0; i < CATALOG_MATERIALS.length; i++) {
        const m = CATALOG_MATERIALS[i];
        await query(
          `INSERT INTO catalog_materials (slug, name, name_es, image, sort_order, status)
           VALUES ($1,$2,$3,$4,$5,'active')
           ON CONFLICT (slug) DO NOTHING`,
          [m.id, m.name, m.name_es || m.name, m.image, i]
        );
      }
      console.log(`[DB] Seeded ${CATALOG_MATERIALS.length} catalog materials.`);
    } catch (err) {
      console.error('[DB] Catalog materials seed skipped:', err.message);
    }
  }

  // ── pergola_catalog_pages ────────────────────────────────
  // Editorial pergola collection, intentionally separate from the material
  // mosaic and the ecommerce products. Images live in Object Storage.
  await query(`
    CREATE TABLE IF NOT EXISTS pergola_catalog_pages (
      id              SERIAL PRIMARY KEY,
      slug            VARCHAR(120) UNIQUE NOT NULL,
      title           VARCHAR(200) NOT NULL,
      title_es        VARCHAR(200),
      description     TEXT,
      description_es  TEXT,
      image           VARCHAR(500) NOT NULL,
      sort_order      INTEGER DEFAULT 0,
      status          VARCHAR(20) DEFAULT 'active',
      created_at      TIMESTAMPTZ DEFAULT NOW(),
      updated_at      TIMESTAMPTZ DEFAULT NOW()
    );
  `);
  await query(`CREATE INDEX IF NOT EXISTS idx_pergola_catalog_pages_status
    ON pergola_catalog_pages(status, sort_order);`);
  // The commercial tier is an editorial choice made in the admin panel.
  // Existing and newly created pages start as Basic until an admin upgrades
  // them according to their customization and technology.
  await query(`ALTER TABLE pergola_catalog_pages
    ADD COLUMN IF NOT EXISTS tier VARCHAR(20) NOT NULL DEFAULT 'basic';`);
  await query(`UPDATE pergola_catalog_pages
    SET tier = 'basic'
    WHERE tier IS NULL OR tier NOT IN ('basic', 'medium', 'luxury');`);

  // Each editorial page can have an ordered gallery. The page-level `image`
  // remains the cover for existing consumers, while this table owns the
  // gallery membership only (never the underlying Object Storage file).
  await query(`
    CREATE TABLE IF NOT EXISTS pergola_catalog_images (
      id              SERIAL PRIMARY KEY,
      pergola_page_id INTEGER NOT NULL REFERENCES pergola_catalog_pages(id) ON DELETE CASCADE,
      image           VARCHAR(500) NOT NULL,
      sort_order      INTEGER NOT NULL DEFAULT 0,
      is_cover        BOOLEAN NOT NULL DEFAULT false,
      created_at      TIMESTAMPTZ DEFAULT NOW()
    );
  `);
  await query(`CREATE INDEX IF NOT EXISTS idx_pergola_catalog_images_page
    ON pergola_catalog_images(pergola_page_id, sort_order, id);`);
  await query(`CREATE UNIQUE INDEX IF NOT EXISTS idx_pergola_catalog_images_one_cover
    ON pergola_catalog_images(pergola_page_id) WHERE is_cover;`);

  // ── portfolio_projects ───────────────────────────────────
  // Homepage "Portfolio" section — named recent builds/projects, shown
  // above the Catalog mosaic. Admin-managed via /api/portfolio/admin.
  await query(`
    CREATE TABLE IF NOT EXISTS portfolio_projects (
      id           SERIAL PRIMARY KEY,
      slug         VARCHAR(100) UNIQUE,
      name         VARCHAR(200) NOT NULL,
      name_es      VARCHAR(200),
      image        VARCHAR(500) NOT NULL,
      sort_order   INTEGER      DEFAULT 0,
      status       VARCHAR(20)  DEFAULT 'active',
      created_at   TIMESTAMPTZ  DEFAULT NOW(),
      updated_at   TIMESTAMPTZ  DEFAULT NOW()
    );
  `);
  await query(`CREATE INDEX IF NOT EXISTS idx_portfolio_projects_status ON portfolio_projects(status, sort_order);`);
  // Splits Portfolio projects between the homepage "Recent Work" grid
  // (checked) and the "Our Projects" materials mosaic (unchecked).
  // Defaults to true so existing projects keep showing in Recent Work
  // exactly as before, until an admin explicitly moves them.
  await query(`ALTER TABLE portfolio_projects ADD COLUMN IF NOT EXISTS show_in_recent BOOLEAN NOT NULL DEFAULT true;`);

  // "Our Projects" mosaic used to be implied (show_in_recent = false),
  // which meant a project could only ever appear in one of the two
  // sections. show_in_projects makes mosaic membership an independent
  // flag so a project can show in Recent Work, Our Projects, both, or
  // neither. Backfilled once (guarded on the column not existing yet)
  // to preserve exactly which projects were showing in the mosaic
  // before this change; never re-runs after that, so it won't clobber
  // admin edits.
  const showInProjectsColExists = (await query(
    `SELECT 1 FROM information_schema.columns WHERE table_name = 'portfolio_projects' AND column_name = 'show_in_projects'`
  )).rows.length > 0;
  await query(`ALTER TABLE portfolio_projects ADD COLUMN IF NOT EXISTS show_in_projects BOOLEAN NOT NULL DEFAULT false;`);
  if (!showInProjectsColExists) {
    await query(`UPDATE portfolio_projects SET show_in_projects = (show_in_recent = false)`);
    console.log('[DB] Backfilled show_in_projects from existing show_in_recent flags.');
  }

  // One-time seed from the original hardcoded portfolio list, guarded on
  // the table being empty so it never re-runs and never clobbers admin
  // edits once projects have been migrated into the database.
  const projectCount = await query(`SELECT COUNT(*)::int AS n FROM portfolio_projects`);
  if (projectCount.rows[0].n === 0) {
    try {
      const { fileURLToPath } = await import('url');
      const { dirname, join } = await import('path');
      const __dirname = dirname(fileURLToPath(import.meta.url));
      const dataUrl = 'file://' + join(__dirname, '..', 'src', 'data', 'portfolioProjects.js');
      const { PORTFOLIO_PROJECTS } = await import(dataUrl);
      for (let i = 0; i < PORTFOLIO_PROJECTS.length; i++) {
        const p = PORTFOLIO_PROJECTS[i];
        await query(
          `INSERT INTO portfolio_projects (slug, name, name_es, image, sort_order, status)
           VALUES ($1,$2,$3,$4,$5,'active')
           ON CONFLICT (slug) DO NOTHING`,
          [p.id, p.name, p.name_es || p.name, p.image, i]
        );
      }
      console.log(`[DB] Seeded ${PORTFOLIO_PROJECTS.length} portfolio projects.`);
    } catch (err) {
      console.error('[DB] Portfolio projects seed skipped:', err.message);
    }
  }

  // First-time migration from the content that is already live: the new
  // editorial collection starts from published portfolio images/titles, but
  // is independent once created so edits never alter the original portfolio.
  const pergolaCount = await query(`SELECT COUNT(*)::int AS n FROM pergola_catalog_pages`);
  if (pergolaCount.rows[0].n === 0) {
    const published = await query(`
      SELECT slug, name, name_es, image, sort_order FROM portfolio_projects
      WHERE status = 'active' ORDER BY sort_order ASC, id ASC
    `);
    for (const p of published.rows) {
      await query(`
        INSERT INTO pergola_catalog_pages
          (slug, title, title_es, description, description_es, image, sort_order, status, tier)
        VALUES ($1,$2,$3,$4,$5,$6,$7,'active','basic')
        ON CONFLICT (slug) DO NOTHING
      `, [
        `collection-${p.slug}`, p.name, p.name_es || p.name,
        'A considered outdoor living space designed around your home, light, and everyday rituals.',
        'Un espacio exterior pensado alrededor de tu hogar, la luz y tus momentos cotidianos.',
        p.image, p.sort_order,
      ]);
    }
    if (published.rows.length) console.log(`[DB] Seeded ${published.rows.length} pergola pages from published portfolio.`);
  }

  // Backfill every existing page independently. A blanket "gallery table is
  // empty" guard would skip pages added after an earlier deploy, so only add
  // the legacy cover where that specific page has no gallery rows yet.
  const galleryBackfill = await query(`
    INSERT INTO pergola_catalog_images (pergola_page_id, image, sort_order, is_cover)
    SELECT p.id, p.image, 0, true
    FROM pergola_catalog_pages p
    WHERE NOT EXISTS (
      SELECT 1 FROM pergola_catalog_images i WHERE i.pergola_page_id = p.id
    );
  `);
  if (galleryBackfill.rowCount) {
    console.log(`[DB] Added existing covers to ${galleryBackfill.rowCount} pergola galleries.`);
  }

  // ── media_library ──────────────────────────────────────────
  // A shared, reference-only index of admin images. The file bytes remain
  // in Object Storage; this table makes a photo discoverable and reusable
  // across Blog, Materials, and Pergola galleries without ever tying an
  // image's lifetime to one page.
  await query(`
    CREATE TABLE IF NOT EXISTS media_library (
      id            SERIAL PRIMARY KEY,
      path          TEXT NOT NULL UNIQUE,
      original_name VARCHAR(255),
      mime_type     VARCHAR(100),
      file_size     INTEGER,
      source        VARCHAR(50) NOT NULL DEFAULT 'library',
      created_at    TIMESTAMPTZ DEFAULT NOW()
    );
  `);
  await query(`CREATE INDEX IF NOT EXISTS idx_media_library_created_at ON media_library(created_at DESC);`);
  await query(`CREATE INDEX IF NOT EXISTS idx_media_library_source ON media_library(source);`);

  // Existing image references were created before the central library
  // existed. Index them independently so a non-empty source never prevents
  // later content areas from being added to the shared picker.
  await query(`
    INSERT INTO media_library (path, source)
    SELECT image, 'material'
    FROM catalog_materials
    WHERE image IS NOT NULL AND BTRIM(image) <> ''
    ON CONFLICT (path) DO NOTHING;
  `);
  await query(`
    INSERT INTO media_library (path, source)
    SELECT cover_image, 'blog'
    FROM blog_posts
    WHERE cover_image IS NOT NULL AND BTRIM(cover_image) <> ''
    ON CONFLICT (path) DO NOTHING;
  `);
  await query(`
    INSERT INTO media_library (path, source)
    SELECT image, 'pergola'
    FROM pergola_catalog_images
    WHERE image IS NOT NULL AND BTRIM(image) <> ''
    ON CONFLICT (path) DO NOTHING;
  `);

  await migrateFurniture();
  await applyApplianceProductUpdates();
  console.log('[DB] Migrations complete ✓');
}
