-- Publication credits: used when the plan's monthly quota is reached.
create table if not exists public.user_credits (
  user_id    text primary key,
  balance    integer not null default 0 check (balance >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_credit_transactions (
  id          uuid primary key default gen_random_uuid(),
  user_id     text not null,
  amount      integer not null,
  type        text not null check (type in ('top_up', 'debit')),
  description text not null default '',
  post_id     uuid,
  payment_ref text not null unique,
  created_at  timestamptz not null default now()
);
create index if not exists user_credit_transactions_user_idx
  on public.user_credit_transactions (user_id, created_at desc);

-- Server only (service role bypasses RLS): no policy on purpose.
alter table public.user_credits enable row level security;
alter table public.user_credit_transactions enable row level security;

-- One movement per reference, and the balance can never go below zero.
-- Returns false when the reference was already applied.
create or replace function public.apply_credit(
  p_user_id text, p_amount integer, p_ref text, p_description text, p_post_id uuid default null
) returns boolean language plpgsql set search_path = public as $$
begin
  insert into user_credit_transactions (user_id, amount, type, description, post_id, payment_ref)
  values (p_user_id, p_amount, case when p_amount > 0 then 'top_up' else 'debit' end, p_description, p_post_id, p_ref)
  on conflict (payment_ref) do nothing;
  if not found then
    return false;
  end if;

  insert into user_credits (user_id, balance) values (p_user_id, 0) on conflict (user_id) do nothing;
  update user_credits set balance = balance + p_amount, updated_at = now() where user_id = p_user_id;
  return true;
end $$;

revoke all on function public.apply_credit(text, integer, text, text, uuid) from public, anon, authenticated;
grant execute on function public.apply_credit(text, integer, text, text, uuid) to service_role;
