-- HomeFin SOS independente: chegada estimada ao destino (opcional).
-- Executar depois de homefin-sos-trip-route.sql.
begin;

alter table public.homefin_sos_trips
 add column if not exists destination_lat double precision check (destination_lat between -90 and 90),
 add column if not exists destination_lng double precision check (destination_lng between -180 and 180),
 add column if not exists arrival_candidate_at timestamptz,
 add column if not exists arrived_at timestamptz;

create or replace function public.homefin_sos_detect_trip_arrival()
returns trigger language plpgsql set search_path=pg_catalog,public as $$
declare
 hav double precision;
 distance_to_destination double precision;
begin
 -- Ao acabar a viagem, apaga também o destino e a amostra candidata.
 if new.ended_at is not null or new.expires_at <= now() then
   new.destination_lat := null;
   new.destination_lng := null;
   new.arrival_candidate_at := null;
   return new;
 end if;
 if new.destination_lat is null or new.destination_lng is null then
   new.arrival_candidate_at := null;
   return new;
 end if;
 if new.updated_at is null or (old.updated_at is not null and new.updated_at <= old.updated_at) then
   return new;
 end if;

 -- Uma amostra imprecisa ou em movimento reinicia a permanência.
 if new.latitude is null or new.longitude is null or new.accuracy is null or
    not (new.latitude between -90 and 90 and new.longitude between -180 and 180 and new.accuracy between 0 and 50)
    or (new.speed is not null and not (new.speed between 0 and 3)) then
   new.arrival_candidate_at := null;
   return new;
 end if;

 hav := power(sin(radians(new.latitude-new.destination_lat)/2),2)
     + cos(radians(new.destination_lat))*cos(radians(new.latitude))
       * power(sin(radians(new.longitude-new.destination_lng)/2),2);
 distance_to_destination := 12742000 * asin(sqrt(least(1::double precision,greatest(0::double precision,hav))));
 -- A margem de erro do GPS também precisa caber dentro do raio de 150 m.
 if distance_to_destination + new.accuracy > 150 then
   new.arrival_candidate_at := null;
   return new;
 end if;

 if old.arrival_candidate_at is null or old.updated_at is null
    or new.updated_at - old.updated_at > interval '25 seconds' then
   new.arrival_candidate_at := new.updated_at;
 elsif new.updated_at - old.arrival_candidate_at >= interval '30 seconds' then
   -- O trigger de histórico, executado depois deste, apaga GPS e percurso.
   new.arrived_at := new.updated_at;
   new.ended_at := new.updated_at;
   new.destination_lat := null;
   new.destination_lng := null;
   new.arrival_candidate_at := null;
 end if;
 return new;
end;
$$;
revoke all on function public.homefin_sos_detect_trip_arrival() from public,anon,authenticated;
drop trigger if exists homefin_sos_arrival_trigger on public.homefin_sos_trips;
create trigger homefin_sos_arrival_trigger before update on public.homefin_sos_trips
 for each row execute function public.homefin_sos_detect_trip_arrival();

-- Mantém o cron anterior; inclui também destinos sem coordenadas recebidas.
create or replace function public.homefin_sos_purge_expired_trip_routes()
returns void language sql set search_path=pg_catalog,public as $$
 update public.homefin_sos_trips t set ended_at=coalesce(t.ended_at,now())
 where (t.ended_at is not null or t.expires_at<=now()
   or exists(select 1 from public.homefin_sos_account_devices d where d.id=t.device_id and d.revoked_at is not null)
   or exists(select 1 from public.homefin_sos_accounts a where a.id=t.account_id and not a.enabled))
 and (t.ended_at is null or t.latitude is not null or t.longitude is not null
   or t.route_points <> '[]'::jsonb or t.distance_m <> 0
   or t.destination_lat is not null or t.destination_lng is not null or t.arrival_candidate_at is not null);
$$;
revoke all on function public.homefin_sos_purge_expired_trip_routes() from public,anon,authenticated;
notify pgrst,'reload schema';
commit;
