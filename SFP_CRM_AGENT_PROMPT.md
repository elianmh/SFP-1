# 🏗️ AGENTE: Build SFP Admin — South Florida Patio Intelligence Platform

## Contexto del Cliente

**Empresa:** South Florida Patio  
**Sitio web:** thesouthfloridapatio.com  
**Industria:** Diseño y construcción de espacios exteriores — pérgolas bioclimáticas, cocinas outdoor, estructuras de aluminio marino — sur de Florida, EE. UU.  
**Mercado objetivo:** Propietarios de viviendas en Miami-Dade, Broward y Palm Beach County. Presupuestos típicos: $20,000–$160,000+.  
**Idiomas:** Inglés y Español (mercado bilingüe).  
**Modelo de negocio:** Venta de paquetes de diseño ($350–$800) + productos KoKoMo Grills (outdoor kitchen) vía tienda e-commerce.

---

## Misión del Sistema

Construir un **panel de administración SaaS independiente** (no embebido en el sitio) que funcione como el cerebro operativo de South Florida Patio. Este sistema debe:

1. **Gestionar la base de datos de contactos** — desde lead frío hasta cliente VIP — con clasificación automática e inteligente.
2. **Unificar todas las fuentes de datos** — formulario web, tienda, Facebook Ads, Google Ads, Notion, GoHighLevel — en un solo lugar.
3. **Administrar el contenido SEO y de redes sociales** del sitio web.
4. **Mostrar analytics de marketing** en tiempo real: ROAS, CAC, pipeline revenue, etc.
5. Funcionar como una herramienta **tipo SaaS interna** — limpia, profesional, accesible desde cualquier dispositivo.

---

## Stack Tecnológico Recomendado

| Capa | Tecnología |
|---|---|
| Frontend | Next.js 14 (App Router) + Tailwind CSS + shadcn/ui |
| Backend | Next.js API Routes o Express separado |
| Base de datos | PostgreSQL (Replit DB o Supabase) |
| Auth | NextAuth.js con credentials (email + contraseña para el equipo) |
| ORM | Drizzle ORM o Prisma |
| Gráficas | Recharts o Chart.js |
| Background jobs | Vercel Cron / node-cron |
| Deployment | Vercel o Replit |

---

## Módulos del Sistema

---

### MÓDULO 1 — CRM / Gestión de Contactos

#### Pipeline de Ciclo de Vida

```
lead → prospect → proposal_sent → client → vip_client → inactive
```

**Definiciones automáticas:**
- `lead` — contacto que llenó el formulario, score 0–39
- `prospect` — score ≥ 40 (teléfono + presupuesto alto + paquete de interés)
- `proposal_sent` — orden iniciada (Zelle pendiente o Stripe)
- `client` — al menos 1 orden confirmada
- `vip_client` — ≥ 3 órdenes confirmadas O LTV ≥ $5,000
- `inactive` — sin actividad en 90+ días

#### Lead Score (0–100, auto-calculado)

| Señal | Puntos |
|---|---|
| Formulario enviado | +10 (max 30) |
| Paquete de interés declarado | +15 |
| Teléfono proporcionado | +10 |
| Presupuesto $80k+ | +20 |
| Presupuesto $40k–$80k | +10 |
| Orden creada | +20 (max 40) |
| Orden confirmada / pagada | +25 (max 50) |

#### Vista de Contacto Individual

Debe mostrar:
- Nombre, email, teléfono, zip code, idioma, fuente
- Pipeline stage + lead score (visual tipo badge de color)
- Línea de tiempo de actividad (inquiry → order → note → call)
- Historial de inquiries con status actual
- Historial de órdenes con total y status
- Notas internas (editables por el equipo)
- LTV total calculado
- Botones rápidos: Cambiar stage | Añadir nota | Enviar a GHL | Ver en Notion

#### Vista de Pipeline (Kanban o tabla)

