import { createHmac, timingSafeEqual } from 'crypto';
import express, { Request, Response, Router } from 'express';
import { supabase } from './supabase';
import { authenticateToken, AuthRequest } from './middleware';
import { log } from './logger';
import { sendProWelcomeEmail } from './email';

const router: Router = express.Router();

const RZP_API = 'https://api.razorpay.com/v1';

function rzpAuth(): string {
  const keyId     = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) throw new Error('RAZORPAY_KEY_ID or RAZORPAY_KEY_SECRET not configured');
  return 'Basic ' + Buffer.from(`${keyId}:${keySecret}`).toString('base64');
}

const PLAN_ID        = () => process.env.RAZORPAY_PLAN_ID        ?? '';
const KEY_ID         = () => process.env.RAZORPAY_KEY_ID         ?? '';
const WEBHOOK_SECRET = () => process.env.RAZORPAY_WEBHOOK_SECRET  ?? '';

// ── POST /api/payments/subscription ─────────────────────────────────────────
// Creates a Razorpay subscription and returns { subscriptionId, keyId } to
// the frontend so it can open the Razorpay checkout modal directly.
router.post('/subscription', authenticateToken, async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  try {
    if (!PLAN_ID() || !KEY_ID()) {
      return res.status(503).json({ error: 'Payments not configured. Set RAZORPAY_PLAN_ID and RAZORPAY_KEY_ID in backend .env.local' });
    }

    const { data: user } = await supabase
      .from('users').select('email, plan').eq('id', userId).single();
    if (!user)             return res.status(404).json({ error: 'User not found' });
    if (user.plan === 'pro') return res.status(400).json({ error: 'Already on Pro plan' });

    const resp = await fetch(`${RZP_API}/subscriptions`, {
      method: 'POST',
      headers: { Authorization: rzpAuth(), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        plan_id:         PLAN_ID(),
        total_count:     120,        // 10 years — effectively unlimited recurring
        quantity:        1,
        customer_notify: 1,          // Razorpay sends payment receipts/invoices
        notes:           { user_id: userId, email: user.email },
      }),
    });

    if (!resp.ok) {
      const err = await resp.text();
      log('ERROR', 'rzp_subscription_create_error', { userId, status: resp.status, err });
      return res.status(502).json({ error: 'Failed to create subscription with Razorpay' });
    }

    const data: any       = await resp.json();
    const subscriptionId: string = data?.id;
    if (!subscriptionId) return res.status(502).json({ error: 'No subscription ID returned from Razorpay' });

    // Store for later cancellation lookup
    await supabase.from('users').update({ razorpay_subscription_id: subscriptionId }).eq('id', userId);

    log('INFO', 'rzp_subscription_created', { userId, subscriptionId });
    return res.json({ subscriptionId, keyId: KEY_ID() });
  } catch (err: any) {
    log('ERROR', 'rzp_subscription_error', { userId, error: err.message });
    return res.status(500).json({ error: err.message || 'Failed to create subscription' });
  }
});

// ── POST /api/payments/verify ────────────────────────────────────────────────
// Verifies Razorpay payment signature after frontend checkout completes.
// On success: upgrades user plan to pro in DB.
router.post('/verify', authenticateToken, async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  try {
    const { razorpay_payment_id, razorpay_subscription_id, razorpay_signature } = req.body;
    if (!razorpay_payment_id || !razorpay_subscription_id || !razorpay_signature) {
      return res.status(400).json({ error: 'Missing payment verification fields' });
    }

    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keySecret) return res.status(500).json({ error: 'RAZORPAY_KEY_SECRET not configured' });

    const body    = `${razorpay_payment_id}|${razorpay_subscription_id}`;
    const digest  = createHmac('sha256', keySecret).update(body).digest('hex');
    const trusted = Buffer.from(digest,             'utf8');
    const given   = Buffer.from(razorpay_signature, 'utf8');

    if (trusted.length !== given.length || !timingSafeEqual(trusted, given)) {
      log('WARN', 'rzp_payment_sig_failed', { userId });
      return res.status(400).json({ error: 'Payment signature verification failed' });
    }

    await supabase.from('users').update({ plan: 'pro' }).eq('id', userId);
    log('INFO', 'rzp_upgraded_to_pro', { userId, razorpay_payment_id });

    const { data: u } = await supabase.from('users').select('email').eq('id', userId).single();
    if (u?.email) sendProWelcomeEmail(u.email).catch((err) => console.error('[EMAIL] Pro welcome email failed:', err?.message));

    return res.json({ success: true });
  } catch (err: any) {
    log('ERROR', 'rzp_verify_error', { userId, error: err.message });
    return res.status(500).json({ error: err.message || 'Verification failed' });
  }
});

