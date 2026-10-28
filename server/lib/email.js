// Transactional email sender using SMTP (Hostinger custom-domain mailbox).
//
// Two separate mailboxes can be configured:
//   1. Account verification / password reset (self-signup users):
//      EMAIL_HOST / EMAIL_PORT / EMAIL_USER / EMAIL_PASSWORD
//   2. Shop order confirmations (to customer) + order notifications (to admin):
//      ORDER_EMAIL_HOST / ORDER_EMAIL_PORT / ORDER_EMAIL_USER / ORDER_EMAIL_PASSWORD
//      ORDER_EMAIL_TO — where admin order notifications go
//      (falls back to the account-verification mailbox above if not set, so nothing
//      breaks if only one mailbox has been configured)
//
// NOTE: Set ORDER_EMAIL_USER / ORDER_EMAIL_PASSWORD to the company's official mailbox
// so order confirmations/notifications send "From" that address instead of the personal
// mailbox used for account verification.
//
// If neither mailbox is configured, emails are skipped with a console log — the
// rest of the order flow (saving to DB, showing in admin) still works fine.

import nodemailer from 'nodemailer';

let accountTransporter = null;
let orderTransporter = null;

function isAccountConfigured() {
  return !!(process.env.EMAIL_USER && process.env.EMAIL_PASSWORD);
}

function isOrderConfigured() {
  return !!(
    (process.env.ORDER_EMAIL_USER && process.env.ORDER_EMAIL_PASSWORD) ||
    isAccountConfigured()
  );
}

function getAccountTransporter() {
  if (accountTransporter) return accountTransporter;
  const port = Number(process.env.EMAIL_PORT || 465);
  accountTransporter = nodemailer.createTransport({
    host: process.env.EMAIL_HOST || 'smtp.hostinger.com',
    port,
    secure: port === 465,
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASSWORD,
    },
  });
  return accountTransporter;
}

function getOrderTransporter() {
  if (orderTransporter) return orderTransporter;
  if (!process.env.ORDER_EMAIL_USER || !process.env.ORDER_EMAIL_PASSWORD) {
    // No dedicated order mailbox configured — reuse the account-verification one.
    return getAccountTransporter();
  }
  const port = Number(process.env.ORDER_EMAIL_PORT || 465);
  orderTransporter = nodemailer.createTransport({
    host: process.env.ORDER_EMAIL_HOST || 'smtp.hostinger.com',
    port,
    secure: port === 465,
    auth: {
      user: process.env.ORDER_EMAIL_USER,
      pass: process.env.ORDER_EMAIL_PASSWORD,
    },
  });
  return orderTransporter;
}

function getOrderFromAddress() {
  return process.env.ORDER_EMAIL_USER || process.env.EMAIL_USER;
}

async function sendEmail({ to, subject, html }) {
  if (!isAccountConfigured()) {
    console.log(`[Email] Skipped "${subject}" to ${to} — EMAIL_USER / EMAIL_PASSWORD not configured yet.`);
    return { skipped: true };
  }
  try {
    const info = await getAccountTransporter().sendMail({
      from: `"The South Florida Patio" <${process.env.EMAIL_USER}>`,
      to,
      subject,
      html,
    });
    return { success: true, id: info.messageId };
  } catch (err) {
    console.error('[Email] Send failed:', err.message);
    return { error: err.message };
  }
}

async function sendOrderEmail({ to, subject, html }) {
  if (!isOrderConfigured()) {
    console.log(`[Email] Skipped "${subject}" to ${to} — no order mailbox configured yet.`);
    return { skipped: true };
  }
  try {
    const info = await getOrderTransporter().sendMail({
      from: `"The South Florida Patio" <${getOrderFromAddress()}>`,
      to,
      subject,
      html,
    });
    return { success: true, id: info.messageId };
  } catch (err) {
    console.error('[Email] Order send failed:', err.message);
    return { error: err.message };
  }
}

const escapeOrderText = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const orderTotalText = order => order.pricing_pending ? 'Consultar con la tienda / Consult with the store' : `$${Number(order.total).toFixed(2)}`;
function formatItems(items) {
  return (items || [])
    .map((i) => `<tr>
      <td style="padding:6px 10px;border-bottom:1px solid #e5e5e5;">${escapeOrderText(i.name)}${i.dimensions ? `<br><small>${escapeOrderText(i.dimensions)}</small>` : ''}</td>
      <td style="padding:6px 10px;border-bottom:1px solid #e5e5e5;text-align:center;">${i.qty || 1}</td>
      <td style="padding:6px 10px;border-bottom:1px solid #e5e5e5;text-align:right;">${i.price == null ? 'Consultar con la tienda' : '$'+Number(i.price).toFixed(2)}</td>
    </tr>`)
    .join('');
}

