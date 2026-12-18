-- HomeFin SOS independente: bateria opcional durante viagens.
-- Executar após os scripts de trajeto e chegada automática.
begin;
alter table public.homefin_sos_trips
 add column if not exists battery_enabled boolean not null default false,
 add column if not exists battery_level smallint check (battery_level between 0 and 100),
 add column if not exists battery_charging boolean,
 add column if not exists battery_updated_at timestamptz;

create or replace function public.homefin_sos_clear_trip_battery()
returns trigger language plpgsql set search_path=pg_catalog,public as $$
begin
 -- Executa depois dos triggers de chegada e percurso.
 if new.ended_at is not null or new.expires_at<=now() then
   new.battery_enabled:=false;
 end if;
 if not new.battery_enabled then
   new.battery_level:=null;
   new.battery_charging:=null;
   new.battery_updated_at:=null;
 end if;
 return new;
end;
$$;
revoke all on function public.homefin_sos_clear_trip_battery() from public,anon,authenticated;
drop trigger if exists homefin_sos_z_clear_trip_battery on public.homefin_sos_trips;
create trigger homefin_sos_z_clear_trip_battery before update on public.homefin_sos_trips
 for each row execute function public.homefin_sos_clear_trip_battery();

-- O cron já existente também encerra viagens expiradas ou revogadas.
create or replace function public.homefin_sos_purge_expired_trip_routes()
returns void language sql set search_path=pg_catalog,public as $$
 update public.homefin_sos_trips t set ended_at=coalesce(t.ended_at,now())
 where (t.ended_at is not null or t.expires_at<=now()
   or exists(select 1 from public.homefin_sos_account_devices d where d.id=t.device_id and d.revoked_at is not null)
   or exists(select 1 from public.homefin_sos_accounts a where a.id=t.account_id and not a.enabled))
 and (t.ended_at is null or t.latitude is not null or t.longitude is not null
   or t.route_points <> '[]'::jsonb or t.distance_m <> 0
   or t.destination_lat is not null or t.destination_lng is not null or t.arrival_candidate_at is not null
   or t.battery_enabled or t.battery_level is not null or t.battery_updated_at is not null or t.battery_charging is not null);
$$;
revoke all on function public.homefin_sos_purge_expired_trip_routes() from public,anon,authenticated;
select public.homefin_sos_purge_expired_trip_routes();
notify pgrst,'reload schema';
commit;
