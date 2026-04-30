import nodemailer from 'nodemailer';

function createTransporter() {
  const host = process.env.SMTP_HOST;
  const port = parseInt(process.env.SMTP_PORT || '587', 10);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) {
    return null; // SMTP not configured — caller will fallback to console log
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
}

export async function sendWelcomeEmail(to: string): Promise<void> {
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
  const transporter = createTransporter();

  if (!transporter) {
    console.log(`[WELCOME EMAIL] SMTP not configured. Would have sent welcome to: ${to}`);
    return;
  }

  const from = process.env.SMTP_FROM || process.env.SMTP_USER;

  await transporter.sendMail({
    from: `"ProdAI" <${from}>`,
    to,
    subject: 'Welcome to ProdAI 🎉',
    html: `
      <div style="font-family:sans-serif;max-width:520px;margin:0 auto;color:#1C1C3C">
        <div style="background:linear-gradient(135deg,#5B4CF5,#7C70F7);padding:32px;border-radius:12px 12px 0 0;text-align:center">
          <h1 style="color:white;margin:0;font-size:24px;font-weight:800;letter-spacing:-0.5px">ProdAI</h1>
          <p style="color:rgba(255,255,255,0.8);margin:8px 0 0;font-size:14px">Your AI product workspace</p>
        </div>
        <div style="background:#ffffff;padding:36px 32px;border:1px solid #e5e7eb;border-top:none;border-radius:0 0 12px 12px">
          <h2 style="margin:0 0 8px;font-size:20px;font-weight:700">You're in. Welcome aboard.</h2>
          <p style="color:#6b7280;margin:0 0 28px;line-height:1.6;font-size:14px">
            ProdAI turns messy customer feedback into prioritised roadmaps, polished PRDs, and dev-ready Jira tickets — in minutes, not weeks.
          </p>

          <div style="background:#f9fafb;border-radius:10px;padding:20px 24px;margin-bottom:28px">
            <p style="margin:0 0 14px;font-size:13px;font-weight:700;color:#374151;text-transform:uppercase;letter-spacing:0.05em">What to do first</p>
            ${[
              ['🔍', 'Run your first analysis', 'Paste in customer feedback and get RICE-scored recommendations'],
              ['🗺️', 'Generate a roadmap', 'Turn insights into a Now / Next / Later plan'],
              ['📄', 'Write a PRD', 'One-click spec generation from your analysis'],
              ['🎫', 'Connect Jira', 'Push tickets directly from your analysis'],
            ].map(([icon, title, desc]) => `
              <div style="display:flex;gap:12px;margin-bottom:12px;align-items:flex-start">
                <span style="font-size:18px;line-height:1">${icon}</span>
                <div>
                  <div style="font-size:13.5px;font-weight:600;color:#1C1C3C;margin-bottom:2px">${title}</div>
                  <div style="font-size:12.5px;color:#9ca3af">${desc}</div>
                </div>
              </div>`).join('')}
          </div>

          <a href="${frontendUrl}/dashboard"
             style="display:block;background:#5B4CF5;color:white;padding:14px 28px;border-radius:9px;text-decoration:none;font-weight:700;font-size:15px;text-align:center">
            Open your workspace →
          </a>

          <p style="color:#9ca3af;font-size:12px;margin-top:24px;text-align:center;line-height:1.6">
            Questions? Reply to this email — it comes straight to me.<br/>
            <span style="color:#5B4CF5;font-weight:600">Sai Mohan · Founder, ProdAI</span>
          </p>
        </div>
      </div>
    `,
    text: `Welcome to ProdAI!\n\nYour workspace is ready. Get started at ${frontendUrl}/dashboard\n\nQuestions? Just reply to this email.\n\n— Sai Mohan, Founder`,
  });
}

export async function sendPasswordResetEmail(to: string, token: string): Promise<void> {
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
  const resetUrl = `${frontendUrl}/reset-password?token=${token}`;
  const transporter = createTransporter();

  if (!transporter) {
    // Fallback: log to console so dev/ops can test manually
    console.log(`[PASSWORD RESET] SMTP not configured. Reset URL for ${to}: ${resetUrl}`);
    return;
  }

  const from = process.env.SMTP_FROM || process.env.SMTP_USER;

  await transporter.sendMail({
    from: `"ProdAI" <${from}>`,
    to,
    subject: 'Reset your ProdAI password',
    html: `
      <div style="font-family:sans-serif;max-width:480px;margin:0 auto;color:#1a1a2e">
        <div style="background:#5B4CF5;padding:24px 32px;border-radius:12px 12px 0 0">
          <h1 style="color:white;margin:0;font-size:22px">ProdAI</h1>
        </div>
        <div style="background:#ffffff;padding:32px;border:1px solid #e5e7eb;border-top:none;border-radius:0 0 12px 12px">
          <h2 style="margin:0 0 12px">Reset your password</h2>
          <p style="color:#6b7280;margin:0 0 24px">
            We received a request to reset the password for your ProdAI account.
            Click the button below to choose a new password. This link expires in <strong>1 hour</strong>.
          </p>
          <a href="${resetUrl}"
             style="display:inline-block;background:#5B4CF5;color:white;padding:13px 28px;border-radius:8px;text-decoration:none;font-weight:600;font-size:15px">
            Reset password
          </a>
          <p style="color:#9ca3af;font-size:13px;margin-top:24px">
            If you didn't request a password reset, you can safely ignore this email.
            Your password won't change until you click the link above.
          </p>
          <p style="color:#d1d5db;font-size:11px;margin-top:16px;word-break:break-all">
            Or copy this link: ${resetUrl}
          </p>
        </div>
      </div>
    `,
    text: `Reset your ProdAI password\n\nClick the link below to set a new password (expires in 1 hour):\n${resetUrl}\n\nIf you didn't request this, ignore this email.`,
  });
}
