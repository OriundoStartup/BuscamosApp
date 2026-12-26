# Red de Búsqueda Ciudadana – Adultos Mayores (Chile) 🇨🇱

> Plataforma web móvil de respuesta rápida y comunitaria para alertar y localizar adultos mayores extraviados o desorientados en Chile. **Complementaria, nunca sustituta, de Carabineros de Chile (133) y la Policía de Investigaciones (134).**

## Titularidad y aviso legal

- **Iniciativa personal, gratuita y sin fines de lucro:** sin publicidad, cobros ni donaciones.
- **Configuración desacoplada (migrable a una organización):** los datos del titular y contacto se configuran mediante variables de entorno (`NEXT_PUBLIC_RESPONSIBLE_NAME`, `NEXT_PUBLIC_CONTACT_EMAIL`, `NEXT_PUBLIC_LEGAL_UPDATED_AT`) — no están hardcodeados en el código.
- **Textos legales:** borradores **pendientes de revisión legal especializada** conforme a la **Ley 19.628** y la **Ley 21.719** de Chile.

---

## Instalación y ejecución local

1. **Instalar dependencias:**
   ```bash
   pnpm install
   ```
2. **Configurar variables de entorno:**
   ```bash
   cp .env.example .env.local
   ```
   Completa los valores reales de Supabase, Turnstile, `MANAGE_TOKEN_SALT`, `CRON_SECRET` y los datos del responsable legal.
3. **Crear base de datos en Supabase:**
   - Crea un proyecto gratuito en [supabase.com](https://supabase.com/) (región recomendada: `sa-east-1` São Paulo).
   - Abre **SQL Editor**, pega el contenido completo de `supabase/schema.sql` y pulsa **Run**.
   - El script es idempotente (`CREATE ... IF NOT EXISTS`, `DROP POLICY IF EXISTS`) y configura tablas, vistas públicas sanitizadas, permisos mínimos, RLS, funciones RPC protegidas, retención/anonimización y bucket de Storage `alert-photos`.
   - Para crear un moderador: registra un usuario en **Supabase Auth** y asigna `role = 'moderator'` en `public.profiles` desde el editor SQL con privilegios de administrador.
4. **Configurar Cloudflare Turnstile:**
   - Crea un sitio gratuito en [Cloudflare Turnstile](https://dash.cloudflare.com/?to=/:account/turnstile) para `localhost` y tu dominio de producción.
   - Copia `NEXT_PUBLIC_TURNSTILE_SITE_KEY` y `TURNSTILE_SECRET_KEY`.
   - En producción (`NODE_ENV=production`), la verificación Turnstile es **fail-closed**: si falta la clave secreta o es de prueba, las peticiones son rechazadas.
5. **Ejecutar pruebas:**
   ```bash
   pnpm test           # Tests unitarios reales con Vitest (esquemas Zod, seguridad, utils y rutas API)
   pnpm test:security  # Auditoría estática real de schema.sql + tests en vivo de RLS/persistencia si .env.local tiene credenciales reales
   ```
6. **Levantar en desarrollo:**
   ```bash
   pnpm dev
   ```
   Abre [http://localhost:3000](http://localhost:3000).

---

## Endpoints principales

- `GET /api/health` — Ping liviano para evitar la pausa de 7 días en Supabase Free Tier (sin datos personales).
- `GET /api/alerts` — Listado público sanitizado de alertas activas (`missing_alerts_public`).
- `POST /api/alerts` — Crea una alerta validando Zod, Turnstile, rate limit e imagen JPEG/PNG/WebP (≤ 5 MB).
- `GET /api/alerts/[id]` — Ficha pública sanitizada.
- `PATCH /api/alerts/[id]` — Actualiza estado (`found` / `closed`) validando el token secreto (`#token=...`).
- `GET /api/alerts/[id]/contact` — Devuelve enlace intermediado `https://wa.me/...` sin exponer teléfonos en lecturas públicas.
- `POST /api/found` — Registra reporte de persona encontrada y sugiere coincidencias por comuna, edad (±10 años) y fecha.
- `GET /api/matches` — Cruce heurístico real entre alertas activas y reportes pendientes.
- `POST /api/reports` — Registra denuncias ciudadanas (exige Turnstile y rate limit).
- `GET / PATCH /api/moderation` — Panel de moderación protegido por Supabase Auth + rol `moderator`.
- `POST /api/cron/cleanup` — Ejecuta expiración y anonimización (`cleanup_expired_alerts`), protegido por `Authorization: Bearer <CRON_SECRET>`. En Vercel se ejecuta a diario (07:00 UTC) mediante `schedules` en `vercel.json`.

---

## Límites del plan gratuito y mitigaciones

| Recurso | Límite Free Tier | Mitigación |
| :--- | :--- | :--- |
| **Supabase DB** | Pausa tras 7 días sin tráfico. | Cron gratuito cada 48 h a `GET /api/health`. |
| **Supabase Storage** | 1 GB de almacenamiento. | Compresión en cliente (máx. 1280px sin EXIF) + limpieza automática vía `POST /api/cron/cleanup`. |
| **Vercel Hobby** | Uso no comercial. | Proyecto 100% gratuito, sin publicidad ni donaciones. |
| **Rate limiting** | Sin Upstash, el conteo es en memoria por instancia serverless. | Define `UPSTASH_REDIS_REST_URL` y `UPSTASH_REDIS_REST_TOKEN` (free tier) para compartirlo entre instancias. Si Upstash falla, se vuelve al conteo en memoria. |

---

## Próximos pasos recomendados

- Revisión legal especializada de los borradores de privacidad y términos bajo Ley 19.628 / 21.719.
- Definir `CRON_SECRET` en Vercel (mínimo 16 caracteres): sin él, la limpieza diaria responde 503 y no anonimiza nada.
- Si no se despliega en Vercel, configurar un cron externo para `/api/cron/cleanup`.
- Alianzas con municipalidades (14XX), SENAMA y organizaciones comunitarias.
- Notificaciones push / WhatsApp Cloud o Telegram cuando surja una coincidencia en la misma comuna.
- Crear la base de Upstash Redis al desplegar en Vercel y agregar pruebas E2E en navegador real con Playwright.