- Columnas por stage: Lead / Prospect / Proposal / Client / VIP
- Cards con nombre, score, LTV, última actividad
- Drag-and-drop para mover entre stages (actualiza la DB)
- Filtros: idioma, presupuesto, paquete, source, fecha

#### Vista de Tabla de Contactos

- Búsqueda global
- Filtros: stage, score range, LTV, fuente, idioma, inactivos
- Exportar CSV
- Columnas: Name, Email, Stage, Score, LTV, Inquiries, Orders, Last Activity

---

### MÓDULO 2 — Inquiries (Consultas de Diseño)

Fuente: `POST /api/inquiries` del sitio web

#### Tabla de Inquiries

Columnas: ID, Nombre, Email, Paquete, Presupuesto, Tamaño patio, ZIP, Timeline, Status, Fecha

Status pipeline:
```
new → contacted → qualified → proposal_sent → closed_won → closed_lost
```

#### Vista Individual de Inquiry

- Todos los campos del formulario
- Botón "Mover a siguiente status"
- Log de cambios de status con timestamp
- Notas del equipo
- Botón "Crear propuesta" (genera template de email con los datos)
- Sincronización automática con Notion (muestra link si tiene `notion_page_id`)

#### Métricas de Inquiries

- Total por mes (gráfica de barras)
- Distribución por paquete de interés (pie chart)
- Distribución por presupuesto
- Tasa de conversión por stage (funnel)
- Tiempo promedio para convertir lead → client

---

### MÓDULO 3 — Órdenes (E-commerce KoKoMo)

Fuente: `POST /api/orders` del sitio web

#### Tabla de Órdenes

Columnas: ID, Cliente, Items, Total, Método de pago, Status, Fecha

Status pipeline:
```
pending → pending_payment → confirmed → processing → shipped → delivered → cancelled
```

#### Métricas de Órdenes

- Revenue por mes (gráfica)
- Revenue por método de pago (Stripe vs Zelle)
- Productos más vendidos (por sku y por revenue)
- Órdenes pendientes de pago Zelle (alerta si > 48h sin confirmar)
- Average order value

---

### MÓDULO 4 — Analytics de Marketing

Este módulo conecta con fuentes externas para dar una vista unificada del ROI.

#### 4.1 — Google Ads

Conectar via **Google Ads API** o **Google Analytics 4 (GA4) Data API**.

Métricas a mostrar:
- Impresiones, clics, CPC, conversiones, costo por conversión
- Campañas activas con performance individual
- Keywords que más convierten
- Comparativa semana/mes anterior

Variables de entorno necesarias:
```
GOOGLE_ADS_DEVELOPER_TOKEN
GOOGLE_ADS_CLIENT_ID
GOOGLE_ADS_CLIENT_SECRET
GOOGLE_ADS_REFRESH_TOKEN
GOOGLE_ADS_CUSTOMER_ID
GA4_PROPERTY_ID
GA4_SERVICE_ACCOUNT_KEY (JSON)
```

#### 4.2 — Facebook / Instagram Ads (Meta)

Conectar via **Meta Marketing API**.

Métricas a mostrar:
- Reach, impressions, CTR, CPM, CPC
- Spend vs revenue atribuido
- Campañas activas con desglose por ad set
- Top performing creatives (imagen + metrics)
- Audience breakdown (edad, género, ubicación)

Variables de entorno necesarias:
```
META_APP_ID
META_APP_SECRET
META_ACCESS_TOKEN        (long-lived user or system token)
META_AD_ACCOUNT_ID       (act_XXXXXXXXX)
```

#### 4.3 — Dashboard Unificado

Vista principal con KPIs del mes:
- Total leads generados (todas las fuentes)
- Total conversiones (inquiries confirmadas + órdenes)
- CAC (Customer Acquisition Cost) = Total ad spend / Nuevos clientes
- ROAS (Return on Ad Spend) = Revenue atribuido / Ad spend
- LTV promedio de clientes activos
- Pipeline Revenue (suma de LTV de prospects × tasa de conversión estimada)

