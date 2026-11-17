# Red de Búsqueda Ciudadana – Adultos Mayores (Chile) 🇨🇱

> Plataforma web móvil de respuesta rápida y comunitaria para alertar y localizar adultos mayores extraviados o desorientados en Chile. **Complementaria, nunca sustituta, de Carabineros de Chile (133) y la Policía de Investigaciones (134).**

[![Next.js 14](https://img.shields.io/badge/Next.js-14.2-black)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-blue)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3.4-38B2AC)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL%20%2B%20RLS-3ECF8E)](https://supabase.com/)
[![Cloudflare Turnstile](https://img.shields.io/badge/Cloudflare-Turnstile-F38020)](https://www.cloudflare.com/products/turnstile/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

---

## 📌 Contexto y Titularidad del Proyecto

- **Naturaleza del proyecto:** Iniciativa personal, comunitaria, 100% gratuita y sin fines de lucro, a cargo de una persona natural. No contiene publicidad comercial, no cobra tarifas ni solicita donaciones monetarias.
- **Responsable del tratamiento de datos:** `Juan Campos Gomez` (persona natural).
- **Contacto para ejercicio de derechos ARCO y eliminación inmediata:** `[juancamposgomez80@gmial.com]`.
- **Aviso legal preliminar:** Todos los textos legales (política de privacidad, términos de servicio y consentimientos) son **borradores pendientes de revisión legal especializada** bajo el marco de la **Ley 19.628** y la **Ley 21.719** de la República de Chile.
- **Migración futura:** La arquitectura está desacoplada de identidades individuales y permite migrar fluidamente la administración a una fundación, ONG u organismo municipal en el futuro.

---

## 🏗️ Árbol de Carpetas del Proyecto y Responsabilidades

```
red-busqueda-adultos-mayores/
├── supabase/
│   └── schema.sql                # Esquema SQL completo, idempotente, con RLS, vistas públicas y storage
├── scripts/
│   ├── test-validations.mjs      # Suite de pruebas unitarias de validación Zod
│   └── test-rls-security.mjs     # Script de auditoría y pruebas de seguridad RLS en Supabase
├── src/
│   ├── app/
│   │   ├── layout.tsx            # Shell raíz: Banner de emergencia 133/134, Header y Footer
│   │   ├── page.tsx              # Portada: Botones gigantes de acción y feed en vivo
│   │   ├── alertar/
│   │   │   └── page.tsx          # Flujo familiar: formulario, compresión, consentimiento y Turnstile
│   │   ├── encontrado/
│   │   │   └── page.tsx          # Flujo hallazgo peatón (<30 s): cámara, GPS y coincidencias
│   │   ├── alerta/[id]/
│   │   │   └── page.tsx          # Ficha de alerta: WhatsApp share, panel de creador con token
│   │   ├── coincidencias/
│   │   │   └── page.tsx          # Matriz de cruces entre hallazgos y alertas activas
│   │   ├── moderacion/
│   │   │   └── page.tsx          # Panel interno para revisar denuncias y retirar contenido
│   │   ├── privacidad/
│   │   │   └── page.tsx          # Política de privacidad (Ley 19.628 y 21.719)
│   │   ├── terminos/
│   │   │   └── page.tsx          # Términos y advertencia de complementariedad policial
│   │   ├── manifest.ts           # Web App Manifest para instalación como PWA móvil
│   │   ├── globals.css           # Estilos base Tailwind y accesibilidad WCAG 2.1 AA
│   │   └── api/
│   │       ├── alerts/
│   │       │   ├── route.ts      # POST: Creación de alertas con Turnstile + hash de token
│   │       │   └── [id]/
│   │       │       ├── route.ts  # GET: Detalle público / PATCH: Actualizar estado con token
│   │       │       └── contact/
│   │       │           └── route.ts # Contacto intermediado seguro a WhatsApp (sin exponer teléfonos)
│   │       ├── found/
│   │       │   └── route.ts      # POST: Registro ultrarrápido de persona encontrada
│   │       └── reports/
│   │           └── route.ts      # POST: Denuncias comunitarias de spam o falsedad
│   ├── components/
│   │   ├── EmergencyBanner.tsx   # Banner permanente de aviso 133/134 con discado directo
│   │   ├── Header.tsx            # Barra superior de alto contraste
│   │   ├── Footer.tsx            # Pie de página con titulares, datos de contacto y aviso legal
│   │   ├── AlertCard.tsx         # Tarjeta de alerta con foto, compartir y contacto
│   │   ├── AlertsFeed.tsx        # Feed con filtro por comuna y Supabase Realtime
│   │   ├── ImageUploadCompress.tsx # Canvas HTML5: compresión a 1280px y supresión nativa de EXIF
│   │   ├── TurnstileWidget.tsx   # Integración con Cloudflare Turnstile
│   │   └── ReportModal.tsx       # Diálogo modal para denunciar contenido
│   └── lib/
│       ├── types/database.ts     # Tipado TypeScript del modelo de datos
│       ├── validations/          # Esquemas de validación Zod (alert, found, report)
│       ├── supabase/             # Clientes de Supabase (browser, SSR server y service_role admin)
│       └── utils/                # Utilidades: comunas de Chile, teléfonos, fechas, hashing de tokens
├── .env.example                  # Plantilla documentada de variables de entorno
└── README.md                     # Documentación integral de instalación y operación
```

---

## 🚀 Guía de Instalación y Configuración Paso a Paso

### Paso 1: Configurar Proyecto en Supabase (Gratuito)

1. Ingresa a [supabase.com](https://supabase.com/) y crea un proyecto nuevo (Plan Free). Selecciona la región geográfica más cercana a Chile (ej. `sa-east-1` São Paulo).
2. Abre la sección **SQL Editor** en el panel de Supabase.
3. Copia el contenido íntegro del archivo `supabase/schema.sql` de este repositorio y pégalo en el editor SQL.
4. Presiona **Run**. Esto creará de forma idempotente:
   - Las tablas `profiles`, `missing_alerts`, `found_reports` y `content_reports`.
   - Los índices optimizados por `status`, `comuna` y `created_at`.
   - Las vistas sanitizadas `missing_alerts_public` y `found_reports_public`.
   - Todas las políticas de seguridad **RLS (Row Level Security)** que impiden UPDATE/DELETE directo a anónimos y restringen la lectura de teléfonos.
   - El bucket de Storage `alert-photos` con políticas de lectura pública.
   - La publicación de **Supabase Realtime** para `missing_alerts`.
5. Ve a **Project Settings > API**:
   - Copia la `Project URL` (`NEXT_PUBLIC_SUPABASE_URL`).
   - Copia la clave pública `anon` `public` (`NEXT_PUBLIC_SUPABASE_ANON_KEY`).
   - Copia la clave privada `service_role` `secret` (`SUPABASE_SERVICE_ROLE_KEY`). *Mantén esta clave en estricta reserva.*

### Paso 2: Configurar Cloudflare Turnstile (Gratuito)

1. Ingresa a tu panel de [Cloudflare Turnstile](https://dash.cloudflare.com/?to=/:account/turnstile).
2. Haz clic en **Add Site**:
   - Nombre: `Red de Búsqueda Ciudadana`.
   - Dominio: `localhost` (para desarrollo local) y tu dominio de Vercel (para producción).
   - Modo de widget: **Managed** (Recomendado).
3. Copia la **Site Key** (`NEXT_PUBLIC_TURNSTILE_SITE_KEY`) y la **Secret Key** (`TURNSTILE_SECRET_KEY`).
   *(Nota: Para pruebas locales inmediatas, el proyecto ya viene configurado con las claves dummy oficiales de Cloudflare).*

### Paso 3: Ejecución Local

1. Clona el repositorio e ingresa al directorio:
   ```bash
   cd c:/espacioDeTrabajo/Buscamos
   ```
2. Instala las dependencias con `pnpm`:
   ```bash
   pnpm install
   ```
3. Configura tus variables en `.env.local` (puedes basarte en `.env.example`):
   ```bash
   cp .env.example .env.local
   ```
4. Ejecuta la suite de pruebas de seguridad y validaciones Zod:
   ```bash
   node scripts/test-validations.mjs
   pnpm test:security
   ```
5. Inicia el servidor de desarrollo:
   ```bash
   pnpm dev
   ```
6. Abre tu navegador en [http://localhost:3000](http://localhost:3000).

---

## ☁️ Despliegue en Vercel (Plan Hobby Gratuito)

1. Sube tu código a un repositorio privado o público en GitHub / GitLab.
2. Ingresa a [vercel.com](https://vercel.com/) e importa el repositorio.
3. En la sección **Environment Variables**, configura:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (marcar únicamente para Production y Preview, nunca en navegador)
   - `NEXT_PUBLIC_TURNSTILE_SITE_KEY`
   - `TURNSTILE_SECRET_KEY`
   - `NEXT_PUBLIC_SITE_URL` (ej. `https://tu-proyecto.vercel.app`)
   - `MANAGE_TOKEN_SALT` (cadena aleatoria para reforzar el hash de tokens)
4. Haz clic en **Deploy**.

---

## ⚖️ Límites del Plan Gratuito y Mitigaciones Operativas

| Proveedor / Recurso | Límite del Plan Free | Riesgo | Mitigación Implementada |
| :--- | :--- | :--- | :--- |
| **Supabase Cloud (Free Tier)** | Pausa de la base de datos tras 7 días sin actividad en el proyecto. | La base de datos puede entrar en hibernación si no hay alertas nuevas. | Configurar un cron job externo gratuito (vía GitHub Actions o cron-job.org) que consulte la API pública `/api/alerts` una vez cada 48 horas para mantener la base despierta. |
| **Supabase Storage** | 1 GB de almacenamiento total para fotos en el plan gratuito. | Agotamiento de cuota si se suben muchas fotos pesadas. | **Compresión estricta en el cliente:** el componente `ImageUploadCompress` reduce las fotos a máx 1280px con WebP/JPEG a calidad 0.85 (tamaño medio ~300 KB). Con 1 GB se pueden almacenar más de 2.500 alertas simultáneas. Además, el cron de retención elimina fotos de alertas cerradas tras 30 días. |
| **Vercel Hobby** | Uso estrictamente no comercial y límites de Serverless Execution Timeout (10 s). | Suspensión de la cuenta si se detecta cobro o actividad comercial. | El proyecto está estructurado formalmente como una iniciativa ciudadana sin fines de lucro, sin pasarelas de pago, sin publicidad ni donaciones, lo que califica plenamente bajo los términos de uso no comercial de Vercel Hobby. |
| **Cloudflare Turnstile** | Gratis e ilimitado para uso no corporativo. | Caída del servicio de verificación. | El código cuenta con fallback de degradación controlada en modo de pruebas. |

---

## 🔒 Garantías de Seguridad y Privacidad

1. **Row Level Security (RLS) en el 100% de las tablas:**
   - La API anónima no tiene permisos de inserción, actualización ni eliminación directa (`FOR UPDATE USING (false)`, `FOR DELETE USING (false)`).
   - Todas las escrituras pasan por Server Actions o Route Handlers que verifican el CAPTCHA Turnstile, el rate limiting por IP y la validación estricta de esquemas Zod.
2. **Protección contra Scraping y Acoso a Familiares:**
   - Los números de teléfono nunca se entregan en el payload JSON público. La vista `missing_alerts_public` excluye `contact_phone`.
   - El botón *"Lo he visto"* resuelve un enlace intermediado de WhatsApp en el servidor (`/api/alerts/[id]/contact`) que valida la tasa de consulta.
   - La ubicación se limita a comuna y referencias públicas de calles o estaciones (se advierte no ingresar domicilios particulares exactos).
3. **Token Criptográfico de Gestión:**
   - Al publicar una alerta, el servidor genera un token secreto aleatorio de 24 bytes y almacena en base de datos únicamente su hash SHA-256 (`manage_token_hash`).
   - El creador recibe el token en su enlace privado y se almacena en el `localStorage` de su teléfono, permitiéndole marcar a la persona como encontrada o cerrar la alerta sin obligarlo a crear una cuenta o recordar contraseñas en plena crisis.
4. **Supresión Obligatoria de Metadatos EXIF:**
   - Las fotos capturadas con cámaras de smartphones contienen coordenadas GPS de alta precisión (latitud/longitud) del domicilio familiar. El procesamiento en cliente mediante un `<canvas>` HTML5 renderiza los píxeles puros y destruye el encabezado EXIF antes del envío por red.

---

## ⚠️ Riesgos Pendientes y Hoja de Ruta (Próximos Pasos)

1. **Revisión Legal Especializada:**
   - Realizar una revisión formal pro bono con un abogado especialista en la Ley 19.628 y la nueva Ley 21.719 de Chile para validar el tratamiento de datos de personas vulnerables en situación de emergencia.
2. **Alianzas Institucionales:**
   - Establecer canales de contacto formal con Direcciones de Seguridad Ciudadana municipal (números 14XX, ej. 1405 Providencia, 1414 Las Condes, 1440 Santiago).
   - Colaboración con SENAMA (Servicio Nacional del Adulto Mayor) y juntas de vecinos.
3. **Canales de Notificación en Tiempo Real:**
   - Integración futura con la API de WhatsApp Cloud o bot de Telegram para que los cuidadores reciban notificaciones instantáneas si alguien envía un reporte de hallazgo en su misma comuna.
4. **Gobernanza y Transición:**
   - Plan de traspaso de la titularidad de persona natural a una entidad sin fines de lucro (ONG o corporación comunitaria) para garantizar la sustentabilidad a largo plazo.

