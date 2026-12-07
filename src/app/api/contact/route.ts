import { NextRequest, NextResponse } from 'next/server';
import { Resend } from 'resend';
import fs from 'fs';
import path from 'path';
import { clientIp, escapeHtml, rateLimit, readJson, sameOrigin } from '@/lib/security';

// Created per request: the constructor throws when the key is missing, which would fail `next build` on any
// environment (a preview, a fresh project) that does not have RESEND_API_KEY set yet.
function getResend() {
  const key = process.env.RESEND_API_KEY;
  return key ? new Resend(key) : null;
}

function readLogoB64(filename: string): string {
  try {
    const buf = fs.readFileSync(path.join(process.cwd(), 'public', 'logo', filename));
    return `data:image/png;base64,${buf.toString('base64')}`;
  } catch {
    return '';
  }
}

const LOGO_HORIZONTAL = readLogoB64('cybersage_horizontal.png');
const LOGO_ICON = readLogoB64('cybersage_icon.png');

// Every value from the form is escaped before it goes into the HTML, so nobody can put links, buttons or markup into
// the email that lands in the inbox. The email is also validated, so the mailto: links can only be an address.
function emailTemplate(raw: { name: string; email: string; message: string }) {
  const name = escapeHtml(raw.name);
  const email = escapeHtml(raw.email);
  const message = escapeHtml(raw.message);
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>New Message — Abakwe Carrington</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap');
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { background: #0a0a0a; font-family: 'Inter', system-ui, sans-serif; color: #e5e5e5; }
  </style>
</head>
<body style="background:#0a0a0a; padding: 0; margin: 0;">

  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#0a0a0a; padding: 48px 24px;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;">

          <!-- Logo bar -->
          <tr>
            <td style="padding-bottom: 48px; border-bottom: 1px solid rgba(255,255,255,0.08);">
              <table width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td>
                    <img
                      src="${LOGO_HORIZONTAL}"
                      alt="Cybersage"
                      width="140"
                      style="display:block; height:auto;"
                    />
                  </td>
                  <td align="right">
                    <span style="font-size:10px; letter-spacing:0.2em; text-transform:uppercase; color:rgba(255,255,255,0.25); font-weight:500;">
                      Portfolio Inquiry
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Headline -->
          <tr>
            <td style="padding: 48px 0 36px;">
              <p style="font-size:11px; letter-spacing:0.22em; text-transform:uppercase; color:rgba(255,255,255,0.28); font-weight:500; margin-bottom:16px;">
                New Message Received
              </p>
              <h1 style="font-size:36px; font-weight:700; color:#ffffff; letter-spacing:-0.03em; line-height:1.1; margin:0;">
                You have a<br/>
                <span style="color:rgba(255,255,255,0.35); font-weight:300; font-style:italic;">new inquiry</span>
              </h1>
            </td>
          </tr>

          <!-- Sender card -->
          <tr>
            <td style="padding-bottom: 32px;">
              <table width="100%" cellpadding="0" cellspacing="0" border="0"
                style="border: 1px solid rgba(255,255,255,0.1); background: rgba(255,255,255,0.03);">
                <tr>
                  <td style="padding: 28px 32px;">
                    <p style="font-size:10px; letter-spacing:0.2em; text-transform:uppercase; color:rgba(255,255,255,0.22); font-weight:500; margin-bottom:8px;">
                      From
                    </p>
                    <p style="font-size:22px; font-weight:600; color:#ffffff; letter-spacing:-0.02em; margin-bottom:4px;">
                      ${name}
                    </p>
                    <a href="mailto:${email}"
                      style="font-size:13px; color:rgba(255,255,255,0.45); text-decoration:none; letter-spacing:0.01em;">
                      ${email}
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Message -->
          <tr>
            <td style="padding-bottom: 40px;">
              <p style="font-size:10px; letter-spacing:0.2em; text-transform:uppercase; color:rgba(255,255,255,0.22); font-weight:500; margin-bottom:16px;">
                Message
              </p>
              <div style="border-left: 2px solid rgba(255,255,255,0.15); padding-left: 24px;">
                <p style="font-size:15px; line-height:1.8; color:rgba(255,255,255,0.7); white-space:pre-line;">
                  ${message}
                </p>
              </div>
            </td>
          </tr>

          <!-- Reply CTA -->
          <tr>
            <td style="padding-bottom: 48px;">
              <table cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td style="background:#ffffff;">
                    <a href="mailto:${email}"
                      style="display:inline-block; padding: 14px 32px; font-size:11px; letter-spacing:0.2em; text-transform:uppercase; font-weight:600; color:#0a0a0a; text-decoration:none;">
                      Reply to ${name} →
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Divider -->
          <tr>
            <td style="border-top: 1px solid rgba(255,255,255,0.06); padding-top: 32px; padding-bottom: 8px;">
              <table width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td>
                    <img
                      src="${LOGO_ICON}"
                      alt=""
                      width="28"
                      style="display:block; height:auto; opacity:0.3;"
                    />
                  </td>
                  <td align="right">
                    <p style="font-size:10px; letter-spacing:0.15em; text-transform:uppercase; color:rgba(255,255,255,0.18);">
                      hello@cybersage.dev
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding-top: 20px;">
              <p style="font-size:10px; letter-spacing:0.12em; color:rgba(255,255,255,0.12); line-height:1.8;">
                This message was submitted via the contact form at cybersage.dev<br/>
                © 2026 Abakwe Carrington · All rights reserved
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>

</body>
</html>`;
}

const LIMITS = { name: 100, email: 200, message: 5000 };
const EMAIL_RE = /^[^\s@<>"']{1,64}@[^\s@<>"']{1,190}\.[a-z]{2,24}$/i;
const fail = (status: number, error: string) => NextResponse.json({ error }, { status });

export async function POST(req: NextRequest) {
  try {
    if (!sameOrigin(req)) return fail(403, 'Forbidden');
    // 5 messages per 10 minutes per address is plenty for a real person.
    if (!rateLimit(`contact:${clientIp(req)}`, 5, 10 * 60_000)) return fail(429, 'Too many messages. Try again later.');

    const body = await readJson(req, 16_000);
    if (!body || typeof body !== 'object') return fail(400, 'Invalid request');
    const { name, email, message, website } = body as Record<string, unknown>;

    // Honeypot: a field people never see. Bots fill it; pretend it worked so they learn nothing.
    if (typeof website === 'string' && website.trim() !== '') return NextResponse.json({ success: true });

    if (typeof name !== 'string' || typeof email !== 'string' || typeof message !== 'string') return fail(400, 'Missing fields');
    const n = name.trim(), e = email.trim(), m = message.trim();
    if (!n || !e || !m) return fail(400, 'Missing fields');
    if (n.length > LIMITS.name || e.length > LIMITS.email || m.length > LIMITS.message) return fail(400, 'Message too long');
    if (!EMAIL_RE.test(e)) return fail(400, 'Invalid email');

    const resend = getResend();
    const to = process.env.CONTACT_TO_EMAIL;
    if (!resend || !to) {
      console.error('Contact form: RESEND_API_KEY or CONTACT_TO_EMAIL is not set');
      return fail(503, 'Email service is not configured');
    }

    const { error } = await resend.emails.send({
      // Resend's shared sender (onboarding@resend.dev) only delivers to the account's own verified email until
      // cybersage.dev is a verified sending domain. The destination lives in CONTACT_TO_EMAIL, not in the repo.
      from: 'Portfolio Contact <onboarding@resend.dev>',
      to,
      replyTo: e,
      // No line breaks in a header, and keep it short.
      subject: `New message from ${n.replace(/[\r\n]+/g, ' ').slice(0, 80)}: Portfolio`,
      html: emailTemplate({ name: n, email: e, message: m }),
    });

    if (error) {
      console.error('Contact form: send failed', error);
      return fail(502, 'Could not send the message');
    }
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('Contact form: unexpected error', err);
    return fail(500, 'Something went wrong');
  }
}
