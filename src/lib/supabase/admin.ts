import { createClient } from '@supabase/supabase-js';
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGE_BYTES,
  isAdminSupabaseConfigured,
} from '@/lib/config/site';

export function getAdminClient() {
  if (!isAdminSupabaseConfigured()) {
    throw new Error('Supabase no está configurado en el servidor (revisa NEXT_PUBLIC_SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY).');
  }

  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    }
  );
}

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const STORAGE_BUCKET = 'alert-photos';

/**
 * Detecta el tipo MIME real mediante magic bytes (previene archivos falsificados o XSS disfrazado de imagen).
 */
export function detectImageMimeFromMagicBytes(buffer: Buffer): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

/**
 * Elimina segmentos APP1-APP13/APP15/COM (EXIF, XMP, IPTC, GPS, comentarios) de un JPEG en el servidor.
 */
function stripJpegMetadata(buffer: Buffer): Buffer {
  const chunks: Buffer[] = [buffer.subarray(0, 2)]; // SOI 0xFFD8
  let offset = 2;

  while (offset + 4 <= buffer.length) {
    if (buffer[offset] !== 0xff) {
      chunks.push(buffer.subarray(offset));
      break;
    }

    const marker = buffer[offset + 1];
    // SOS (Start of Scan): el resto son los píxeles comprimidos
    if (marker === 0xda) {
      chunks.push(buffer.subarray(offset));
      break;
    }
    // EOI o marcadores sin longitud
    if (marker === 0xd9 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      chunks.push(buffer.subarray(offset, offset + 2));
      offset += 2;
      continue;
    }

    const segmentLength = buffer.readUInt16BE(offset + 2);
    const segmentEnd = offset + 2 + segmentLength;
    if (segmentLength < 2 || segmentEnd > buffer.length) {
      break;
    }

    // Eliminar APP1-APP13 (0xE1..0xED), APP15 (0xEF) y COM (0xFE)
    const shouldDrop =
      (marker >= 0xe1 && marker <= 0xed) || marker === 0xef || marker === 0xfe;

    if (!shouldDrop) {
      chunks.push(buffer.subarray(offset, segmentEnd));
    }

    offset = segmentEnd;
  }

  return Buffer.concat(chunks);
}

/**
 * Elimina chunks de metadatos (eXIf, tEXt, iTXt, zTXt, tIME) de un PNG en el servidor.
 */
function stripPngMetadata(buffer: Buffer): Buffer {
  const PNG_SIG = buffer.subarray(0, 8);
  const chunks: Buffer[] = [PNG_SIG];
  const DROP_TYPES = new Set(['eXIf', 'tEXt', 'iTXt', 'zTXt', 'tIME']);
  let offset = 8;

  while (offset + 12 <= buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString('ascii', offset + 4, offset + 8);
    const totalLength = 12 + length; // len(4) + type(4) + data(length) + crc(4)
    if (offset + totalLength > buffer.length) {
      break;
    }
    if (!DROP_TYPES.has(type)) {
      chunks.push(buffer.subarray(offset, offset + totalLength));
    }
    offset += totalLength;
    if (type === 'IEND') break;
  }

  return Buffer.concat(chunks);
}

/**
 * Elimina chunks EXIF y XMP de un WebP en el servidor y actualiza el tamaño RIFF.
 */
function stripWebpMetadata(buffer: Buffer): Buffer {
  const DROP_TYPES = new Set(['EXIF', 'XMP ']);
  const kept: Buffer[] = [];
  let offset = 12;

  while (offset + 8 <= buffer.length) {
    const fourCC = buffer.toString('ascii', offset, offset + 4);
    const chunkSize = buffer.readUInt32LE(offset + 4);
    const paddedSize = chunkSize + (chunkSize % 2);
    const end = offset + 8 + paddedSize;
    if (end > buffer.length) break;

    if (!DROP_TYPES.has(fourCC)) {
      kept.push(buffer.subarray(offset, end));
    }
    offset = end;
  }

  const body = Buffer.concat(kept);
  const header = Buffer.alloc(12);
  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(4 + body.length, 4);
  header.write('WEBP', 8, 'ascii');
  return Buffer.concat([header, body]);
}

export function stripImageMetadata(
  buffer: Buffer,
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp'
): Buffer {
  if (mimeType === 'image/jpeg') return stripJpegMetadata(buffer);
  if (mimeType === 'image/png') return stripPngMetadata(buffer);
  return stripWebpMetadata(buffer);
}

/**
 * Valida estrictamente formato data URL, tipo MIME declarado, magic bytes reales, tamaño y limpia EXIF.
 */
