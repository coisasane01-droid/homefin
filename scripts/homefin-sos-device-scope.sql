ALTER TABLE public.homefin_sos_devices ADD COLUMN IF NOT EXISTS standalone_enabled boolean NOT NULL DEFAULT false;
CREATE OR REPLACE FUNCTION public.homefin_activate_sos_device(p_code_hash text,p_secret_hash text)
RETURNS TABLE(device_id uuid,family_id text,device_name text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE enrollment public.homefin_sos_enrollment%ROWTYPE;
DECLARE new_id uuid;
BEGIN
 UPDATE public.homefin_sos_enrollment e SET consumed_at=now()
 WHERE e.code_hash=p_code_hash AND e.consumed_at IS NULL AND e.expires_at>now()
 RETURNING e.* INTO enrollment;
 IF NOT FOUND THEN RETURN; END IF;
 INSERT INTO public.homefin_sos_devices(family_id,name,secret_hash,standalone_enabled)
 VALUES(enrollment.family_id,enrollment.device_name,p_secret_hash,true)
 RETURNING id INTO new_id;
 RETURN QUERY SELECT new_id,enrollment.family_id,enrollment.device_name;
END;
$$;
REVOKE ALL ON FUNCTION public.homefin_activate_sos_device(text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.homefin_activate_sos_device(text,text) TO service_role;