Gráfica de embudo (funnel):
```
Impresiones (Ads) → Visitas al sitio → Leads → Prospects → Clients
```

---

### MÓDULO 5 — SEO & Contenido del Sitio

#### 5.1 — SEO Intelligence

Conectar via **Google Search Console API**.

Mostrar:
- Keywords que generan impresiones y clics reales
- Páginas con mejor rendimiento orgánico
- CTR promedio por página
- Posición promedio por keyword
- Alertas si una keyword clave cae más de 3 posiciones en 7 días

Variables de entorno:
```
GSC_SERVICE_ACCOUNT_KEY (JSON)
GSC_SITE_URL            (sc-domain:thesouthfloridapatio.com)
```

#### 5.2 — Gestor de Contenido SEO

Lista de páginas del sitio con:
- Título SEO actual (editable)
- Meta description actual (editable)
- Keywords objetivo (editables)
- Score SEO on-page (básico: longitud de título, meta, H1 presente)
- Último updated

Al guardar cambios → genera un webhook o pull request con los nuevos valores para que el equipo los aplique.

Páginas del sitio a gestionar:
- `/` — Home (South Florida Patio)
- `/store.html` — Patio Shopping (KoKoMo)
- `/packages.html` — Paquetes de Diseño
- (Agregar más según crezca el sitio)

#### 5.3 — Calendario de Contenido

Vista de calendario mensual con:
- Posts programados (Instagram, Facebook, Google Business)
- Status: borrador → aprobado → publicado
- Campos: Título, Copy EN, Copy ES, Imagen, Plataforma, Fecha, Status
- Al marcar "Publicado" → registra la fecha real

Integración opcional con **Meta Graph API** para publicar directamente en Facebook/Instagram.

---

### MÓDULO 6 — Integraciones Externas

#### 6.1 — Notion (bi-direccional)

- Ver todos los registros sincronizados desde el sitio
- Botón "Re-sincronizar" contacto/inquiry/orden → Notion
- Si el usuario edita status en Notion → webhook actualiza la DB (opcional)

Variables:
```
NOTION_INQUIRIES_DB   (database ID)
NOTION_ORDERS_DB      (database ID)
```
*Auth via Replit Connectors SDK (ya conectado en el sitio original)*

#### 6.2 — GoHighLevel

- Vista de contactos sincronizados a GHL
- Botón manual "Enviar a GHL" si la sincronización automática falló
- Log de sincronizaciones exitosas / fallidas

Variables:
```
GHL_WEBHOOK_URL    O
GHL_API_KEY
GHL_LOCATION_ID
```

#### 6.3 — API del Sitio (South Florida Patio)

Este admin conecta con el backend del sitio original:

```
BASE_URL=https://[sfpatio-repl-url].replit.app

GET  /api/health              → verificar que el sitio está up
GET  /api/admin/inquiries     → listar inquiries
GET  /api/admin/orders        → listar órdenes
PATCH /api/inquiries/:id/status
PATCH /api/orders/:id/status
```

Autenticación: Bearer token (definir `SITE_API_SECRET` como env var en ambos lados y verificar con middleware).

---

### MÓDULO 7 — Sistema de Notificaciones Internas

Alertas automáticas al equipo (vía email o dashboard):

| Trigger | Alerta |
|---|---|
| Nuevo inquiry recibido | "Nuevo lead: {nombre}, paquete: {package}, presupuesto: {budget}" |
| Orden Zelle sin confirmar > 48h | "⚠️ Orden #{id} de {cliente} pendiente de pago Zelle" |
| Contacto alcanza score 70+ | "🔥 {nombre} es un hot prospect — score {score}" |
| Lead inactivo > 45 días | "⏰ {nombre} lleva 45 días sin actividad" |
| Cliente completa 3ra orden | "⭐ {nombre} se convirtió en VIP" |

