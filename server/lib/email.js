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
