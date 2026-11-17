/**
 * Utilidades para teléfonos en Chile (+56 9 ...)
 */

export function cleanChileanPhone(rawPhone: string): string {
  // Elimina caracteres no numéricos
  const digits = rawPhone.replace(/\D/g, '');

  // Si viene con 569... (11 dígitos)
  if (digits.startsWith('569') && digits.length === 11) {
    return digits;
  }
  // Si viene con 56 y luego 9 dígitos
  if (digits.startsWith('56') && digits.length === 11) {
    return digits;
  }
  // Si viene con 9 dígitos y empieza en 9 (ej. 912345678)
  if (digits.length === 9 && digits.startsWith('9')) {
    return `56${digits}`;
  }
  // Si viene con 8 dígitos (ej. 12345678)
  if (digits.length === 8) {
    return `569${digits}`;
  }

  return digits;
}

export function formatChileanPhoneDisplay(rawPhone: string): string {
  const cleaned = cleanChileanPhone(rawPhone);
  if (cleaned.length === 11 && cleaned.startsWith('569')) {
    const mobile = cleaned.slice(3);
    return `+56 9 ${mobile.slice(0, 4)} ${mobile.slice(4)}`;
  }
  return rawPhone;
}

export function buildWhatsAppLink(phone: string, message: string): string {
  const cleaned = cleanChileanPhone(phone);
  const encodedText = encodeURIComponent(message);
  return `https://wa.me/${cleaned}?text=${encodedText}`;
}

