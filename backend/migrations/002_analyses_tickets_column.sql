-- Add tickets column to existing analyses table
-- Run this once in your Supabase SQL editor if your database was created before this migration.
alter table analyses add column if not exists tickets text not null default '[]';
