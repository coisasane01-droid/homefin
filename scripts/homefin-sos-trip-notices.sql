-- HomeFin SOS independente: avisos de viagem SOMENTE EM TESTE.
-- Não envia SMS, WhatsApp, push ou chamadas.
begin;
create extension if not exists pg_cron;
alter table public.homefin_sos_trips
 add column if not exists notify_trip boolean not null default false;

create table if not exists public.homefin_sos_trip_test_notices (
 id uuid primary key default gen_random_uuid(),
 trip_id uuid not null references public.homefin_sos_trips(id) on delete cascade,
 account_id uuid not null references public.homefin_sos_accounts(id) on delete cascade,
 device_id uuid not null references public.homefin_sos_account_devices(id) on delete cascade,
 kind text not null check (kind in ('started','arrived','ended','expired')),
 authorized_count integer not null check (authorized_count>=0),
 created_at timestamptz not null default now(),
 unique(trip_id,kind)
);
alter table public.homefin_sos_trip_test_notices enable row level security;
revoke all on public.homefin_sos_trip_test_notices from public,anon,authenticated;
grant select,insert,delete on public.homefin_sos_trip_test_notices to service_role;
create index if not exists homefin_sos_trip_notices_account_created
 on public.homefin_sos_trip_test_notices(account_id,created_at desc);

create or replace function public.homefin_sos_record_trip_test_notice()
returns trigger language plpgsql set search_path=pg_catalog,public as $$
declare
 event_kind text;
 event_at timestamptz;
 contacts integer;
begin
 if not new.notify_trip then return new; end if;
 if tg_op='INSERT' then
   event_kind:='started';event_at:=new.created_at;
 elsif old.ended_at is null and new.ended_at is not null then
   if new.arrived_at is not null then event_kind:='arrived';event_at:=new.arrived_at;
   elsif new.ended_at>=new.expires_at then event_kind:='expired';event_at:=new.expires_at;
   else event_kind:='ended';event_at:=new.ended_at;
   end if;
 else return new;
 end if;
 -- Revogação é interna e não gera aviso para terceiros.
 if not exists(select 1 from public.homefin_sos_accounts a where a.id=new.account_id and a.enabled)
   or not exists(select 1 from public.homefin_sos_account_devices d where d.id=new.device_id and d.account_id=new.account_id and d.revoked_at is null) then
   return new;
 end if;
 select count(*)::integer into contacts from public.homefin_sos_account_contacts c
 where c.account_id=new.account_id and c.verified_at is not null;
 insert into public.homefin_sos_trip_test_notices(trip_id,account_id,device_id,kind,created_at,authorized_count)
 values(new.id,new.account_id,new.device_id,event_kind,event_at,contacts)
 on conflict(trip_id,kind) do nothing;
 return new;
exception when others then
 -- Um erro no aviso nunca deve impedir o encerramento do compartilhamento.
 raise warning 'HomeFin SOS: aviso de teste não registrado';
 return new;
end;
$$;
revoke all on function public.homefin_sos_record_trip_test_notice() from public,anon,authenticated;
drop trigger if exists homefin_sos_trip_test_notice_trigger on public.homefin_sos_trips;
create trigger homefin_sos_trip_test_notice_trigger
 after insert or update on public.homefin_sos_trips
 for each row execute function public.homefin_sos_record_trip_test_notice();

create or replace function public.homefin_sos_purge_trip_test_notices()
returns void language sql set search_path=pg_catalog,public as $$
 delete from public.homefin_sos_trip_test_notices n
 where n.created_at<now()-interval '7 days'
 or exists(select 1 from public.homefin_sos_account_devices d where d.id=n.device_id and d.revoked_at is not null)
 or exists(select 1 from public.homefin_sos_accounts a where a.id=n.account_id and not a.enabled);
$$;
revoke all on function public.homefin_sos_purge_trip_test_notices() from public,anon,authenticated;
select cron.schedule('homefin-sos-purge-trip-test-notices','15 * * * *','select public.homefin_sos_purge_trip_test_notices()');
notify pgrst,'reload schema';
commit;