// ── Order confirmation — sent to the customer ─────────────
export async function sendOrderConfirmationEmail(order) {
  if (!order.customer_email) return { skipped: true };
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#222;">
      <h2 style="color:#8a6d3b;">Order Request Received</h2>
      <p>Hi ${order.customer_name || 'there'},</p>
      <p>Thanks for your order request from The South Florida Patio. Here's a summary:</p>
      <table style="width:100%;border-collapse:collapse;margin:16px 0;">
        <thead>
          <tr>
            <th style="text-align:left;padding:6px 10px;border-bottom:2px solid #8a6d3b;">Item</th>
            <th style="text-align:center;padding:6px 10px;border-bottom:2px solid #8a6d3b;">Qty</th>
            <th style="text-align:right;padding:6px 10px;border-bottom:2px solid #8a6d3b;">Price</th>
          </tr>
        </thead>
        <tbody>${formatItems(order.items)}</tbody>
      </table>
      ${!order.pricing_pending && Number(order.tax_amount) > 0 ? `
      <p style="color:#555;">Subtotal: $${Number(order.subtotal).toFixed(2)}</p>
      <p style="color:#555;">Tax: $${Number(order.tax_amount).toFixed(2)}</p>` : ''}
      <p style="font-weight:bold;">Total: ${orderTotalText(order)}</p>
      <p><strong>Shipping address:</strong><br>${(order.shipping_address || '').replace(/\n/g, '<br>')}</p>
      <p>Our team will review your request and follow up shortly to confirm details and payment. Reference: Order #${order.id}.</p>
      <p style="color:#888;font-size:12px;margin-top:24px;">The South Florida Patio · thesouthfloridapatio.com</p>
    </div>
  `;
  return sendOrderEmail({
    to: order.customer_email,
    subject: `Order Request Received — #${order.id}`,
    html,
  });
}

// ── Email verification code — sent on public self-signup ──
export async function sendVerificationCodeEmail(to, name, code) {
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#222;">
      <h2 style="color:#8a6d3b;">Confirm your email</h2>
      <p>Hi ${name || 'there'},</p>
      <p>Use this code to confirm your email and activate your account:</p>
      <p style="font-size:32px;font-weight:bold;letter-spacing:6px;text-align:center;
                background:#f5f0e6;padding:16px;border-radius:8px;color:#8a6d3b;">${code}</p>
      <p>This code expires in 15 minutes. If you didn't request this, you can ignore this email.</p>
      <p style="color:#888;font-size:12px;margin-top:24px;">The South Florida Patio · thesouthfloridapatio.com</p>
    </div>
  `;
  return sendEmail({ to, subject: 'Your South Florida Patio verification code', html });
}

// ── Password reset code — sent on "forgot password" ────────
export async function sendPasswordResetCodeEmail(to, name, code) {
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#222;">
      <h2 style="color:#8a6d3b;">Reset your password</h2>
      <p>Hi ${name || 'there'},</p>
      <p>Use this code to reset your password:</p>
      <p style="font-size:32px;font-weight:bold;letter-spacing:6px;text-align:center;
                background:#f5f0e6;padding:16px;border-radius:8px;color:#8a6d3b;">${code}</p>
      <p>This code expires in 15 minutes. If you didn't request this, you can safely ignore this email —
         your password will not be changed.</p>
      <p style="color:#888;font-size:12px;margin-top:24px;">The South Florida Patio · thesouthfloridapatio.com</p>
    </div>
  `;
  return sendEmail({ to, subject: 'Reset your South Florida Patio password', html });
}

