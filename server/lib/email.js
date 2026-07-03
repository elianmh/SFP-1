// Transactional email sender using SMTP (Hostinger custom-domain mailbox).
// Configure via env vars:
//   EMAIL_HOST     — SMTP host, e.g. smtp.hostinger.com (defaults to smtp.hostinger.com)
//   EMAIL_PORT     — SMTP port, e.g. 465 (SSL) or 587 (TLS) (defaults to 465)
//   EMAIL_USER     — full mailbox address on your domain, e.g. orders@yourdomain.com
//   EMAIL_PASSWORD — secret, the mailbox password
//   EMAIL_TO       — where admin order notifications go (falls back to EMAIL_USER, then ADMIN_EMAIL)
// If EMAIL_USER / EMAIL_PASSWORD are not set, emails are skipped with a console log — the
// rest of the order flow (saving to DB, showing in admin) still works fine.

import nodemailer from 'nodemailer';

let transporter = null;

function isConfigured() {
  return !!(process.env.EMAIL_USER && process.env.EMAIL_PASSWORD);
}

function getTransporter() {
  if (transporter) return transporter;
  const port = Number(process.env.EMAIL_PORT || 465);
  transporter = nodemailer.createTransport({
    host: process.env.EMAIL_HOST || 'smtp.hostinger.com',
    port,
    secure: port === 465,
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASSWORD,
    },
  });
  return transporter;
}

async function sendEmail({ to, subject, html }) {
  if (!isConfigured()) {
    console.log(`[Email] Skipped "${subject}" to ${to} — EMAIL_USER / EMAIL_PASSWORD not configured yet.`);
    return { skipped: true };
  }
  try {
    const info = await getTransporter().sendMail({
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

function formatItems(items) {
  return (items || [])
    .map((i) => `<tr>
      <td style="padding:6px 10px;border-bottom:1px solid #e5e5e5;">${i.name}</td>
      <td style="padding:6px 10px;border-bottom:1px solid #e5e5e5;text-align:center;">${i.qty || 1}</td>
      <td style="padding:6px 10px;border-bottom:1px solid #e5e5e5;text-align:right;">$${Number(i.price).toFixed(2)}</td>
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
      <p style="font-weight:bold;">Total: $${Number(order.total).toFixed(2)}</p>
      <p><strong>Shipping address:</strong><br>${(order.shipping_address || '').replace(/\n/g, '<br>')}</p>
      <p>Our team will review your request and follow up shortly to confirm details and payment. Reference: Order #${order.id}.</p>
      <p style="color:#888;font-size:12px;margin-top:24px;">The South Florida Patio · thesouthfloridapatio.com</p>
    </div>
  `;
  return sendEmail({
    to: order.customer_email,
    subject: `Order Request Received — #${order.id}`,
    html,
  });
}

// ── Admin notification — sent to the business owner ───────
export async function sendOrderAdminNotification(order) {
  const to = process.env.EMAIL_TO || process.env.EMAIL_USER || process.env.ADMIN_EMAIL;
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
      <p style="font-weight:bold;">Total: $${Number(order.total).toFixed(2)}</p>
      <p>View and manage this order in the admin panel.</p>
    </div>
  `;
  return sendEmail({
    to,
    subject: `New Order Request — #${order.id} from ${order.customer_name || 'a customer'}`,
    html,
  });
}
