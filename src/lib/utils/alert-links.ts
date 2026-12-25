import type { MissingAlertPublic } from '@/lib/types/database';

export function alertPath(alertId: string): string {
  return `/alerta/${alertId}`;
}

/** Enlace de gestión: el secreto va en el fragmento (#) para no llegar a logs ni Referer HTTP. */
export function manageAlertPath(alertId: string, token: string): string {
  return `${alertPath(alertId)}#token=${encodeURIComponent(token)}`;
}

export function manageTokenKey(alertId: string): string {
  return `manage_token_${alertId}`;
}

/** Comparte con el menú nativo del dispositivo o, si no existe, por WhatsApp. */
export async function shareAlert(
  alert: Pick<MissingAlertPublic, 'id' | 'full_name' | 'age' | 'comuna'>
): Promise<void> {
  const url = `${window.location.origin}${alertPath(alert.id)}`;
  const text = `🚨 URGENTE: Se busca a ${alert.full_name} (${alert.age} años), extraviado/a en ${alert.comuna}. Por favor comparte o avisa si tienes información:`;

  if (navigator.share) {
    try {
      await navigator.share({ title: `Alerta: Se busca a ${alert.full_name}`, text, url });
    } catch {
      // Usuario canceló compartir
    }
    return;
  }

  window.open(
    `https://api.whatsapp.com/send?text=${encodeURIComponent(`${text} ${url}`)}`,
    '_blank',
    'noopener,noreferrer'
  );
}