// ── Inquiry verification code — anti-fake-lead check ───────
// Sent from the company mailbox right after a quote-form submission; the
// inquiry is only flagged "verified" once the visitor types this code back.
export async function sendInquiryVerificationCodeEmail(to, name, code, language = 'en') {
  const isEs = language === 'es';
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#222;">
      <h2 style="color:#8a6d3b;">${isEs ? 'Confirma tu solicitud' : 'Confirm your inquiry'}</h2>
      <p>${isEs ? `Hola ${name || ''},` : `Hi ${name || 'there'},`}</p>
      <p>${isEs
        ? 'Usa este código para confirmar tu solicitud de cotización en South Florida Patio:'
        : 'Use this code to confirm your quote request with South Florida Patio:'}</p>
      <p style="font-size:32px;font-weight:bold;letter-spacing:6px;text-align:center;
                background:#f5f0e6;padding:16px;border-radius:8px;color:#8a6d3b;">${code}</p>
      <p>${isEs
        ? 'Este código expira en 15 minutos. Si no enviaste una solicitud, puedes ignorar este correo.'
        : "This code expires in 15 minutes. If you didn't submit a request, you can ignore this email."}</p>
      <p style="color:#888;font-size:12px;margin-top:24px;">South Florida Patio · southfloridapatio.com</p>
    </div>
  `;
  return sendEmail({
    to,
    subject: isEs
      ? 'Tu código de confirmación — South Florida Patio'
      : 'Your confirmation code — South Florida Patio',
    html,
  });
}

// ── Inquiry confirmation — sent to the client who submitted ──
export async function sendInquiryConfirmationEmail(inquiry) {
  if (!inquiry.email) return { skipped: true };
  const isEs = (inquiry.language || 'en') === 'es';

  const subject = isEs
    ? 'Recibimos tu solicitud — South Florida Patio'
    : 'We received your inquiry — South Florida Patio';

  const intro = isEs
    ? `Hola ${inquiry.name || 'allí'},`
    : `Hi ${inquiry.name || 'there'},`;

  const body = isEs
    ? `Gracias por contactarnos. Hemos recibido tu solicitud y un miembro de nuestro equipo se pondrá en contacto contigo en breve para hablar sobre tu proyecto.`
    : `Thank you for reaching out. We've received your inquiry and a member of our team will be in touch with you shortly to talk through your project.`;

  const detailsTitle = isEs ? 'Resumen de tu solicitud' : 'Your inquiry summary';
  const packageLabel = isEs ? 'Paquete de interés' : 'Package of interest';
  const budgetLabel   = isEs ? 'Presupuesto'        : 'Budget';
  const timelineLabel = isEs ? 'Cronograma'         : 'Timeline';
  const messageLabel  = isEs ? 'Mensaje'            : 'Message';
  const footer        = isEs
    ? 'The South Florida Patio · thesouthfloridapatio.com · (786) 905-3545'
    : 'The South Florida Patio · thesouthfloridapatio.com · (786) 905-3545';

  const rows = [
    inquiry.package_interest && `<tr><td style="padding:6px 12px;color:#666;">${packageLabel}</td><td style="padding:6px 12px;">${inquiry.package_interest}</td></tr>`,
    inquiry.budget_range     && `<tr><td style="padding:6px 12px;color:#666;">${budgetLabel}</td><td style="padding:6px 12px;">${inquiry.budget_range}</td></tr>`,
    inquiry.timeline         && `<tr><td style="padding:6px 12px;color:#666;">${timelineLabel}</td><td style="padding:6px 12px;">${inquiry.timeline}</td></tr>`,
    inquiry.message          && `<tr><td style="padding:6px 12px;color:#666;">${messageLabel}</td><td style="padding:6px 12px;">${inquiry.message}</td></tr>`,
  ].filter(Boolean).join('');

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:580px;margin:0 auto;color:#222;">
      <div style="background:#1a3a2a;padding:24px 32px;border-radius:8px 8px 0 0;">
        <h1 style="color:#fff;margin:0;font-size:22px;font-weight:700;letter-spacing:0.03em;">South Florida Patio</h1>
        <p style="color:#a8c4a8;margin:4px 0 0;font-size:13px;">Bioclimatic Architecture</p>
      </div>
      <div style="background:#fff;padding:28px 32px;border:1px solid #e5e5e5;border-top:none;border-radius:0 0 8px 8px;">
        <p style="margin:0 0 12px;">${intro}</p>
        <p style="margin:0 0 20px;">${body}</p>
        ${rows ? `
        <h3 style="font-size:14px;color:#8a6d3b;margin:0 0 8px;text-transform:uppercase;letter-spacing:0.05em;">${detailsTitle}</h3>
        <table style="width:100%;border-collapse:collapse;background:#fafafa;border-radius:6px;overflow:hidden;margin-bottom:24px;">
          <tbody>${rows}</tbody>
        </table>` : ''}
        <p style="margin:0 0 8px;">If you have any questions in the meantime, feel free to call us at <strong>(786) 905-3545</strong>.</p>
        <p style="color:#888;font-size:12px;margin:24px 0 0;border-top:1px solid #eee;padding-top:16px;">${footer}</p>
      </div>
    </div>
  `;

  return sendEmail({ to: inquiry.email, subject, html });
}

// ── Inquiry notification — sent to the company inbox ─────
export async function sendInquiryNotificationEmail(inquiry) {
  const COMPANY_INBOX = 'clients@southfloridapatio.com';
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:580px;margin:0 auto;color:#222;">
      <div style="background:#1a3a2a;padding:20px 28px;border-radius:8px 8px 0 0;">
        <h2 style="color:#fff;margin:0;font-size:18px;">🆕 New Inquiry — South Florida Patio</h2>
      </div>
      <div style="background:#fff;padding:24px 28px;border:1px solid #e5e5e5;border-top:none;border-radius:0 0 8px 8px;">
        <table style="width:100%;border-collapse:collapse;">
          <tbody>
            <tr style="background:#f9f6ef;"><td style="padding:8px 12px;font-weight:600;width:38%;">Name</td><td style="padding:8px 12px;">${inquiry.name || '—'}</td></tr>
            <tr><td style="padding:8px 12px;font-weight:600;">Email</td><td style="padding:8px 12px;"><a href="mailto:${inquiry.email}">${inquiry.email || '—'}</a></td></tr>
            <tr style="background:#f9f6ef;"><td style="padding:8px 12px;font-weight:600;">Phone</td><td style="padding:8px 12px;">${inquiry.phone || '—'}</td></tr>
            <tr><td style="padding:8px 12px;font-weight:600;">Package</td><td style="padding:8px 12px;">${inquiry.package_interest || '—'}</td></tr>
            <tr style="background:#f9f6ef;"><td style="padding:8px 12px;font-weight:600;">Budget</td><td style="padding:8px 12px;">${inquiry.budget_range || '—'}</td></tr>
            <tr><td style="padding:8px 12px;font-weight:600;">Timeline</td><td style="padding:8px 12px;">${inquiry.timeline || '—'}</td></tr>
            <tr style="background:#f9f6ef;"><td style="padding:8px 12px;font-weight:600;">Backyard size</td><td style="padding:8px 12px;">${inquiry.backyard_size || '—'}</td></tr>
            <tr><td style="padding:8px 12px;font-weight:600;">ZIP code</td><td style="padding:8px 12px;">${inquiry.zip_code || '—'}</td></tr>
            <tr style="background:#f9f6ef;"><td style="padding:8px 12px;font-weight:600;">Language</td><td style="padding:8px 12px;">${inquiry.language || 'en'}</td></tr>
            <tr><td style="padding:8px 12px;font-weight:600;">Source</td><td style="padding:8px 12px;">${inquiry.source || '—'}</td></tr>
            ${inquiry.message ? `<tr style="background:#f9f6ef;"><td style="padding:8px 12px;font-weight:600;vertical-align:top;">Message</td><td style="padding:8px 12px;">${inquiry.message}</td></tr>` : ''}
          </tbody>
        </table>
        <p style="margin:20px 0 0;"><a href="https://southfloridapatiodesing.com/admin.html#inquiries"
           style="background:#1a3a2a;color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none;font-weight:600;font-size:14px;">
           View in Admin Panel →
        </a></p>
        <p style="color:#888;font-size:11px;margin:16px 0 0;">Inquiry #${inquiry.id} · ${new Date(inquiry.created_at || Date.now()).toLocaleString('en-US', { timeZone: 'America/New_York' })} ET</p>
      </div>
    </div>
  `;
  return sendEmail({
    to: COMPANY_INBOX,
    subject: `New inquiry from ${inquiry.name || 'a visitor'} — ${inquiry.package_interest || 'unspecified package'}`,
    html,
  });
}

