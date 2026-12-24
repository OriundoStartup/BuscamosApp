import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  generateManageToken,
  hashManageToken,
  verifyManageToken,
  checkRateLimit,
  resetRateLimitStore,
  getClientIp,
  isRequestTooLarge,
} from '@/lib/utils/security';
import { verifyTurnstileToken } from '@/lib/utils/turnstile';
import {
  parseAndValidateBase64Image,
  detectImageMimeFromMagicBytes,
  stripImageMetadata,
  isAllowedPhotoUrl,
} from '@/lib/supabase/admin';

describe('security utils', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    resetRateLimitStore();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it('generates high-entropy hex manage tokens', () => {
    const t1 = generateManageToken();
    const t2 = generateManageToken();
    expect(t1).toMatch(/^[0-9a-f]{48}$/);
    expect(t1).not.toBe(t2);
  });

  it('verifies matching token and rejects mismatched/short hashes without throwing RangeError', () => {
    process.env.MANAGE_TOKEN_SALT = 'super-strong-test-salt-123456';
    const token = generateManageToken();
    const hash = hashManageToken(token);

    expect(verifyManageToken(token, hash)).toBe(true);
    expect(verifyManageToken('other-token', hash)).toBe(false);
    expect(verifyManageToken(token, 'short-hash')).toBe(false);
    expect(verifyManageToken('', hash)).toBe(false);
  });

  it('throws in production when MANAGE_TOKEN_SALT is missing or too short', () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    delete process.env.MANAGE_TOKEN_SALT;
    expect(() => hashManageToken('abc')).toThrow();
  });

  it('enforces rate limits per key', () => {
    expect(checkRateLimit('ip:1', 2, 60).success).toBe(true);
    expect(checkRateLimit('ip:1', 2, 60).success).toBe(true);
    expect(checkRateLimit('ip:1', 2, 60).success).toBe(false);
    expect(checkRateLimit('ip:2', 2, 60).success).toBe(true);
  });

  it('extracts client IP safely from headers', () => {
    expect(getClientIp(new Headers({ 'x-real-ip': '203.0.113.10' }))).toBe('203.0.113.10');
    expect(getClientIp(new Headers({ 'x-forwarded-for': '198.51.100.1, 10.0.0.1' }))).toBe('198.51.100.1');
    expect(getClientIp(new Headers())).toBe('unknown');
  });

  it('detects oversized HTTP content-length headers', () => {
    expect(isRequestTooLarge(new Headers({ 'content-length': '2000' }), 1000)).toBe(true);
    expect(isRequestTooLarge(new Headers({ 'content-length': '500' }), 1000)).toBe(false);
    expect(isRequestTooLarge(new Headers(), 1000)).toBe(false);
  });
});

describe('verifyTurnstileToken', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.unstubAllGlobals();
  });

  it('fails closed in production when secret is missing or test key', async () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    delete process.env.TURNSTILE_SECRET_KEY;
    expect((await verifyTurnstileToken('mock-turnstile-token')).success).toBe(false);

    process.env.TURNSTILE_SECRET_KEY = '1x0000000000000000000000000000000AA';
    expect((await verifyTurnstileToken('any')).success).toBe(false);
  });

  it('calls Cloudflare siteverify endpoint with real secret', async () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    process.env.TURNSTILE_SECRET_KEY = 'real-secret-key';
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await verifyTurnstileToken('real-user-token', '203.0.113.5');
    expect(res.success).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('parseAndValidateBase64Image & metadata stripping', () => {
  it('accepts valid JPEG with real magic bytes and strips APP1 EXIF segment', () => {
    // SOI + APP1 (EXIF GPS dummy) + SOS + scan bytes + EOI
    const soi = Buffer.from([0xff, 0xd8]);
    const exifPayload = Buffer.from('Exif\0\0GPS_SECRET_DATA');
    const app1Len = Buffer.alloc(2);
    app1Len.writeUInt16BE(exifPayload.length + 2, 0);
    const app1 = Buffer.concat([Buffer.from([0xff, 0xe1]), app1Len, exifPayload]);
    const sosAndBody = Buffer.from([0xff, 0xda, 0x00, 0x08, 0x01, 0x02, 0xff, 0xd9]);
    const rawJpeg = Buffer.concat([soi, app1, sosAndBody]);

    const parsed = parseAndValidateBase64Image(`data:image/jpeg;base64,${rawJpeg.toString('base64')}`);
    expect(parsed.mimeType).toBe('image/jpeg');
    expect(parsed.ext).toBe('jpg');
    expect(parsed.buffer.includes(Buffer.from('GPS_SECRET_DATA'))).toBe(false);
    expect(parsed.buffer.subarray(0, 2).equals(soi)).toBe(true);
  });

  it('rejects spoofed MIME type when magic bytes do not match JPEG/PNG/WebP', () => {
    const fakeJpeg = `data:image/jpeg;base64,${Buffer.from('<script>alert(1)</script>').toString('base64')}`;
    expect(() => parseAndValidateBase64Image(fakeJpeg)).toThrow();
    expect(detectImageMimeFromMagicBytes(Buffer.from('<svg></svg>'))).toBeNull();
  });

  it('strips eXIf chunk from PNG buffers', () => {
    const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const mkChunk = (type: string, data: Buffer) => {
      const len = Buffer.alloc(4);
      len.writeUInt32BE(data.length, 0);
      const crc = Buffer.alloc(4);
      return Buffer.concat([len, Buffer.from(type, 'ascii'), data, crc]);
    };
    const png = Buffer.concat([
      sig,
      mkChunk('IHDR', Buffer.alloc(13)),
      mkChunk('eXIf', Buffer.from('PRIVATE_GPS_EXIF')),
      mkChunk('IEND', Buffer.alloc(0)),
    ]);

    const cleaned = stripImageMetadata(png, 'image/png');
    expect(cleaned.includes(Buffer.from('PRIVATE_GPS_EXIF'))).toBe(false);
    expect(cleaned.includes(Buffer.from('IHDR'))).toBe(true);
    expect(cleaned.includes(Buffer.from('IEND'))).toBe(true);
  });

  it('rejects unsupported MIME types and raw non-data-URL strings', () => {
    const svg = `data:image/svg+xml;base64,${Buffer.from('<svg></svg>').toString('base64')}`;
    expect(() => parseAndValidateBase64Image(svg)).toThrow();
    expect(() => parseAndValidateBase64Image('not-a-data-url')).toThrow();
  });

  it('rejects decoded images exceeding 5 MB', () => {
    const huge = Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      Buffer.alloc(5 * 1024 * 1024 + 10, 1),
    ]).toString('base64');
    expect(() => parseAndValidateBase64Image(`data:image/png;base64,${huge}`)).toThrow();
  });

  it('allows photoUrl only from configured Supabase alert-photos bucket', () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://abc123.supabase.co';
    expect(isAllowedPhotoUrl('https://abc123.supabase.co/storage/v1/object/public/alert-photos/uuid.jpg')).toBe(true);
    expect(isAllowedPhotoUrl('https://evil-tracker.example/pixel.jpg')).toBe(false);
    expect(isAllowedPhotoUrl('https://abc123.supabase.co/storage/v1/object/public/other-bucket/a.jpg')).toBe(false);
  });
});
