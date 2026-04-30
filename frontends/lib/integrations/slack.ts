export interface SlackAlertOptions {
  channel?: string;
  severity?: 'info' | 'warning' | 'critical';
  webhookUrl?: string;
}

export interface SlackAlertResponse {
  status: 'sent' | 'error';
  message?: string;
}

const COLOR: Record<string, string> = {
  critical: '#E53E3E',
  warning:  '#DD6B20',
  info:     '#3182CE',
};

const EMOJI: Record<string, string> = {
  critical: '🚨',
  warning:  '⚠️',
  info:     'ℹ️',
};

export async function sendAlert(
  message: string,
  options: SlackAlertOptions = {}
): Promise<SlackAlertResponse> {
  const { channel = '#product-alerts', severity = 'info', webhookUrl } = options;
  const emoji   = EMOJI[severity]   ?? 'ℹ️';
  const color   = COLOR[severity]   ?? '#3182CE';
  const webhook = webhookUrl ?? process.env.NEXT_PUBLIC_SLACK_WEBHOOK_URL;

  if (!webhook) {
    console.info(`[Slack Mock] ${emoji} → ${channel}: ${message}`);
    return { status: 'sent', message: 'Mock (set NEXT_PUBLIC_SLACK_WEBHOOK_URL to send real alerts)' };
  }

  const unixTs = Math.floor(Date.now() / 1000);

  const payload = {
    channel,
    attachments: [{
      color,
      blocks: [
        {
          type: 'section',
          text: { type: 'mrkdwn', text: `${emoji} *[${severity.toUpperCase()}]* ${message}` },
        },
        {
          type: 'context',
          elements: [{
            type: 'mrkdwn',
            text: `Channel: ${channel} | Severity: ${severity} | <!date^${unixTs}^{date_short_pretty} {time}|${new Date().toISOString()}>`,
          }],
        },
      ],
    }],
  };

  try {
    const res = await fetch(webhook, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`Slack webhook ${res.status}`);
    return { status: 'sent' };
  } catch (err) {
    console.error('[Slack] sendAlert error:', err);
    return { status: 'error', message: err instanceof Error ? err.message : 'Unknown error' };
  }
}
