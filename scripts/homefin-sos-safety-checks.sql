-- HomeFin SOS independente: temporizador de segurança, somente TESTE.
-- Não envia mensagens, push, chamadas nem despacha socorro.
begin;
create extension if not exists pg_cron;
create table if not exists public.homefin_sos_safety_checks (
 id uuid primary key default gen_random_uuid(),
 account_id uuid not null references public.homefin_sos_accounts(id) on delete cascade,
 device_id uuid not null references public.homefin_sos_account_devices(id) on delete cascade,
 created_at timestamptz not null default now(),
 deadline timestamptz not null,
 expires_at timestamptz not null,
 checked_at timestamptz,
 cancelled_at timestamptz,
 overdue_at timestamptz,
 token_hash text unique,
 check (deadline>created_at and deadline<=created_at+interval '120 minutes'),
 check (expires_at>deadline),
 check (checked_at is null or cancelled_at is null)
);
alter table public.homefin_sos_safety_checks enable row level security;
revoke all on public.homefin_sos_safety_checks from public,anon,authenticated;
grant select,insert,update,delete on public.homefin_sos_safety_checks to service_role;
create unique index if not exists homefin_sos_one_open_check
 on public.homefin_sos_safety_checks(device_id) where checked_at is null and cancelled_at is null;
create index if not exists homefin_sos_check_device_created
 on public.homefin_sos_safety_checks(device_id,created_at desc);
create index if not exists homefin_sos_check_due
 on public.homefin_sos_safety_checks(deadline) where checked_at is null and cancelled_at is null and overdue_at is null;
create index if not exists homefin_sos_check_expiration
 on public.homefin_sos_safety_checks(expires_at);

create or replace function public.homefin_sos_record_check_overdue()
returns trigger language plpgsql set search_path=pg_catalog,public as $$
begin
 if new.overdue_at is null and (new.checked_at>new.deadline or new.cancelled_at>new.deadline) then
   new.overdue_at:=new.deadline;
 end if;
 return new;
end;
$$;
revoke all on function public.homefin_sos_record_check_overdue() from public,anon,authenticated;
drop trigger if exists homefin_sos_check_overdue_trigger on public.homefin_sos_safety_checks;
create trigger homefin_sos_check_overdue_trigger before update on public.homefin_sos_safety_checks
 for each row execute function public.homefin_sos_record_check_overdue();

create or replace function public.homefin_sos_process_safety_checks()
returns void language plpgsql set search_path=pg_catalog,public as $$
begin
 -- Apenas registra falta de confirmação. Nenhum envio externo.
 update public.homefin_sos_safety_checks
 set overdue_at=deadline
 where checked_at is null and cancelled_at is null and overdue_at is null
  and deadline<=now() and expires_at>now();
 delete from public.homefin_sos_safety_checks c
 where c.expires_at<=now()
   or exists(select 1 from public.homefin_sos_account_devices d where d.id=c.device_id and d.revoked_at is not null)
   or exists(select 1 from public.homefin_sos_accounts a where a.id=c.account_id and not a.enabled);
end;
$$;
revoke all on function public.homefin_sos_process_safety_checks() from public,anon,authenticated;
select cron.schedule('homefin-sos-process-safety-checks','* * * * *',
 'select public.homefin_sos_process_safety_checks()');
select public.homefin_sos_process_safety_checks();
notify pgrst,'reload schema';
commit;
