import { describe, it, expect } from 'vitest';
import { createAlertSchema, updateAlertStatusSchema } from '@/lib/validations/alert';
import { createFoundReportSchema } from '@/lib/validations/found';
import { createContentReportSchema } from '@/lib/validations/report';

const validAlert = {
  fullName: 'Juan Pérez Silva',
  nickname: 'Juanito',
  age: '79',
  gender: 'Masculino',
  physicalDescription: 'Pelo canoso, chaleco azul marino y bastón de madera.',
  medicalNotes: 'Desorientación leve',
  lastSeenLocation: 'Estación de metro Los Leones',
  comuna: 'Providencia',
  region: 'Región Metropolitana de Santiago',
  lastSeenDate: '2026-12-23T14:30',
  contactPhone: '+56 9 1234 5678',
  consent: true,
  turnstileToken: 'real-token-abc',
};

describe('createAlertSchema (real)', () => {
  it('accepts a complete valid payload', () => {
    const res = createAlertSchema.safeParse(validAlert);
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.age).toBe(79);
    }
  });

  it('rejects missing consent (Ley 19.628 / 21.719)', () => {
    expect(createAlertSchema.safeParse({ ...validAlert, consent: false }).success).toBe(false);
  });

  it('enforces age boundaries (18..130 integers)', () => {
    expect(createAlertSchema.safeParse({ ...validAlert, age: 17 }).success).toBe(false);
    expect(createAlertSchema.safeParse({ ...validAlert, age: 18 }).success).toBe(true);
    expect(createAlertSchema.safeParse({ ...validAlert, age: 130 }).success).toBe(true);
    expect(createAlertSchema.safeParse({ ...validAlert, age: 131 }).success).toBe(false);
    expect(createAlertSchema.safeParse({ ...validAlert, age: 75.5 }).success).toBe(false);
  });

  it('rejects non-numeric phone strings', () => {
    expect(createAlertSchema.safeParse({ ...validAlert, contactPhone: 'abcdefghij' }).success).toBe(false);
    expect(createAlertSchema.safeParse({ ...validAlert, contactPhone: '1234' }).success).toBe(false);
  });

  it('rejects invalid dates and non-HTTPS photoUrl', () => {
    expect(createAlertSchema.safeParse({ ...validAlert, lastSeenDate: 'no-es-fecha' }).success).toBe(false);
    expect(createAlertSchema.safeParse({ ...validAlert, photoUrl: 'http://insecure.example/a.jpg' }).success).toBe(false);
    expect(createAlertSchema.safeParse({ ...validAlert, photoUrl: 'https://cdn.example/a.jpg' }).success).toBe(true);
  });

  it('rejects short physical description or missing Turnstile token', () => {
    expect(createAlertSchema.safeParse({ ...validAlert, physicalDescription: 'Alto' }).success).toBe(false);
    expect(createAlertSchema.safeParse({ ...validAlert, turnstileToken: '' }).success).toBe(false);
  });
});

describe('updateAlertStatusSchema', () => {
  const validUuid = '11111111-2222-3333-4444-555555555555';

  it('accepts valid found/closed transitions', () => {
    expect(updateAlertStatusSchema.safeParse({ alertId: validUuid, token: 'a'.repeat(20), status: 'found' }).success).toBe(true);
    expect(updateAlertStatusSchema.safeParse({ alertId: validUuid, token: 'a'.repeat(20), status: 'closed' }).success).toBe(true);
  });

  it('rejects reverting to active or invalid UUID/token', () => {
    expect(updateAlertStatusSchema.safeParse({ alertId: validUuid, token: 'a'.repeat(20), status: 'active' }).success).toBe(false);
    expect(updateAlertStatusSchema.safeParse({ alertId: 'not-a-uuid', token: 'a'.repeat(20), status: 'found' }).success).toBe(false);
    expect(updateAlertStatusSchema.safeParse({ alertId: validUuid, token: 'short', status: 'found' }).success).toBe(false);
  });
});

describe('createFoundReportSchema (real)', () => {
  const validFound = {
    reporterPhone: '9 8765 4321',
    estimatedAge: 74,
    foundLocation: 'Esquina Pedro de Valdivia con Providencia',
    comuna: 'Providencia',
    description: 'Desorientado, sin identificación',
    turnstileToken: 'real-token-xyz',
  };

  it('accepts valid found report with optional fields', () => {
    expect(createFoundReportSchema.safeParse(validFound).success).toBe(true);
    expect(createFoundReportSchema.safeParse({ ...validFound, estimatedAge: null }).success).toBe(true);
  });

  it('rejects invalid phone, lat/lng out of bounds, or missing Turnstile', () => {
    expect(createFoundReportSchema.safeParse({ ...validFound, reporterPhone: 'sin-numero' }).success).toBe(false);
    expect(createFoundReportSchema.safeParse({ ...validFound, lat: 120 }).success).toBe(false);
    expect(createFoundReportSchema.safeParse({ ...validFound, turnstileToken: '' }).success).toBe(false);
  });
});

describe('createContentReportSchema (real)', () => {
  it('requires targetType, UUID targetId, reason, and turnstileToken', () => {
    const ok = createContentReportSchema.safeParse({
      targetType: 'missing_alert',
      targetId: '11111111-2222-3333-4444-555555555555',
      reason: 'Información falsa',
      turnstileToken: 'tok-123',
    });
    expect(ok.success).toBe(true);

    const missingCaptcha = createContentReportSchema.safeParse({
      targetType: 'missing_alert',
      targetId: '11111111-2222-3333-4444-555555555555',
      reason: 'Información falsa',
    });
    expect(missingCaptcha.success).toBe(false);
  });
});

describe('mensajes de error en español', () => {
  it('informa los campos obligatorios que faltan', () => {
    const res = createAlertSchema.safeParse({});
    expect(res.success).toBe(false);
    const messages = res.error!.issues.map((issue) => issue.message);
    expect(messages).toEqual(
      expect.arrayContaining(['El nombre es obligatorio', 'La edad es obligatoria', 'La comuna es obligatoria'])
    );
    expect(messages.filter((m) => /invalid|expected/i.test(m))).toEqual([]);
  });

  it('usa los mensajes propios ante tipos incorrectos', () => {
    const res = createFoundReportSchema.safeParse({ estimatedAge: 'abc', reporterPhone: 5 });
    const messages = res.error!.issues.map((issue) => issue.message);
    expect(messages).toEqual(
      expect.arrayContaining(['La edad debe ser un número', 'Tu teléfono de contacto es obligatorio'])
    );
  });
});