---

## Esquema de Base de Datos

### `contacts`
```sql
id, email, name, phone, zip_code, language, source,
pipeline_stage, lead_score, total_inquiries, total_orders, ltv,
last_activity_at, tags[], notes,
notion_page_id, ghl_contact_id,
created_at, updated_at
```

### `inquiries`
```sql
id, contact_id, name, email, phone, zip_code,
backyard_size, budget_range, package_interest, timeline, message,
language, status, source,
notion_page_id, ghl_contact_id,
created_at, updated_at
```

### `orders`
```sql
id, contact_id, customer_name, customer_email, customer_phone,
items (JSONB), subtotal, total, payment_method, status,
stripe_session_id, tc_accepted, tc_version, tc_accepted_at,
language, notes, notion_page_id, ghl_contact_id,
created_at, updated_at
```

### `contact_events`
```sql
id, contact_id, event_type, event_data (JSONB), created_at
-- event_type: inquiry_submitted | order_placed | order_confirmed |
--             stage_changed | note_added | email_sent | ad_click
```

### `content_calendar`
```sql
id, title, copy_en, copy_es, platforms[], image_url, scheduled_at,
published_at, status, created_by, created_at, updated_at
```

### `seo_pages`
```sql
id, url_path, title_en, title_es, meta_desc_en, meta_desc_es,
keywords[], h1_en, h1_es, last_updated, notes
```

### `ad_snapshots`
```sql
id, platform, campaign_name, date, impressions, clicks, spend,
conversions, revenue_attributed, data_json (JSONB), created_at
```

---

## Seguridad y Auth

- Login solo para el equipo de South Florida Patio (no es una plataforma pública).
- NextAuth.js con credentials (email + contraseña hasheada con bcrypt).
- Roles: `admin` (acceso total) | `viewer` (solo lectura).
- Todas las rutas de API protegidas con Bearer token o session middleware.
- Rate limiting en endpoints de auth.
- Variables sensibles solo en `.env` — nunca en código fuente.

```env
# Auth
NEXTAUTH_SECRET=
NEXTAUTH_URL=

# Database
DATABASE_URL=

# Google
GOOGLE_ADS_DEVELOPER_TOKEN=
GOOGLE_ADS_CLIENT_ID=
GOOGLE_ADS_CLIENT_SECRET=
GOOGLE_ADS_REFRESH_TOKEN=
GOOGLE_ADS_CUSTOMER_ID=
GA4_PROPERTY_ID=
GA4_SERVICE_ACCOUNT_KEY=

# Meta
META_APP_ID=
META_APP_SECRET=
META_ACCESS_TOKEN=
META_AD_ACCOUNT_ID=

# Google Search Console
GSC_SERVICE_ACCOUNT_KEY=
GSC_SITE_URL=

# South Florida Patio Site API
SITE_BASE_URL=
SITE_API_SECRET=

# Notion
NOTION_INQUIRIES_DB=
NOTION_ORDERS_DB=

# GoHighLevel
GHL_WEBHOOK_URL=
GHL_API_KEY=
GHL_LOCATION_ID=

# Email Alerts (Resend o SendGrid)
EMAIL_FROM=admin@thesouthfloridapatio.com
EMAIL_TO=team@thesouthfloridapatio.com
RESEND_API_KEY=
```

---

## UI/UX — Diseño del Admin

**Paleta:** Fondo oscuro (`#0e1310`), dorado (`#DFB76C`), texto blanco.  
**Consistencia visual** con el sitio de South Florida Patio.