// ── POST /api/payments/cancel ────────────────────────────────────────────────
// Cancels subscription at end of current billing cycle.
router.post('/cancel', authenticateToken, async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  try {
    const { data: user } = await supabase
      .from('users').select('razorpay_subscription_id').eq('id', userId).single();
    if (!user?.razorpay_subscription_id) {
      return res.status(400).json({ error: 'No active subscription found' });
    }

    const resp = await fetch(`${RZP_API}/subscriptions/${user.razorpay_subscription_id}/cancel`, {
      method: 'POST',
      headers: { Authorization: rzpAuth(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ cancel_at_cycle_end: 1 }),
    });

    if (!resp.ok) {
      const err = await resp.text();
      log('ERROR', 'rzp_cancel_error', { userId, err });
      return res.status(502).json({ error: 'Failed to cancel subscription' });
    }

    log('INFO', 'rzp_cancel_requested', { userId });
    return res.json({ message: 'Subscription will be cancelled at the end of your current billing period. Your Pro access continues until then.' });
  } catch (err: any) {
    log('ERROR', 'rzp_cancel_error', { userId, error: err.message });
    return res.status(500).json({ error: err.message || 'Failed to cancel subscription' });
  }
});

// ── POST /api/payments/webhook ───────────────────────────────────────────────
// Razorpay webhook — registered with express.raw() in server.ts
router.post('/webhook', async (req: Request, res: Response) => {
  const signature = req.headers['x-razorpay-signature'] as string | undefined;
  const secret    = WEBHOOK_SECRET();

  if (!secret) {
    log('ERROR', 'rzp_webhook_secret_missing', {});
    return res.status(500).json({ error: 'RAZORPAY_WEBHOOK_SECRET not configured' });
  }
  if (!signature) return res.status(400).send('Missing X-Razorpay-Signature header');

  try {
    const rawBody = req.body as Buffer;
    const digest  = createHmac('sha256', secret).update(rawBody).digest('hex');
    const trusted = Buffer.from(digest,    'utf8');
    const given   = Buffer.from(signature, 'utf8');
    if (trusted.length !== given.length || !timingSafeEqual(trusted, given)) {
      log('WARN', 'rzp_webhook_sig_failed', {});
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

  const eventName: string         = payload?.event ?? '';
  const subEntity: any            = payload?.payload?.subscription?.entity ?? {};
  const subId: string             = subEntity?.id ?? '';
  const notes: any                = subEntity?.notes ?? {};
  const userId: string | undefined = notes?.user_id;

  log('INFO', 'rzp_webhook_received', { eventName, userId, subId });

  async function resolveUserId(): Promise<string | undefined> {
    if (userId) return userId;
    if (!subId) return undefined;
    const { data } = await supabase.from('users').select('id').eq('razorpay_subscription_id', subId).single();
    return data?.id;
  }

  try {
    switch (eventName) {
      case 'subscription.activated':
      case 'subscription.charged': {
        const uid = await resolveUserId();
        if (uid) {
          await supabase.from('users').update({ plan: 'pro' }).eq('id', uid);
          log('INFO', 'rzp_webhook_upgraded_pro', { userId: uid, eventName });
        }
        break;
      }

      case 'subscription.cancelled':
      case 'subscription.completed':
      case 'subscription.halted': {
        const uid = await resolveUserId();
        if (uid) {
          await supabase.from('users').update({ plan: 'free' }).eq('id', uid);
          log('INFO', 'rzp_webhook_downgraded_free', { userId: uid, eventName });
        }
        break;
      }

      case 'payment.failed': {
        const paymentId = payload?.payload?.payment?.entity?.id;
        log('WARN', 'rzp_payment_failed', { paymentId, subId });
        break;
      }

      default:
        break;
    }
  } catch (err: any) {
    log('ERROR', 'rzp_webhook_handler_error', { eventName, error: err.message });
    return res.status(500).json({ error: 'Webhook handler failed' });
  }

  return res.json({ received: true });
});

// ── POST /api/payments/order ─────────────────────────────────────────────────
// Creates a one-time Razorpay order (used when recurring payments not yet enabled).
router.post('/order', authenticateToken, async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  try {
    if (!KEY_ID()) {
      return res.status(503).json({ error: 'Payments not configured. Set RAZORPAY_KEY_ID in backend env.' });
    }

    const { data: user } = await supabase
      .from('users').select('email, plan').eq('id', userId).single();
    if (!user)              return res.status(404).json({ error: 'User not found' });
    if (user.plan === 'pro') return res.status(400).json({ error: 'Already on Pro plan' });

    const resp = await fetch(`${RZP_API}/orders`, {
      method: 'POST',
      headers: { Authorization: rzpAuth(), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amount:   179900, // ₹1,799 in paise
        currency: 'INR',
        notes:    { user_id: userId, email: user.email },
      }),
    });

    if (!resp.ok) {
      const err = await resp.text();
      log('ERROR', 'rzp_order_create_error', { userId, status: resp.status, err });
      return res.status(502).json({ error: 'Failed to create order with Razorpay' });
    }

    const data: any = await resp.json();
    const orderId: string = data?.id;
    if (!orderId) return res.status(502).json({ error: 'No order ID returned from Razorpay' });

    log('INFO', 'rzp_order_created', { userId, orderId });
    return res.json({ orderId, keyId: KEY_ID() });
  } catch (err: any) {
    log('ERROR', 'rzp_order_error', { userId, error: err.message });
    return res.status(500).json({ error: err.message || 'Failed to create order' });
  }
});

