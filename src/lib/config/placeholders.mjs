/**
 * Detecta valores de ejemplo (los de `.env.example` y los de prototipo) para no tratarlos como reales.
 * Es .mjs para compartirlo entre la app, next.config.mjs y scripts/.
 */
const EXAMPLE_MARKERS = [
  'placeholder',
  'tu-proyecto.supabase.co',
  'tu-anon-key-publica',
  'tu-service-role-key-secreta',
  'tu-turnstile-site-key',
  'tu-turnstile-secret-key',
  'tu-base.upstash.io',
  'tu-upstash-token',
];

/**
 * @param {string | null | undefined} value
 * @returns {boolean} true si falta el valor o es uno de ejemplo
 */
export function isMissingOrExample(value) {
  return !value || EXAMPLE_MARKERS.some((marker) => value.includes(marker));
}
