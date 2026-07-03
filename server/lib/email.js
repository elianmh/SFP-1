// Simple transactional email sender using the Resend API.
// Configure via env vars:
//   RESEND_API_KEY — secret, required to actually send anything
//   EMAIL_FROM     — verified sending address on your custom domain (e.g. orders@yourdomain.com)
//   EMAIL_TO       — where admin order notifications go (falls back to ADMIN_EMAIL)
// If RESEND_API_KEY is not set, emails are skipped with a console log — the
// rest of the order flow (saving to DB, showing in admin) still works fine.

function isConfigured() {
  return !!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

async function sendEmail({ to, subject, html }) {
  if (!isConfigured()) {
    console.log(`[Email] Skipped "${subject}" to ${to} — RESEND_API_KEY / EMAIL_FROM not configured yet.`);
    return { skipped: true };
  }
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM,
        to: [to],
        subject,
        html,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      console.error('[Email] Resend API error:', res.status, data);
      return { error: data };
    }
    return { success: true, id: data.id };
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
  const to = process.env.EMAIL_TO || process.env.ADMIN_EMAIL;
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
