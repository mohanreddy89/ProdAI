import nodemailer from 'nodemailer';

function createTransporter() {
  const host = process.env.SMTP_HOST;
  const port = parseInt(process.env.SMTP_PORT || '587', 10);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) {
    return null;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
}

// ── Free / Starter welcome ────────────────────────────────────────────────────

export async function sendWelcomeEmail(to: string): Promise<void> {
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
  const transporter = createTransporter();

  if (!transporter) {
    console.log(`[EMAIL] SMTP not configured. Free welcome would have been sent to: ${to}`);
    return;
  }

  const from = process.env.SMTP_FROM || process.env.SMTP_USER;

  const steps: [string, string, string, string][] = [
    ['1', '#5B4CF5', 'Paste in customer feedback', 'Import a CSV, paste raw text, or add items one by one.'],
    ['2', '#7C70F7', 'Run an AI analysis', 'Get RICE-scored recommendations and priority insights in seconds.'],
    ['3', '#818CF8', 'Generate a roadmap & PRD', 'Turn insights into a Now / Next / Later plan and a full spec doc.'],
    ['4', '#9333ea', 'Push dev tickets to Jira', 'Export tickets or push them directly to your board (Pro feature).'],
  ];

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>Welcome to ProdAI</title>
</head>
<body style="margin:0;padding:0;background:#f0f0f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif">
<table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background:#f0f0f5;padding:40px 16px">
<tr><td align="center">
<table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="max-width:560px">

  <!-- Header -->
  <tr><td style="background:#4338ca;background:linear-gradient(135deg,#3730a3 0%,#5B4CF5 55%,#7C70F7 100%);border-radius:16px 16px 0 0;padding:40px 40px 36px;text-align:center">
    <p style="margin:0 0 10px;font-size:11px;font-weight:700;letter-spacing:0.18em;color:rgba(255,255,255,0.55);text-transform:uppercase">ProdAI</p>
    <h1 style="margin:0 0 10px;font-size:28px;font-weight:800;color:#ffffff;letter-spacing:-0.5px;line-height:1.15">Your workspace is ready.</h1>
    <p style="margin:0;font-size:14px;color:rgba(255,255,255,0.62);line-height:1.6">Turn customer feedback into shipped products — faster.</p>
  </td></tr>

  <!-- Body -->
  <tr><td style="background:#ffffff;padding:36px 40px 40px;border:1px solid #e5e7eb;border-top:none;border-radius:0 0 16px 16px">

    <p style="margin:0 0 6px;font-size:16px;font-weight:700;color:#111827">Hey — welcome aboard 👋</p>
    <p style="margin:0 0 28px;font-size:14px;color:#6b7280;line-height:1.75">
      Thanks for joining ProdAI. Your free Starter workspace is live. Here's the fastest way to get value from it:
    </p>

    <!-- Steps -->
    <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background:#fafafa;border:1px solid #ebebeb;border-radius:12px;margin-bottom:28px">
      ${steps.map(([num, color, title, desc], i) => `
      <tr><td style="padding:16px 20px;${i < steps.length - 1 ? 'border-bottom:1px solid #f0f0f0' : ''}">
        <table cellpadding="0" cellspacing="0" role="presentation"><tr>
          <td style="vertical-align:top;padding-right:14px">
            <div style="width:28px;height:28px;border-radius:50%;background:${color};font-size:12px;font-weight:800;color:#fff;text-align:center;line-height:28px">${num}</div>
          </td>
          <td>
            <div style="font-size:13.5px;font-weight:600;color:#111827;margin-bottom:3px">${title}</div>
            <div style="font-size:12.5px;color:#9ca3af;line-height:1.55">${desc}</div>
          </td>
        </tr></table>
      </td></tr>`).join('')}
    </table>

    <!-- CTA -->
    <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="margin-bottom:28px">
      <tr><td align="center">
        <a href="${frontendUrl}/dashboard"
           style="display:inline-block;background:#5B4CF5;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:14px 40px;border-radius:10px;letter-spacing:-0.1px">
          Open your workspace →
        </a>
      </td></tr>
    </table>

    <!-- Plan note -->
    <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="margin-bottom:28px">
      <tr><td style="background:#fafafa;border:1px solid #f0f0f0;border-radius:10px;padding:14px 20px;text-align:center">
        <p style="margin:0 0 5px;font-size:12.5px;color:#6b7280">
          You're on the <strong style="color:#5B4CF5">Starter (free)</strong> plan
          &nbsp;·&nbsp; 10 feedback items &nbsp;·&nbsp; 10 AI queries/day &nbsp;·&nbsp; 1 saved analysis
        </p>
        <a href="${frontendUrl}/dashboard" style="font-size:12px;color:#5B4CF5;text-decoration:none;font-weight:600">
          Upgrade to Pro for unlimited access →
        </a>
      </td></tr>
    </table>

    <!-- Signature -->
    <table width="100%" cellpadding="0" cellspacing="0" role="presentation">
      <tr><td style="border-top:1px solid #f0f0f0;padding-top:20px">
        <p style="margin:0 0 3px;font-size:13.5px;font-weight:600;color:#374151">Sai Mohan</p>
        <p style="margin:0;font-size:12.5px;color:#9ca3af">Founder, ProdAI &nbsp;·&nbsp; Reply to this email with any questions</p>
      </td></tr>
    </table>

  </td></tr>

  <!-- Footer -->
  <tr><td style="padding:20px 0 0;text-align:center">
    <p style="margin:0;font-size:11.5px;color:#9ca3af">
      ProdAI &nbsp;·&nbsp; Made for product teams &nbsp;·&nbsp;
      <a href="${frontendUrl}" style="color:#9ca3af;text-decoration:none">tryprodai.com</a>
    </p>
  </td></tr>

</table>
</td></tr>
</table>
</body>
</html>`;

  await transporter.sendMail({
    from: `"Sai Mohan at ProdAI" <${from}>`,
    to,
    subject: "Your ProdAI workspace is ready — here's how to get started",
    html,
    text: `Welcome to ProdAI!\n\nYour free Starter workspace is live. Here's what to do first:\n\n1. Paste in customer feedback — import CSV, paste text, or add items manually\n2. Run an AI analysis — get RICE-scored recommendations in seconds\n3. Generate a roadmap & PRD — Now / Next / Later plan + full spec doc\n4. Push dev tickets to Jira — export or push directly (Pro feature)\n\nOpen your workspace: ${frontendUrl}/dashboard\n\nYou're on the free Starter plan (10 feedback items, 5 AI queries/day, 1 saved analysis).\nUpgrade to Pro for unlimited access: ${frontendUrl}/dashboard\n\n— Sai Mohan, Founder\nQuestions? Just reply to this email.`,
  });
}

// ── Pro welcome (sent after Stripe checkout.session.completed) ────────────────

export async function sendProWelcomeEmail(to: string): Promise<void> {
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
  const transporter = createTransporter();

  if (!transporter) {
    console.log(`[EMAIL] SMTP not configured. Pro welcome would have been sent to: ${to}`);
    return;
  }

  const from = process.env.SMTP_FROM || process.env.SMTP_USER;

  const features: [string, string][] = [
    ['&#x221e;', 'Unlimited feedback &amp; analyses'],
    ['&#x1F3AB;', 'Push tickets directly to Jira'],
    ['&#x1F5FA;&#xFE0F;', 'Roadmap export &amp; sharing'],
    ['&#x1F4CA;', 'Full AI-inferred KPIs in PRD'],
    ['&#x1F91D;', 'Dev handoff documents'],
    ['&#x1F4C8;', 'Outcome &amp; KPI tracking'],
    ['&#x1F517;', 'Shareable analysis links'],
    ['&#x1F4AC;', 'Unlimited Ask AI (500/mo soft cap)'],
  ];

  const featureRows: string[] = [];
  for (let i = 0; i < features.length; i += 2) {
    const left  = features[i];
    const right = features[i + 1];
    featureRows.push(`
    <tr>
      <td width="50%" style="padding:7px 10px 7px 0;vertical-align:top">
        <table cellpadding="0" cellspacing="0" role="presentation"><tr>
          <td style="font-size:14px;padding-right:8px;vertical-align:top;line-height:1.4">${left[0]}</td>
          <td style="font-size:12.5px;color:rgba(255,255,255,0.62);line-height:1.45">${left[1]}</td>
        </tr></table>
      </td>
      <td width="50%" style="padding:7px 0 7px 10px;vertical-align:top">
        ${right ? `<table cellpadding="0" cellspacing="0" role="presentation"><tr>
          <td style="font-size:14px;padding-right:8px;vertical-align:top;line-height:1.4">${right[0]}</td>
          <td style="font-size:12.5px;color:rgba(255,255,255,0.62);line-height:1.45">${right[1]}</td>
        </tr></table>` : ''}
      </td>
    </tr>`);
  }

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>Welcome to Pro — ProdAI</title>
</head>
<body style="margin:0;padding:0;background:#0d0b1f;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif">
<table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background:#0d0b1f;padding:40px 16px">
<tr><td align="center">
<table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="max-width:560px">

  <!-- Gradient accent bar -->
  <tr><td style="background:#5B4CF5;background:linear-gradient(90deg,#5B4CF5,#7C70F7,#818CF8);height:4px;border-radius:16px 16px 0 0;font-size:0;line-height:0">&nbsp;</td></tr>

  <!-- Main card -->
  <tr><td style="background:#12103a;border:1px solid rgba(91,76,245,0.3);border-top:none;border-radius:0 0 16px 16px;padding:40px">

    <!-- Check icon -->
    <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="margin-bottom:20px">
      <tr><td align="center">
        <div style="display:inline-block;width:56px;height:56px;border-radius:50%;background:rgba(5,150,105,0.15);border:1.5px solid rgba(5,150,105,0.35);text-align:center;font-size:22px;line-height:56px;color:#00e5a0">&#10003;</div>
      </td></tr>
    </table>

    <!-- Badge -->
    <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="margin-bottom:16px">
      <tr><td align="center">
        <span style="display:inline-block;background:rgba(91,76,245,0.2);border:1px solid rgba(91,76,245,0.45);border-radius:99px;padding:4px 16px;font-size:10.5px;font-weight:700;color:#818CF8;letter-spacing:0.09em;text-transform:uppercase">
          Pro Plan Active
        </span>
      </td></tr>
    </table>

    <!-- Heading -->
    <h1 style="margin:0 0 10px;font-size:26px;font-weight:800;color:#ffffff;text-align:center;letter-spacing:-0.5px">Welcome to Pro!</h1>
    <p style="margin:0 0 32px;font-size:14px;color:rgba(255,255,255,0.48);text-align:center;line-height:1.75">
      Your payment is confirmed. Every Pro feature is now unlocked&nbsp;—&nbsp;no limits, no restrictions.
    </p>

    <!-- Features divider label -->
    <p style="margin:0 0 12px;font-size:11px;font-weight:700;letter-spacing:0.12em;color:rgba(255,255,255,0.3);text-transform:uppercase">What you now have access to</p>

    <!-- Features 2-col table -->
    <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="margin-bottom:32px">
      ${featureRows.join('')}
    </table>

    <!-- CTA -->
    <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="margin-bottom:28px">
      <tr><td align="center">
        <a href="${frontendUrl}/dashboard"
           style="display:inline-block;background:#5B4CF5;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:15px 44px;border-radius:10px;letter-spacing:-0.1px">
          Open your workspace →
        </a>
      </td></tr>
    </table>

    <!-- Billing note -->
    <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="margin-bottom:28px">
      <tr><td style="background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.07);border-radius:10px;padding:14px 20px;text-align:center">
        <p style="margin:0 0 4px;font-size:12.5px;color:rgba(255,255,255,0.38)">
          Billed at <strong style="color:rgba(255,255,255,0.58)">₹1,799 / month</strong> &nbsp;·&nbsp; Cancel anytime from Profile &rarr; Billing
        </p>
        <p style="margin:0;font-size:12px;color:rgba(255,255,255,0.28)">Questions about your subscription? Reply to this email.</p>
      </td></tr>
    </table>

    <!-- Signature -->
    <table width="100%" cellpadding="0" cellspacing="0" role="presentation">
      <tr><td style="border-top:1px solid rgba(255,255,255,0.07);padding-top:20px">
        <p style="margin:0 0 3px;font-size:13.5px;font-weight:600;color:rgba(255,255,255,0.72)">Sai Mohan</p>
        <p style="margin:0;font-size:12.5px;color:rgba(255,255,255,0.28)">Founder, ProdAI &nbsp;·&nbsp; Genuinely stoked to have you on Pro &#x1F680;</p>
      </td></tr>
    </table>

  </td></tr>

  <!-- Footer -->
  <tr><td style="padding:20px 0 0;text-align:center">
    <p style="margin:0;font-size:11.5px;color:rgba(255,255,255,0.18)">
      ProdAI &nbsp;·&nbsp; <a href="${frontendUrl}" style="color:rgba(255,255,255,0.18);text-decoration:none">tryprodai.com</a>
    </p>
  </td></tr>

</table>
</td></tr>
</table>
</body>
</html>`;

  await transporter.sendMail({
    from: `"Sai Mohan at ProdAI" <${from}>`,
    to,
    subject: "You're now on Pro — all features unlocked",
    html,
    text: `Welcome to Pro!\n\nYour payment is confirmed. Here's everything that's now unlocked:\n\n- Unlimited feedback & analyses\n- Push tickets directly to Jira\n- Roadmap export & sharing\n- Full AI-inferred KPIs in PRD\n- Dev handoff documents\n- Outcome & KPI tracking\n- Shareable analysis links\n- Unlimited Ask AI (500/mo soft cap)\n\nOpen your workspace: ${frontendUrl}/dashboard\n\nBilled at ₹1,799/month — cancel anytime from Profile → Billing.\nQuestions about your subscription? Just reply to this email.\n\n— Sai Mohan, Founder, ProdAI`,
  });
}

