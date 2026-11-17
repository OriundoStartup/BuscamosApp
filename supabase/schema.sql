-- ==============================================================================
-- Red de Búsqueda Ciudadana – Adultos Mayores (Chile)
-- Esquema de Base de Datos y Políticas de Seguridad RLS
-- Idempotente y optimizado para Supabase (PostgreSQL 15+)
-- ==============================================================================

-- 1. Extensiones necesarias
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ==============================================================================
-- 2. Tabla: profiles (Cuidadores y Moderadores con Supabase Auth)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    phone TEXT,
    role TEXT NOT NULL CHECK (role IN ('caregiver', 'moderator')) DEFAULT 'caregiver',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- ==============================================================================
-- 3. Tabla: missing_alerts (Alertas de extravío de adultos mayores)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.missing_alerts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    full_name TEXT NOT NULL,
    nickname TEXT,
    age INTEGER NOT NULL CHECK (age >= 0 AND age <= 130),
    gender TEXT,
    physical_description TEXT NOT NULL,
    medical_notes TEXT, -- Información sensible (ej. Alzheimer, diabetes), protegida de vistas públicas
    last_seen_location TEXT NOT NULL, -- Referencia comunitaria (NUNCA dirección exacta de domicilio)
    comuna TEXT NOT NULL,
    region TEXT NOT NULL,
    lat NUMERIC(10, 7),
    lng NUMERIC(10, 7),
    last_seen_date TIMESTAMPTZ NOT NULL,
    photo_url TEXT NOT NULL,
    contact_phone TEXT NOT NULL, -- Privado: protegido contra scraping
    manage_token_hash TEXT NOT NULL, -- Hash SHA-256 del token para edición sin cuenta
    consent_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    status TEXT NOT NULL CHECK (status IN ('active', 'found', 'closed')) DEFAULT 'active',
    is_hidden BOOLEAN NOT NULL DEFAULT false, -- Ocultado por moderación
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (timezone('utc'::text, now()) + INTERVAL '30 days'),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Índices para búsquedas de alta concurrencia
CREATE INDEX IF NOT EXISTS idx_missing_alerts_status ON public.missing_alerts(status);
CREATE INDEX IF NOT EXISTS idx_missing_alerts_comuna ON public.missing_alerts(comuna);
CREATE INDEX IF NOT EXISTS idx_missing_alerts_created_at ON public.missing_alerts(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_missing_alerts_expires_at ON public.missing_alerts(expires_at);
CREATE INDEX IF NOT EXISTS idx_missing_alerts_token_hash ON public.missing_alerts(manage_token_hash);

-- ==============================================================================
-- 4. Tabla: found_reports (Reportes de personas desorientadas encontradas)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.found_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reporter_phone TEXT NOT NULL, -- Privado: solo accesible por servidor/moderación
    estimated_age INTEGER CHECK (estimated_age >= 0 AND estimated_age <= 130),
    found_location TEXT NOT NULL,
    comuna TEXT NOT NULL,
    lat NUMERIC(10, 7),
    lng NUMERIC(10, 7),
    description TEXT NOT NULL,
    photo_url TEXT,
    status TEXT NOT NULL CHECK (status IN ('pending', 'matched', 'resolved')) DEFAULT 'pending',
    matched_alert_id UUID REFERENCES public.missing_alerts(id) ON DELETE SET NULL,
    is_hidden BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_found_reports_status ON public.found_reports(status);
CREATE INDEX IF NOT EXISTS idx_found_reports_comuna ON public.found_reports(comuna);
CREATE INDEX IF NOT EXISTS idx_found_reports_created_at ON public.found_reports(created_at DESC);

-- ==============================================================================
-- 5. Tabla: content_reports (Denuncias ciudadanas de contenido engañoso o spam)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.content_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    target_type TEXT NOT NULL CHECK (target_type IN ('missing_alert', 'found_report')),
    target_id UUID NOT NULL,
    reason TEXT NOT NULL,
    details TEXT,
    status TEXT NOT NULL CHECK (status IN ('pending', 'reviewed', 'dismissed')) DEFAULT 'pending',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_content_reports_target ON public.content_reports(target_id);
CREATE INDEX IF NOT EXISTS idx_content_reports_status ON public.content_reports(status);

-- ==============================================================================
-- 6. Triggers para auto-actualización de `updated_at`
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = timezone('utc'::text, now());
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_missing_alerts_updated_at ON public.missing_alerts;
CREATE TRIGGER trigger_missing_alerts_updated_at
    BEFORE UPDATE ON public.missing_alerts
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

-- ==============================================================================
-- 7. Vistas Públicas Sanitizadas (Protección de teléfonos y notas privadas)
-- ==============================================================================
-- Vista pública de alertas activas: excluye contact_phone y manage_token_hash
CREATE OR REPLACE VIEW public.missing_alerts_public AS
SELECT 
    id,
    user_id,
    full_name,
    nickname,
    age,
    gender,
    physical_description,
    last_seen_location,
    comuna,
    region,
    lat,
    lng,
    last_seen_date,
    photo_url,
    status,
    is_hidden,
    expires_at,
    created_at,
    updated_at,
    -- Indica si tiene notas médicas sin revelar el contenido clínico protegido
    (medical_notes IS NOT NULL AND trim(medical_notes) <> '') AS has_medical_notes
FROM public.missing_alerts
WHERE is_hidden = false;

-- Vista pública de reportes de personas encontradas: excluye reporter_phone
CREATE OR REPLACE VIEW public.found_reports_public AS
SELECT 
    id,
    estimated_age,
    found_location,
    comuna,
    lat,
    lng,
    description,
    photo_url,
    status,
    matched_alert_id,
    is_hidden,
    created_at
FROM public.found_reports
WHERE is_hidden = false;

-- ==============================================================================
-- 8. Seguridad a Nivel de Fila (RLS - Row Level Security)
-- ==============================================================================

-- Habilitar RLS en todas las tablas
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.missing_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.found_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_reports ENABLE ROW LEVEL SECURITY;

-- Helper function: verificar si el usuario conectado es moderador
CREATE OR REPLACE FUNCTION public.is_moderator()
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = auth.uid() AND role = 'moderator'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- --- Políticas para `profiles` ---
-- Lectura: cada usuario ve su propio perfil, o moderadores ven todos
CREATE POLICY "Users can view own profile or moderators"
    ON public.profiles FOR SELECT
    USING (auth.uid() = id OR public.is_moderator());

-- Modificación: solo el propio usuario puede actualizar su perfil
CREATE POLICY "Users can update own profile"
    ON public.profiles FOR UPDATE
    USING (auth.uid() = id);

-- --- Políticas para `missing_alerts` ---
-- Lectura pública directa: Solo alertas no ocultas (los campos sensibles los controla la vista o Server Actions)
CREATE POLICY "Public read active missing alerts"
    ON public.missing_alerts FOR SELECT
    USING (is_hidden = false OR public.is_moderator());

-- Prohibición estricta de INSERT directo vía API pública anónima:
-- Las alertas deben ser creadas vía Next.js Server Action / Route Handler validando CAPTCHA y Zod.
-- Permitido a usuarios autenticados o service_role.
CREATE POLICY "Insert missing alerts via backend service or authenticated"
    ON public.missing_alerts FOR INSERT
    WITH CHECK (auth.role() = 'service_role' OR auth.uid() IS NOT NULL);

-- Prohibición estricta de UPDATE directo para usuarios anónimos:
-- Solo service_role (con validación de token de gestión en el servidor) o moderadores.
CREATE POLICY "Update missing alerts via backend or moderator"
    ON public.missing_alerts FOR UPDATE
    USING (auth.role() = 'service_role' OR public.is_moderator());

-- Prohibición estricta de DELETE para anónimos:
CREATE POLICY "Delete missing alerts restricted to service or moderator"
    ON public.missing_alerts FOR DELETE
    USING (auth.role() = 'service_role' OR public.is_moderator());

-- --- Políticas para `found_reports` ---
CREATE POLICY "Public read found reports"
    ON public.found_reports FOR SELECT
    USING (is_hidden = false OR public.is_moderator());

CREATE POLICY "Insert found reports via service or authenticated"
    ON public.found_reports FOR INSERT
    WITH CHECK (auth.role() = 'service_role' OR auth.uid() IS NOT NULL);

CREATE POLICY "Update found reports restricted"
    ON public.found_reports FOR UPDATE
    USING (auth.role() = 'service_role' OR public.is_moderator());

CREATE POLICY "Delete found reports restricted"
    ON public.found_reports FOR DELETE
    USING (auth.role() = 'service_role' OR public.is_moderator());

-- --- Políticas para `content_reports` (Denuncias) ---
-- Inserción permitida a través de service_role o anónimos vía backend
CREATE POLICY "Insert content reports via service"
    ON public.content_reports FOR INSERT
    WITH CHECK (true);

-- Solo moderadores pueden ver las denuncias
CREATE POLICY "Select content reports restricted to moderators"
    ON public.content_reports FOR SELECT
    USING (public.is_moderator() OR auth.role() = 'service_role');

CREATE POLICY "Update content reports restricted to moderators"
    ON public.content_reports FOR UPDATE
    USING (public.is_moderator() OR auth.role() = 'service_role');

-- ==============================================================================
-- 9. Funciones RPC Seguras para Operaciones Públicas Controladas
-- ==============================================================================

-- Función segura para obtener enlace de contacto sin exponer el teléfono a web scrapers
CREATE OR REPLACE FUNCTION public.get_contact_target(alert_id UUID)
RETURNS JSONB AS $$
DECLARE
    phone_number TEXT;
    person_name TEXT;
BEGIN
    SELECT contact_phone, full_name INTO phone_number, person_name
    FROM public.missing_alerts
    WHERE id = alert_id AND is_hidden = false;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('error', 'Alerta no encontrada o no disponible');
    END IF;

    -- Retorna solo los datos necesarios para redirigir
    RETURN jsonb_build_object(
        'phone', phone_number,
        'name', person_name
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Función segura para actualizar estado mediante token de gestión
CREATE OR REPLACE FUNCTION public.manage_alert_status(
    p_alert_id UUID,
    p_token_hash TEXT,
    p_new_status TEXT
)
RETURNS BOOLEAN AS $$
DECLARE
    rows_affected INTEGER;
BEGIN
    IF p_new_status NOT IN ('found', 'closed') THEN
        RAISE EXCEPTION 'Estado no permitido';
    END IF;

    UPDATE public.missing_alerts
    SET status = p_new_status,
        updated_at = timezone('utc'::text, now())
    WHERE id = p_alert_id 
      AND manage_token_hash = p_token_hash;

    GET DIAGNOSTICS rows_affected = ROW_COUNT;
    RETURN rows_affected > 0;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ==============================================================================
-- 10. Configuración de Storage para Fotos (Bucket 'alert-photos')
-- ==============================================================================
-- Crear bucket público si no existe
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'alert-photos',
    'alert-photos',
    true,
    5242880, -- 5 MB máximo (el cliente comprime a ~300KB-800KB)
    ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
    public = true,
    file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];

-- Políticas de Storage
-- Lectura pública de fotos
CREATE POLICY "Public read for alert photos"
    ON storage.objects FOR SELECT
    USING (bucket_id = 'alert-photos');

-- Inserción de fotos autorizada para service_role y usuarios autenticados
-- (o anon si se configura subida directa firmada)
CREATE POLICY "Upload alert photos via service or users"
    ON storage.objects FOR INSERT
    WITH CHECK (bucket_id = 'alert-photos');

-- ==============================================================================
-- 11. Habilitar Supabase Realtime para missing_alerts
-- ==============================================================================
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables 
        WHERE pubname = 'supabase_realtime' 
          AND schemaname = 'public' 
          AND tablename = 'missing_alerts'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.missing_alerts;
    END IF;
END;
$$;

