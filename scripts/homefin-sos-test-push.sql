-- HomeFin SOS independente: inscrição Push isolada e teste para o próprio aparelho.
begin;
create extension if not exists pg_cron;
create table if not exists public.homefin_sos_test_push_subscriptions (
 device_id uuid primary key references public.homefin_sos_account_devices(id) on delete cascade,
 account_id uuid not null references public.homefin_sos_accounts(id) on delete cascade,
 kind text check(kind in ('web','android')),
 subscription jsonb,
 subscription_hash text unique,
 enabled boolean not null default false,
 updated_at timestamptz not null default now(),
 last_test_at timestamptz,
 check(not enabled or (kind is not null and subscription is not null and subscription_hash is not null))
);
alter table public.homefin_sos_test_push_subscriptions enable row level security;
revoke all on public.homefin_sos_test_push_subscriptions from public,anon,authenticated;
grant select,insert,update,delete on public.homefin_sos_test_push_subscriptions to service_role;

create or replace function public.homefin_sos_register_test_push(
 p_device_id uuid,p_account_id uuid,p_kind text,p_subscription jsonb,p_subscription_hash text)
returns setof public.homefin_sos_test_push_subscriptions
language sql set search_path=pg_catalog,public as $$
 insert into public.homefin_sos_test_push_subscriptions
 (device_id,account_id,kind,subscription,subscription_hash,enabled,updated_at)
 values(p_device_id,p_account_id,p_kind,p_subscription,p_subscription_hash,true,now())
 on conflict(device_id) do update set
 kind=excluded.kind,subscription=excluded.subscription,subscription_hash=excluded.subscription_hash,
 enabled=true,updated_at=now()
 where homefin_sos_test_push_subscriptions.account_id=excluded.account_id
 returning *;
$$;
revoke all on function public.homefin_sos_register_test_push(uuid,uuid,text,jsonb,text) from public,anon,authenticated;
grant execute on function public.homefin_sos_register_test_push(uuid,uuid,text,jsonb,text) to service_role;

-- Limite atômico de um teste manual por minuto, inclusive depois de reativar.
create or replace function public.homefin_sos_claim_test_push(p_device_id uuid,p_account_id uuid)
returns setof public.homefin_sos_test_push_subscriptions
language sql set search_path=pg_catalog,public as $$
 update public.homefin_sos_test_push_subscriptions s set last_test_at=now()
 where s.device_id=p_device_id and s.account_id=p_account_id and s.enabled
 and (s.last_test_at is null or s.last_test_at<=now()-interval '1 minute')
 and exists(select 1 from public.homefin_sos_account_devices d where d.id=s.device_id and d.account_id=s.account_id and d.revoked_at is null)
 and exists(select 1 from public.homefin_sos_accounts a where a.id=s.account_id and a.enabled)
 returning s.*;
$$;
revoke all on function public.homefin_sos_claim_test_push(uuid,uuid) from public,anon,authenticated;
grant execute on function public.homefin_sos_claim_test_push(uuid,uuid) to service_role;

-- Remove inscrições de aparelhos desativados; dados privados ficam somente no servidor.
create or replace function public.homefin_sos_purge_test_push()
returns void language sql set search_path=pg_catalog,public as $$
 update public.homefin_sos_test_push_subscriptions s
 set enabled=false,subscription=null,subscription_hash=null,updated_at=now()
 where enabled and (
 exists(select 1 from public.homefin_sos_account_devices d where d.id=s.device_id and d.revoked_at is not null)
 or exists(select 1 from public.homefin_sos_accounts a where a.id=s.account_id and not a.enabled));
$$;
revoke all on function public.homefin_sos_purge_test_push() from public,anon,authenticated;
select cron.schedule('homefin-sos-purge-test-push','* * * * *','select public.homefin_sos_purge_test_push()');
notify pgrst,'reload schema';
commit;
