import { createHmac, timingSafeEqual } from 'crypto';
import express, { Request, Response, Router } from 'express';
import { supabase } from './supabase';
import { authenticateToken, AuthRequest } from './middleware';
import { log } from './logger';
import { sendProWelcomeEmail } from './email';

const router: Router = express.Router();

const LS_API = 'https://api.lemonsqueezy.com/v1';

function lsHeaders() {
  const key = process.env.LEMONSQUEEZY_API_KEY;
  if (!key) throw new Error('LEMONSQUEEZY_API_KEY not configured');
  return {
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/vnd.api+json',
    Accept: 'application/vnd.api+json',
  };
}

const STORE_ID      = () => process.env.LEMONSQUEEZY_STORE_ID      ?? '';
const VARIANT_ID    = () => process.env.LEMONSQUEEZY_VARIANT_ID    ?? '';
const FRONTEND_URL  = () => process.env.FRONTEND_URL               || 'http://localhost:3000';
const WEBHOOK_SECRET = () => process.env.LEMONSQUEEZY_WEBHOOK_SECRET ?? '';

// ── POST /api/payments/checkout ───────────────────────────────────────────────
router.post('/checkout', authenticateToken, async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  try {
    if (!STORE_ID() || !VARIANT_ID()) {
      return res.status(503).json({ error: 'Payments not configured. Set LEMONSQUEEZY_STORE_ID and LEMONSQUEEZY_VARIANT_ID in backend .env.local' });
    }

    const { data: user } = await supabase.from('users').select('email, plan').eq('id', userId).single();
    if (!user)             return res.status(404).json({ error: 'User not found' });
    if (user.plan === 'pro') return res.status(400).json({ error: 'Already on Pro plan' });

    const body = {
      data: {
        type: 'checkouts',
        attributes: {
          checkout_data: {
            email: user.email,
            custom: { user_id: userId },
          },
          checkout_options: {
            success_url: `${FRONTEND_URL()}/upgrade/success`,
            embed: false,
          },
          expires_at: null,
        },
        relationships: {
          store:   { data: { type: 'stores',   id: STORE_ID()   } },
          variant: { data: { type: 'variants', id: VARIANT_ID() } },
        },
      },
    };

    const resp = await fetch(`${LS_API}/checkouts`, {
      method: 'POST',
      headers: lsHeaders(),
      body: JSON.stringify(body),
    });

    if (!resp.ok) {
      const err = await resp.text();
      log('ERROR', 'ls_checkout_api_error', { userId, status: resp.status, err });
      return res.status(502).json({ error: 'Failed to create checkout session' });
    }

    const data = await resp.json() as any;
    const url  = data?.data?.attributes?.url as string | undefined;
    if (!url) return res.status(502).json({ error: 'No checkout URL returned from Lemon Squeezy' });

    log('INFO', 'ls_checkout_created', { userId });
    return res.json({ url });
  } catch (err: any) {
    log('ERROR', 'ls_checkout_error', { userId, error: err.message });
    return res.status(500).json({ error: err.message || 'Failed to create checkout' });
  }
});

// ── POST /api/payments/portal ─────────────────────────────────────────────────
router.post('/portal', authenticateToken, async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  try {
    const { data: user } = await supabase.from('users').select('ls_subscription_id').eq('id', userId).single();
    if (!user?.ls_subscription_id) {
      return res.status(400).json({ error: 'No active subscription found for this account' });
    }

    const resp = await fetch(`${LS_API}/subscriptions/${user.ls_subscription_id}`, {
      headers: lsHeaders(),
    });

    if (!resp.ok) return res.status(502).json({ error: 'Failed to fetch subscription from Lemon Squeezy' });

    const data = await resp.json() as any;
    const portalUrl = data?.data?.attributes?.urls?.customer_portal as string | undefined;
    if (!portalUrl) return res.status(502).json({ error: 'Customer portal URL not available' });

    return res.json({ url: portalUrl });
  } catch (err: any) {
    log('ERROR', 'ls_portal_error', { userId, error: err.message });
    return res.status(500).json({ error: err.message || 'Failed to open billing portal' });
  }
});

// ── POST /api/payments/webhook ────────────────────────────────────────────────
// Registered with express.raw() in server.ts — req.body is a raw Buffer
router.post('/webhook', async (req: Request, res: Response) => {
  const signature = req.headers['x-signature'] as string | undefined;
  const secret    = WEBHOOK_SECRET();

  if (!secret) {
    log('ERROR', 'ls_webhook_secret_missing', {});
    return res.status(500).json({ error: 'LEMONSQUEEZY_WEBHOOK_SECRET not configured' });
  }
  if (!signature) {
    return res.status(400).send('Missing X-Signature header');
  }

  // Verify HMAC-SHA256 signature using constant-time comparison
  try {
    const rawBody = req.body as Buffer;
    const digest  = createHmac('sha256', secret).update(rawBody).digest('hex');
    const trusted = Buffer.from(digest,    'utf8');
    const given   = Buffer.from(signature, 'utf8');
    if (trusted.length !== given.length || !timingSafeEqual(trusted, given)) {
      log('WARN', 'ls_webhook_sig_failed', {});
      return res.status(400).send('Invalid signature');
    }
  } catch {
    return res.status(400).send('Signature verification failed');
  }

  let payload: any;
  try {
    payload = JSON.parse((req.body as Buffer).toString('utf8'));
  } catch {
    return res.status(400).send('Invalid JSON payload');
  }

  const eventName: string = payload?.meta?.event_name ?? '';
  const userId: string | undefined = payload?.meta?.custom_data?.user_id;
  log('INFO', 'ls_webhook_received', { eventName, userId });

  try {
    switch (eventName) {

      case 'subscription_created': {
        if (!userId) { log('WARN', 'ls_missing_user_id', { eventName }); break; }
        const subId      = String(payload?.data?.id ?? '');
        const customerId = String(payload?.data?.attributes?.customer_id ?? '');
        await supabase.from('users').update({
          plan: 'pro',
          ls_customer_id:     customerId,
          ls_subscription_id: subId,
        }).eq('id', userId);
        log('INFO', 'ls_upgraded_to_pro', { userId, subId });
        const { data: u } = await supabase.from('users').select('email').eq('id', userId).single();
        if (u?.email) sendProWelcomeEmail(u.email).catch(() => {});
        break;
      }

      case 'subscription_cancelled':
      case 'subscription_expired': {
        const subId = String(payload?.data?.id ?? '');
        let uid = userId;
        if (!uid) {
          const { data: u } = await supabase.from('users').select('id').eq('ls_subscription_id', subId).single();
          uid = u?.id;
        }
        if (uid) {
          await supabase.from('users').update({ plan: 'free' }).eq('id', uid);
          log('INFO', 'ls_downgraded_to_free', { userId: uid, eventName });
        }
        break;
      }

      case 'subscription_resumed': {
        if (!userId) break;
        await supabase.from('users').update({ plan: 'pro' }).eq('id', userId);
        log('INFO', 'ls_reactivated_pro', { userId });
        break;
      }

      case 'subscription_payment_failed': {
        const subId = payload?.data?.id;
        log('WARN', 'ls_payment_failed', { subId });
        break;
      }

      default:
        break;
    }
  } catch (err: any) {
    log('ERROR', 'ls_webhook_handler_error', { eventName, error: err.message });
    return res.status(500).json({ error: 'Webhook handler failed' });
  }

  return res.json({ received: true });
});

export default router;
