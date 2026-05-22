-- Lemon Squeezy subscription columns (replaces stripe_customer_id for payments)
alter table users add column if not exists ls_customer_id     text;
alter table users add column if not exists ls_subscription_id text;
