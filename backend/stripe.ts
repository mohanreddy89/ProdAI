import express, { Request, Response, Router } from 'express';
import Stripe from 'stripe';
import { supabase } from './supabase';
import { authenticateToken, AuthRequest } from './middleware';
import { log } from './logger';
import { sendProWelcomeEmail } from './email';

const router: Router = express.Router();

function stripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error('STRIPE_SECRET_KEY not configured');
  return new Stripe(key, { apiVersion: '2026-04-22.dahlia' });
}

const PRICE_ID      = () => process.env.STRIPE_PRICE_ID      ?? '';
const FRONTEND_URL  = () => process.env.FRONTEND_URL         || 'http://localhost:3000';
const WEBHOOK_SECRET = () => process.env.STRIPE_WEBHOOK_SECRET ?? '';

// ── POST /api/stripe/create-checkout-session ─────────────────────────────────
router.post('/create-checkout-session', authenticateToken, async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  try {
    const priceId = PRICE_ID();
    if (!priceId) {
      return res.status(503).json({ error: 'Stripe price not configured. Set STRIPE_PRICE_ID in backend .env.local' });
    }

    const { data: user } = await supabase.from('users').select('email, stripe_customer_id, plan').eq('id', userId).single();
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (user.plan === 'pro') return res.status(400).json({ error: 'Already on Pro plan' });

    const s = stripe();

    // Find or create Stripe customer
    let customerId: string = user.stripe_customer_id ?? '';
    if (!customerId) {
      const customer = await s.customers.create({
        email: user.email,
        metadata: { userId },
      });
      customerId = customer.id;
      await supabase.from('users').update({ stripe_customer_id: customerId }).eq('id', userId);
    }

    const session = await s.checkout.sessions.create({
      customer: customerId,
      mode: 'subscription',
      payment_method_types: ['card'],
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${FRONTEND_URL()}/upgrade/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url:  `${FRONTEND_URL()}/dashboard`,
      metadata: { userId },
      subscription_data: { metadata: { userId } },
      allow_promotion_codes: true,
    });

    log('INFO', 'stripe_checkout_created', { userId, sessionId: session.id });
    return res.json({ url: session.url });
  } catch (err: any) {
    log('ERROR', 'stripe_checkout_error', { userId, error: err.message });
    return res.status(500).json({ error: err.message || 'Failed to create checkout session' });
  }
});

// ── POST /api/stripe/portal ───────────────────────────────────────────────────
// Let Pro users manage / cancel their subscription via Stripe Customer Portal
router.post('/portal', authenticateToken, async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  try {
    const { data: user } = await supabase.from('users').select('stripe_customer_id').eq('id', userId).single();
    if (!user?.stripe_customer_id) {
      return res.status(400).json({ error: 'No Stripe subscription found for this account' });
    }

    const portalSession = await stripe().billingPortal.sessions.create({
      customer: user.stripe_customer_id,
      return_url: `${FRONTEND_URL()}/dashboard`,
    });

    return res.json({ url: portalSession.url });
  } catch (err: any) {
    log('ERROR', 'stripe_portal_error', { userId, error: err.message });
    return res.status(500).json({ error: err.message || 'Failed to open billing portal' });
  }
});

// ── POST /api/stripe/webhook ──────────────────────────────────────────────────
// IMPORTANT: this route is registered with express.raw() in server.ts
// so req.body is a Buffer, not a parsed object.
router.post('/webhook', async (req: Request, res: Response) => {
  const sig = req.headers['stripe-signature'] as string;
  const secret = WEBHOOK_SECRET();

  if (!secret) {
    log('ERROR', 'stripe_webhook_secret_missing', {});
    return res.status(500).json({ error: 'STRIPE_WEBHOOK_SECRET not configured' });
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let event: any;
  try {
    event = stripe().webhooks.constructEvent(req.body as Buffer, sig, secret);
  } catch (err: any) {
    log('WARN', 'stripe_webhook_sig_failed', { error: err.message });
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  try {
    switch (event.type) {

      case 'checkout.session.completed': {
        const session = event.data.object as { id: string; metadata?: Record<string, string>; customer?: string | null };
        const userId  = session.metadata?.userId;
        if (!userId) { log('WARN', 'stripe_missing_user_metadata', { sessionId: session.id }); break; }
        await supabase.from('users').update({
          plan: 'pro',
          stripe_customer_id: session.customer as string,
        }).eq('id', userId);
        log('INFO', 'stripe_upgraded_to_pro', { userId });
        const { data: upgradedUser } = await supabase.from('users').select('email').eq('id', userId).single();
        if (upgradedUser?.email) sendProWelcomeEmail(upgradedUser.email).catch(() => {});
        break;
      }

      case 'customer.subscription.deleted': {
        const sub = event.data.object as { metadata?: Record<string, string>; customer?: string | null };
        const userId = sub.metadata?.userId;
        if (userId) {
          await supabase.from('users').update({ plan: 'free' }).eq('id', userId);
          log('INFO', 'stripe_downgraded_to_free', { userId });
        } else {
          // Fallback: look up by stripe_customer_id
          const { data: user } = await supabase.from('users')
            .select('id').eq('stripe_customer_id', sub.customer as string).single();
          if (user) {
            await supabase.from('users').update({ plan: 'free' }).eq('id', user.id);
            log('INFO', 'stripe_downgraded_to_free', { userId: user.id });
          }
        }
        break;
      }

      case 'invoice.payment_failed': {
        const invoice = event.data.object as { customer?: string | null };
        log('WARN', 'stripe_payment_failed', { customerId: invoice.customer });
        // Could send a reminder email here — skipping for now
        break;
      }

      default:
        // Unhandled event — safe to ignore
        break;
    }
  } catch (err: any) {
    log('ERROR', 'stripe_webhook_handler_error', { type: event.type, error: err.message });
    return res.status(500).json({ error: 'Webhook handler failed' });
  }

  return res.json({ received: true });
});

export default router;