// ── POST /api/payments/verify-order ─────────────────────────────────────────
// Verifies a one-time order payment and upgrades the user to Pro.
router.post('/verify-order', authenticateToken, async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  try {
    const { razorpay_payment_id, razorpay_order_id, razorpay_signature } = req.body;
    if (!razorpay_payment_id || !razorpay_order_id || !razorpay_signature) {
      return res.status(400).json({ error: 'Missing payment verification fields' });
    }

    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keySecret) return res.status(500).json({ error: 'RAZORPAY_KEY_SECRET not configured' });

    const body    = `${razorpay_order_id}|${razorpay_payment_id}`;
    const digest  = createHmac('sha256', keySecret).update(body).digest('hex');
    const trusted = Buffer.from(digest,             'utf8');
    const given   = Buffer.from(razorpay_signature, 'utf8');

    if (trusted.length !== given.length || !timingSafeEqual(trusted, given)) {
      log('WARN', 'rzp_order_sig_failed', { userId });
      return res.status(400).json({ error: 'Payment signature verification failed' });
    }

    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    await supabase.from('users').update({ plan: 'pro', pro_expires_at: expiresAt }).eq('id', userId);
    log('INFO', 'rzp_order_upgraded_to_pro', { userId, razorpay_payment_id, expiresAt });

    const { data: u } = await supabase.from('users').select('email').eq('id', userId).single();
    if (u?.email) sendProWelcomeEmail(u.email).catch((err) => console.error('[EMAIL] Pro welcome email failed:', err?.message));

    return res.json({ success: true });
  } catch (err: any) {
    log('ERROR', 'rzp_verify_order_error', { userId, error: err.message });
    return res.status(500).json({ error: err.message || 'Verification failed' });
  }
});

export default router;
