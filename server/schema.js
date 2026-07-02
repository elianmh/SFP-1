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

  // ── faqs ──────────────────────────────────────────────────
  await query(`
    CREATE TABLE IF NOT EXISTS faqs (
      id         SERIAL PRIMARY KEY,
      question   TEXT         NOT NULL,
      answer     TEXT         NOT NULL,
      category   VARCHAR(100) DEFAULT 'General',
      sort_order INTEGER      DEFAULT 0,
      status     VARCHAR(20)  DEFAULT 'published',
      created_at TIMESTAMPTZ  DEFAULT NOW(),
      updated_at TIMESTAMPTZ  DEFAULT NOW()
    );
  `);
  await query(`CREATE INDEX IF NOT EXISTS idx_faqs_status ON faqs(status, category, sort_order);`);

  // Seed default FAQs on first run only (table empty)
  const faqCount = await query(`SELECT COUNT(*)::int AS n FROM faqs`);
  if (faqCount.rows[0].n === 0) {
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
    let order = 0;
    for (const [category, question, answer] of seedFaqs) {
      await query(
        `INSERT INTO faqs (question, answer, category, sort_order, status) VALUES ($1, $2, $3, $4, 'published')`,
        [question, answer, category, order]
      );
      order += 1;
    }
    console.log(`[DB] Seeded ${seedFaqs.length} default FAQs.`);
  }

  console.log('[DB] Migrations complete ✓');
}