### Layout
```
┌─ Sidebar (240px) ─────────────────────────────────────────────┐
│  🌿 SFP Admin                                                  │
│  ─────────────────                                             │
│  📊 Dashboard                                                  │
│  👥 Contacts / CRM                                             │
│     └ Pipeline Kanban                                          │
│     └ Contact Table                                            │
│  📋 Inquiries                                                  │
│  🛒 Orders                                                      │
│  📣 Marketing Ads                                              │
│     └ Google Ads                                               │
│     └ Facebook/Meta                                            │
│  🔍 SEO & Contenido                                            │
│     └ Keyword Rankings                                         │
│     └ Gestor de Páginas                                        │
│     └ Calendario                                               │
│  🔗 Integraciones                                              │
│     └ Notion                                                   │
│     └ GoHighLevel                                              │
│  ⚙️ Configuración                                              │
└──────────────────────────────────────────────────────────────┘

┌─ Main Content ─────────────────────────────────────────────────┐
│  Header: Título + Filtros + Acciones rápidas                   │
│  ─────────────────────────────────────────────                 │
│  [Contenido del módulo activo]                                 │
└──────────────────────────────────────────────────────────────┘
```

### Colores de Pipeline Stage
```
lead          → gris     (#6B7280)
prospect      → azul     (#3B82F6)
proposal_sent → naranja  (#F59E0B)
client        → verde    (#10B981)
vip_client    → dorado   (#DFB76C)  ← color de marca
inactive      → rojo     (#EF4444)
```

---

## Prioridad de Construcción (Orden Sugerido)

### Fase 1 — Core CRM (semana 1)
1. Setup Next.js + Auth + DB
2. Módulo Contacts — tabla + pipeline stage
3. Módulo Inquiries — tabla + status management
4. Módulo Orders — tabla + status management
5. Conexión a API del sitio

### Fase 2 — Analytics Básico (semana 2)
6. Dashboard con KPIs de DB (leads, orders, revenue, pipeline)
7. Gráficas de leads por mes, revenue por mes
8. Alertas internas (email o in-app)

### Fase 3 — Integraciones Externas (semana 3)
9. Google Search Console → ranking keywords
10. Meta Ads API → métricas de campañas
11. Google Ads API → métricas de campañas
12. Calendar de contenido

### Fase 4 — Pulish + SEO Manager (semana 4)
13. Gestor de páginas SEO
14. Sincronización Notion bi-direccional
15. GoHighLevel manual push + logs
16. Export CSV completo

---

## Notas Importantes para el Agente

1. **El sitio original ya existe** en Replit con backend Express + PostgreSQL. Los datos de inquiries y orders ya se capturan. Este admin los lee via API — no duplicar la fuente de verdad.

2. **La DB del sitio tiene una función PostgreSQL** `classify_contact(contact_id)` que calcula automáticamente el `lead_score` y `pipeline_stage`. El admin puede leer estos campos directamente.

3. **Todos los textos de UI deben existir en inglés** (el equipo trabaja en inglés internamente), con una opción futura de español.

4. **El calendario de contenido** debe manejar posts bilingües (copy EN + copy ES) porque South Florida Patio publica en ambos idiomas.

5. **Las métricas de ads son de lectura** — el admin no crea campañas, solo las visualiza. El equipo sigue usando Facebook Ads Manager y Google Ads directamente.

6. **No hay multi-tenancy necesario** — es solo para South Florida Patio. Un único workspace, múltiples usuarios del equipo con roles.

7. **Las alertas de email** deben usar Resend (https://resend.com) o SendGrid — elegir el más fácil de configurar.

8. **Notion no necesita OAuth manual** — usar el Replit Connectors SDK (`@replit/connectors-sdk`) que ya tiene la conexión autorizada.

---

## Entregables Esperados

Al terminar, el agente debe entregar:
- [ ] Admin funcional con login protegido
- [ ] Módulos 1–4 completamente operativos
- [ ] Al menos 1 gráfica de tendencia en dashboard
- [ ] Conexión a la API del sitio verificada
- [ ] README con cómo configurar las variables de entorno y conectar cada integración
- [ ] Schema de DB documentado

---

*Prompt generado para South Florida Patio Admin — Versión 1.0 — Junio 2026*
