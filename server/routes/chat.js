import { Router } from 'express';
import { query } from '../db.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';

const router = Router();

const PATIO_KEYWORDS = [
  'patio','pergola','outdoor','kitchen','gazebo','backyard','roof','shade',
  'structure','cover','deck','price','cost','quote','estimate','install',
  'design','material','aluminum','wood','size','space','florida','miami',
  'permit','hoa','contract','timeline','color','model','package','bioclimatic',
  'louver','awning','screen','enclosure','pool','grill','bbq','project',
  'build','construction','service','product','order','warranty','maintenance',
  'repair','cleaning','coating','paint','finish','frame','post','beam',
  'shade','sunshade','carport','canopy','trellis','lattice','umbrella',
  'south florida patio','sfp','kokomo','pergola kit','patio cover',
  'help','question','info','information','available','interested'
];

function isOnTopic(text) {
  const lower = text.toLowerCase();
  return PATIO_KEYWORDS.some(kw => lower.includes(kw));
}

// ── Public: start a session ───────────────────────────────
router.post('/start', async (req, res) => {
  try {
    // NOTE: phone is intentionally not collected here — this widget's
    // conversation happens over the site's own chat UI (not SMS), so there
    // is no compliance reason to ask for it. Name + email is enough to
    // start a session and follow up. The chat_sessions.phone column is
    // kept (nullable) for any historical rows collected before this change.
    const { name, email } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Your name is required.' });
    }
    if (!email?.trim()) {
      return res.status(400).json({ error: 'Email is required.' });
    }

    const result = await query(
      `INSERT INTO chat_sessions (name, email)
       VALUES ($1, $2) RETURNING id, name`,
      [name.trim(), email.trim()]
    );

    const sessionId = result.rows[0].id;
    const firstName = name.trim().split(' ')[0];

    const welcome = `Hi ${firstName}! 👋 Welcome to South Florida Patio. I'm here to help you with questions about our pergolas, outdoor kitchens, patio covers, and more. How can I assist you today?`;

    await query(
      `INSERT INTO chat_messages (session_id, sender, content) VALUES ($1, 'bot', $2)`,
      [sessionId, welcome]
    );

    res.json({ sessionId, welcome });
  } catch (err) {
    console.error('[Chat] start error:', err.message);
    res.status(500).json({ error: 'Could not start chat session.' });
  }
});

// ── Public: send a message ────────────────────────────────
router.post('/message', async (req, res) => {
  try {
    const { sessionId, content } = req.body;
    if (!sessionId || !content?.trim()) {
      return res.status(400).json({ error: 'Session ID and message are required.' });
    }

    // Verify session exists
    const sess = await query(`SELECT id FROM chat_sessions WHERE id = $1`, [sessionId]);
    if (!sess.rows.length) return res.status(404).json({ error: 'Chat session not found.' });

    const onTopic = isOnTopic(content.trim());

    // Save user message
    await query(
      `INSERT INTO chat_messages (session_id, sender, content, flagged)
       VALUES ($1, 'user', $2, $3)`,
      [sessionId, content.trim(), !onTopic]
    );

    // Update session stats
    await query(
      `UPDATE chat_sessions
       SET message_count = message_count + 1, last_message_at = NOW()
       WHERE id = $1`,
      [sessionId]
    );

    // Auto-reply
    let botReply;
    if (!onTopic) {
      botReply = "I'm here specifically to help with South Florida Patio products and services — pergolas, patio covers, outdoor kitchens, and more. Could you ask something related to those? 😊";
    } else {
      const replies = [
        "Great question! One of our patio specialists will follow up with you shortly. You can also call us directly at (786) 905-3545 or browse our packages at our website.",
        "Thanks for reaching out! Our team will get back to you soon. In the meantime, feel free to explore our product gallery or request a free quote through our contact form.",
        "Thanks for your message! A South Florida Patio team member will be in touch shortly to assist you further.",
      ];
      botReply = replies[Math.floor(Math.random() * replies.length)];
    }

    await query(
      `INSERT INTO chat_messages (session_id, sender, content) VALUES ($1, 'bot', $2)`,
      [sessionId, botReply]
    );

    res.json({ reply: botReply, flagged: !onTopic });
  } catch (err) {
    console.error('[Chat] message error:', err.message);
    res.status(500).json({ error: 'Could not send message.' });
  }
});

// ── Public: get messages for a session ───────────────────
router.get('/:sessionId/messages', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const result = await query(
      `SELECT sender, content, created_at FROM chat_messages
       WHERE session_id = $1 ORDER BY created_at ASC`,
      [sessionId]
    );
    res.json({ messages: result.rows });
  } catch (err) {
    console.error('[Chat] get messages error:', err.message);
    res.status(500).json({ error: 'Could not load messages.' });
  }
});

// ── Admin: list all sessions ──────────────────────────────
router.get('/admin/sessions', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const result = await query(`
      SELECT s.*,
             (SELECT content FROM chat_messages
              WHERE session_id = s.id ORDER BY created_at DESC LIMIT 1) AS last_message
      FROM chat_sessions s
      ORDER BY COALESCE(s.last_message_at, s.created_at) DESC
      LIMIT 200
    `);
    res.json({ sessions: result.rows });
  } catch (err) {
    console.error('[Chat] admin sessions error:', err.message);
    res.status(500).json({ error: 'Could not load sessions.' });
  }
});

// ── Admin: get full conversation ──────────────────────────
router.get('/admin/sessions/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const [sess, msgs] = await Promise.all([
      query(`SELECT * FROM chat_sessions WHERE id = $1`, [id]),
      query(`SELECT * FROM chat_messages WHERE session_id = $1 ORDER BY created_at ASC`, [id]),
    ]);
    if (!sess.rows.length) return res.status(404).json({ error: 'Session not found.' });
    res.json({ session: sess.rows[0], messages: msgs.rows });
  } catch (err) {
    console.error('[Chat] admin session detail error:', err.message);
    res.status(500).json({ error: 'Could not load conversation.' });
  }
});

// ── Admin: reply to a session ─────────────────────────────
router.post('/admin/sessions/:id/reply', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { content } = req.body;
    if (!content?.trim()) return res.status(400).json({ error: 'Reply content is required.' });

    await query(
      `INSERT INTO chat_messages (session_id, sender, content) VALUES ($1, 'admin', $2)`,
      [id, content.trim()]
    );
    await query(`UPDATE chat_sessions SET last_message_at = NOW() WHERE id = $1`, [id]);

    res.json({ ok: true });
  } catch (err) {
    console.error('[Chat] admin reply error:', err.message);
    res.status(500).json({ error: 'Could not send reply.' });
  }
});

// ── Admin: update session status ──────────────────────────
router.patch('/admin/sessions/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    if (!['open', 'closed', 'spam'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status.' });
    }
    await query(`UPDATE chat_sessions SET status = $1 WHERE id = $2`, [status, id]);
    res.json({ ok: true });
  } catch (err) {
    console.error('[Chat] admin patch error:', err.message);
    res.status(500).json({ error: 'Could not update session.' });
  }
});

export default router;
