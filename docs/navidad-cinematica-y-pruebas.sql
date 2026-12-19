-- ============================================================
-- NAVIDAD 2026 · cinemática + cuenta de pruebas
-- Ejecutar completo en Supabase > SQL Editor (se puede repetir sin problema).
-- ============================================================

-- 1) Cuenta autorizada para pruebas (josutors2468@gmail.com)
ALTER TABLE public.christmas_secret
ADD COLUMN IF NOT EXISTS test_user_id uuid
REFERENCES auth.users(id)
ON DELETE SET NULL;

UPDATE public.christmas_secret
SET test_user_id = '6ae24c7a-5aea-4976-a33b-28e62ce92f62'
WHERE id = 1;

-- 2) Fecha oficial: sábado 19 de diciembre, 2:30 p. m. (hora de Perú)
UPDATE public.christmas_secret
SET unlock_at = '2026-12-19 14:30:00-05'
WHERE id = 1;

-- 3) El video de la cinemática viaja DENTRO del contenido secreto:
--    nadie puede verlo (ni encontrar el enlace en el código) hasta que se abra la sorpresa.
UPDATE public.christmas_secret
SET content = jsonb_set(
      COALESCE(content, '{}'::jsonb),
      '{intro_video_url}',
      to_jsonb('https://res.cloudinary.com/ddyzo0urs/video/upload/v1797657609/presentacion.mp4'::text),
      true)
WHERE id = 1;

-- 4) Función que ya tenías (sin cambios): admin o cuenta de pruebas pueden entrar antes de la fecha
CREATE OR REPLACE FUNCTION public.get_christmas_content()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
    s public.christmas_secret;
    v_user uuid := auth.uid();
    v_is_admin boolean := false;
    v_is_test_user boolean := false;
BEGIN
    IF v_user IS NULL THEN
        RAISE EXCEPTION 'Debes iniciar sesión' USING ERRCODE = '42501';
    END IF;

    SELECT EXISTS (
        SELECT 1 FROM public.profiles WHERE id = v_user AND role = 'admin'
    ) INTO v_is_admin;

    SELECT * INTO s FROM public.christmas_secret WHERE id = 1;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Sin contenido' USING ERRCODE = 'P0002';
    END IF;

    v_is_test_user := COALESCE(s.test_user_id = v_user, false);

    IF NOT v_is_admin AND NOT v_is_test_user AND now() < s.unlock_at THEN
        RAISE EXCEPTION 'La sorpresa aún está cerrada' USING ERRCODE = '42501';
    END IF;

    RETURN s.content;
END;
$function$;

-- 5) Pregunta rápida para la página: "¿esta sesión es la cuenta de pruebas?"
--    (no revela nada del contenido; solo devuelve true/false)
CREATE OR REPLACE FUNCTION public.is_christmas_test_user()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT COALESCE(
    (SELECT test_user_id = auth.uid() FROM public.christmas_secret WHERE id = 1),
    false);
$$;

REVOKE ALL ON FUNCTION public.is_christmas_test_user() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_christmas_test_user() TO authenticated;

-- 6) Verificación
SELECT id, unlock_at, test_user_id, content->>'intro_video_url' AS video
FROM public.christmas_secret WHERE id = 1;
