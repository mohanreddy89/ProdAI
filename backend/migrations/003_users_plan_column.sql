-- Add plan column to existing users table
-- Run this once in your Supabase SQL editor.
alter table users add column if not exists plan text not null default 'free';