// ── Admin notification — sent to the business owner ───────
export async function sendOrderAdminNotification(order) {
  const to = process.env.ORDER_EMAIL_TO || process.env.ORDER_EMAIL_USER
    || process.env.EMAIL_TO || process.env.EMAIL_USER || process.env.ADMIN_EMAIL;
  if (!to) return { skipped: true };
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#222;">
      <h2 style="color:#8a6d3b;">New Order Request — #${order.id}</h2>
      <p><strong>Customer:</strong> ${order.customer_name || '—'}</p>
      <p><strong>Email:</strong> ${order.customer_email || '—'}</p>
      <p><strong>Phone:</strong> ${order.customer_phone || '—'}</p>
      <p><strong>Address:</strong><br>${(order.shipping_address || '—').replace(/\n/g, '<br>')}</p>
      <table style="width:100%;border-collapse:collapse;margin:16px 0;">
        <thead>
          <tr>
            <th style="text-align:left;padding:6px 10px;border-bottom:2px solid #8a6d3b;">Item</th>
            <th style="text-align:center;padding:6px 10px;border-bottom:2px solid #8a6d3b;">Qty</th>
            <th style="text-align:right;padding:6px 10px;border-bottom:2px solid #8a6d3b;">Price</th>
          </tr>
        </thead>
        <tbody>${formatItems(order.items)}</tbody>
      </table>
      ${!order.pricing_pending && Number(order.tax_amount) > 0 ? `
      <p style="color:#555;">Subtotal: $${Number(order.subtotal).toFixed(2)}</p>
      <p style="color:#555;">Tax: $${Number(order.tax_amount).toFixed(2)}</p>` : ''}
      <p style="font-weight:bold;">Total: ${orderTotalText(order)}</p>
      <p>View and manage this order in the admin panel.</p>
    </div>
  `;
  return sendEmail({
    to,
    subject: `New Order Request — #${order.id} from ${order.customer_name || 'a customer'}`,
    html,
  });
}
