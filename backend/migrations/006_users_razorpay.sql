-- Razorpay subscription ID for plan management and cancellation
alter table users add column if not exists razorpay_subscription_id text;
