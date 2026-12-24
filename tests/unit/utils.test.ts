import { describe, it, expect } from 'vitest';
import { cleanChileanPhone, formatChileanPhoneDisplay, buildWhatsAppLink } from '@/lib/utils/phone';
import { timeAgo, formatDateTimeChile } from '@/lib/utils/date';

describe('phone utils', () => {
  it('normalizes Chilean mobile numbers to 569XXXXXXXX', () => {
    expect(cleanChileanPhone('+56 9 1234 5678')).toBe('56912345678');
    expect(cleanChileanPhone('912345678')).toBe('56912345678');
    expect(cleanChileanPhone('12345678')).toBe('56912345678');
    expect(cleanChileanPhone('56912345678')).toBe('56912345678');
  });

  it('formats Chilean numbers for display', () => {
    expect(formatChileanPhoneDisplay('912345678')).toBe('+56 9 1234 5678');
  });

  it('builds properly encoded WhatsApp links', () => {
    const link = buildWhatsAppLink('+56 9 8765 4321', 'Hola mundo & ayuda');
    expect(link).toBe('https://wa.me/56987654321?text=Hola%20mundo%20%26%20ayuda');
  });
});

describe('date utils', () => {
  it('formats relative times in Chilean Spanish', () => {
    const now = Date.now();
    expect(timeAgo(new Date(now - 10_000).toISOString())).toBe('hace unos segundos');
    expect(timeAgo(new Date(now - 120_000).toISOString())).toBe('hace 2 minutos');
    expect(timeAgo(new Date(now - 7_200_000).toISOString())).toBe('hace 2 horas');
    expect(timeAgo(new Date(now - 3 * 86_400_000).toISOString())).toBe('hace 3 días');
  });

  it('formats absolute date/time in es-CL locale', () => {
    const formatted = formatDateTimeChile('2026-12-23T15:00:00.000Z');
    expect(typeof formatted).toBe('string');
    expect(formatted.length).toBeGreaterThan(5);
  });
});
