-- HomeFin SOS independente: histórico temporário de viagem.
-- Execute no SQL Editor após scripts/homefin-sos-trips.sql.
-- pg_cron é necessário para remover coordenadas mesmo sem acessos ao aplicativo.
begin;
create extension if not exists pg_cron;

alter table public.homefin_sos_trips
 add column if not exists route_points jsonb not null default '[]'::jsonb,
 add column if not exists distance_m double precision not null default 0;

create or replace function public.homefin_sos_record_trip_route()
returns trigger language plpgsql set search_path = pg_catalog, public as $$
declare
 last_point jsonb;
 sample_time double precision;
 elapsed double precision;
 lat1 double precision;
 lon1 double precision;
 delta double precision;
 hav double precision;
 segment_break boolean := false;
begin
 -- Encerramento e expiração eliminam todo o GPS, inclusive o histórico.
 if new.ended_at is not null or new.expires_at <= now() then
   new.latitude := null;
   new.longitude := null;
   new.accuracy := null;
   new.speed := null;
   new.heading := null;
   new.route_points := '[]'::jsonb;
   new.distance_m := 0;
   return new;
 end if;
 new.route_points := old.route_points;
 new.distance_m := old.distance_m;
 if new.updated_at is null or (old.updated_at is not null and new.updated_at <= old.updated_at)
   or new.latitude is null or new.longitude is null or new.accuracy is null
   or not (new.latitude between -90 and 90 and new.longitude between -180 and 180
          and new.accuracy between 0 and 100) then
   return new;
 end if;

 sample_time := extract(epoch from new.updated_at);
 last_point := old.route_points -> -1;
 if last_point is not null then
   elapsed := sample_time - (last_point->>2)::double precision;
   -- Uma amostra a cada 15 segundos: no máximo 961 em quatro horas.
   if elapsed < 15 or jsonb_array_length(old.route_points) >= 1000 then return new; end if;
   lat1 := (last_point->>0)::double precision;
   lon1 := (last_point->>1)::double precision;
   hav := power(sin(radians(new.latitude-lat1)/2),2)
       + cos(radians(lat1))*cos(radians(new.latitude))*power(sin(radians(new.longitude-lon1)/2),2);
   delta := 12742000 * asin(sqrt(least(1::double precision,greatest(0::double precision,hav))));
   -- Não estimar deslocamento quando há lacuna ou salto de GPS incompatível.
   if elapsed > 45 or delta/elapsed > 80 then
     segment_break := true;
   elsif delta < greatest(12::double precision, new.accuracy/2) then
     -- Evita acumular pequenas oscilações de GPS quando parado.
     -- Mantém a âncora anterior e atualiza somente o horário.
     new.route_points := old.route_points || jsonb_build_array(jsonb_build_array(lat1,lon1,sample_time,false));
     return new;
   else
     new.distance_m := old.distance_m + delta;
   end if;
 end if;
 new.route_points := old.route_points || jsonb_build_array(jsonb_build_array(new.latitude,new.longitude,sample_time,segment_break));
 return new;
end;
$$;
revoke all on function public.homefin_sos_record_trip_route() from public, anon, authenticated;
drop trigger if exists homefin_sos_record_trip_route_trigger on public.homefin_sos_trips;
create trigger homefin_sos_record_trip_route_trigger
 before update on public.homefin_sos_trips
 for each row execute function public.homefin_sos_record_trip_route();

create or replace function public.homefin_sos_purge_expired_trip_routes()
returns void language sql set search_path = pg_catalog, public as $$
 update public.homefin_sos_trips t
 set ended_at = coalesce(t.ended_at,now())
 where (t.ended_at is not null or t.expires_at <= now()
    or exists (select 1 from public.homefin_sos_account_devices d where d.id=t.device_id and d.revoked_at is not null)
    or exists (select 1 from public.homefin_sos_accounts a where a.id=t.account_id and not a.enabled))
 and (t.ended_at is null or t.latitude is not null or t.longitude is not null
      or t.route_points <> '[]'::jsonb or t.distance_m <> 0);
$$;
revoke all on function public.homefin_sos_purge_expired_trip_routes() from public, anon, authenticated;

-- O trabalho é recriado/atualizado pelo mesmo nome se a migração for repetida.
select cron.schedule('homefin-sos-purge-trip-routes','* * * * *',
 'select public.homefin_sos_purge_expired_trip_routes()');
select public.homefin_sos_purge_expired_trip_routes();
commit;