// ── Password reset ────────────────────────────────────────────────────────────

export async function sendPasswordResetEmail(to: string, token: string): Promise<void> {
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
  const resetUrl = `${frontendUrl}/reset-password?token=${token}`;
  const transporter = createTransporter();

  if (!transporter) {
    console.log(`[EMAIL] SMTP not configured. Reset URL for ${to}: ${resetUrl}`);
    return;
  }

  const from = process.env.SMTP_FROM || process.env.SMTP_USER;

  await transporter.sendMail({
    from: `"ProdAI" <${from}>`,
    to,
    subject: 'Reset your ProdAI password',
    html: `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#f0f0f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif">
<table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background:#f0f0f5;padding:40px 16px">
<tr><td align="center">
<table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="max-width:480px">
  <tr><td style="background:#5B4CF5;border-radius:16px 16px 0 0;padding:28px 36px">
    <p style="margin:0;font-size:11px;font-weight:700;letter-spacing:0.16em;color:rgba(255,255,255,0.6);text-transform:uppercase">ProdAI</p>
  </td></tr>
  <tr><td style="background:#ffffff;padding:32px 36px 36px;border:1px solid #e5e7eb;border-top:none;border-radius:0 0 16px 16px">
    <h2 style="margin:0 0 12px;font-size:20px;font-weight:700;color:#111827">Reset your password</h2>
    <p style="margin:0 0 24px;font-size:14px;color:#6b7280;line-height:1.7">
      We received a request to reset the password for your ProdAI account.
      Click the button below — the link expires in <strong>1 hour</strong>.
    </p>
    <table cellpadding="0" cellspacing="0" role="presentation" style="margin-bottom:24px">
      <tr><td>
        <a href="${resetUrl}" style="display:inline-block;background:#5B4CF5;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:13px 28px;border-radius:9px">
          Reset password
        </a>
      </td></tr>
    </table>
    <p style="margin:0 0 12px;font-size:13px;color:#9ca3af;line-height:1.6">
      If you didn't request this, you can safely ignore this email. Your password won't change.
    </p>
    <p style="margin:0;font-size:11.5px;color:#d1d5db;word-break:break-all">
      Or copy: ${resetUrl}
    </p>
  </td></tr>
  <tr><td style="padding:16px 0 0;text-align:center">
    <p style="margin:0;font-size:11.5px;color:#9ca3af">ProdAI &nbsp;·&nbsp; <a href="${frontendUrl}" style="color:#9ca3af;text-decoration:none">tryprodai.com</a></p>
  </td></tr>
</table>
</td></tr>
</table>
</body>
</html>`,
    text: `Reset your ProdAI password\n\nClick the link below to set a new password (expires in 1 hour):\n${resetUrl}\n\nIf you didn't request this, ignore this email.`,
  });
}