export function parseAndValidateBase64Image(base64Data: string): {
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  ext: string;
  buffer: Buffer;
} {
  const matches = base64Data.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!matches) {
    throw new Error('Formato de imagen inválido. Solo se aceptan JPEG, PNG o WebP en base64.');
  }

  const declaredMime = matches[1] as 'image/jpeg' | 'image/png' | 'image/webp';
  if (!(ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(declaredMime)) {
    throw new Error('Tipo de archivo no permitido. Usa JPEG, PNG o WebP.');
  }

  const rawBuffer = Buffer.from(matches[2], 'base64');
  if (rawBuffer.length === 0 || rawBuffer.length > MAX_IMAGE_BYTES) {
    throw new Error('La fotografía supera el límite máximo permitido de 5 MB.');
  }

  const detectedMime = detectImageMimeFromMagicBytes(rawBuffer);
  if (!detectedMime || detectedMime !== declaredMime) {
    throw new Error('El contenido del archivo no corresponde a una imagen válida.');
  }

  const cleanBuffer = stripImageMetadata(rawBuffer, detectedMime);

  return {
    mimeType: detectedMime,
    ext: MIME_TO_EXT[detectedMime] || 'jpg',
    buffer: cleanBuffer,
  };
}

/**
 * Verifica que una URL de foto pertenezca exclusivamente al bucket público propio de Supabase
 * (bloquea tracking pixels / IP loggers externos).
 */
export function isAllowedPhotoUrl(photoUrl: string): boolean {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!supabaseUrl) return false;
  try {
    const allowedOrigin = new URL(supabaseUrl).origin;
    const parsed = new URL(photoUrl);
    return (
      parsed.origin === allowedOrigin &&
      parsed.pathname.startsWith(`/storage/v1/object/public/${STORAGE_BUCKET}/`)
    );
  } catch {
    return false;
  }
}

/**
 * Sube una imagen sanitizada al bucket 'alert-photos' en Supabase Storage
 */
export async function uploadImageToStorage(base64Data: string): Promise<string> {
  const { mimeType, ext, buffer } = parseAndValidateBase64Image(base64Data);
  const admin = getAdminClient();
  const fileName = `${crypto.randomUUID()}.${ext}`;

  const { error: uploadError } = await admin.storage
    .from(STORAGE_BUCKET)
    .upload(fileName, buffer, {
      contentType: mimeType,
      cacheControl: '3600',
      upsert: false,
    });

  if (uploadError) {
    console.error('Error subiendo imagen a Supabase Storage:', uploadError.message);
    throw new Error('No se pudo guardar la fotografía en el servidor.');
  }

  const { data } = admin.storage.from(STORAGE_BUCKET).getPublicUrl(fileName);
  return data.publicUrl;
}

/**
 * Elimina archivos reales del bucket de Storage a partir de sus URLs públicas (cumplimiento derecho al olvido).
 */
export async function deletePhotosFromStorage(photoUrls: (string | null | undefined)[]): Promise<number> {
  const prefix = `/storage/v1/object/public/${STORAGE_BUCKET}/`;
  const objectPaths: string[] = [];

  for (const url of photoUrls) {
    if (!url || !isAllowedPhotoUrl(url)) continue;
    try {
      const pathname = new URL(url).pathname;
      const idx = pathname.indexOf(prefix);
      if (idx !== -1) {
        const objectPath = decodeURIComponent(pathname.slice(idx + prefix.length));
        if (objectPath && !objectPath.includes('..')) {
          objectPaths.push(objectPath);
        }
      }
    } catch {
      // Ignorar URLs inválidas
    }
  }

  if (objectPaths.length === 0) return 0;

  const admin = getAdminClient();
  const { error } = await admin.storage.from(STORAGE_BUCKET).remove(objectPaths);
  if (error) {
    console.error('Error eliminando fotos de Storage:', error.message);
    return 0;
  }

  return objectPaths.length;
}

/**
 * Notifica actualizaciones en tiempo real por canal Broadcast (sin exponer columnas privadas de tablas).
 */
export async function broadcastAlertsUpdate(event: 'alert_created' | 'alert_updated' | 'alert_hidden'): Promise<void> {
  try {
    const admin = getAdminClient();
    const channel = admin.channel('alerts_updates');
    await channel.send({
      type: 'broadcast',
      event,
      payload: { at: new Date().toISOString() },
    });
    await admin.removeChannel(channel);
  } catch (err) {
    console.warn('No se pudo emitir broadcast Realtime:', err instanceof Error ? err.message : 'unknown');
  }
}
