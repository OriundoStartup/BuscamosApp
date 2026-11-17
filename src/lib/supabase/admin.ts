import { createClient } from '@supabase/supabase-js';

export function getAdminClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co';
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || 'placeholder-service-key';

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

/**
 * Sube una imagen base64 sanitizada al bucket 'alert-photos' en Supabase Storage
 */
export async function uploadImageToStorage(base64Data: string): Promise<string> {
  const admin = getAdminClient();

  // Parsear data URL si existe: data:image/jpeg;base64,....
  const matches = base64Data.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
  let mimeType = 'image/jpeg';
  let buffer: Buffer;

  if (matches && matches.length === 3) {
    mimeType = matches[1];
    buffer = Buffer.from(matches[2], 'base64');
  } else {
    buffer = Buffer.from(base64Data, 'base64');
  }

  // Extensión basada en mimeType
  const ext = mimeType.includes('png') ? 'png' : mimeType.includes('webp') ? 'webp' : 'jpg';
  // Nombre aleatorio UUID seguro
  const fileName = `${crypto.randomUUID()}.${ext}`;

  const { error: uploadError } = await admin.storage
    .from('alert-photos')
    .upload(fileName, buffer, {
      contentType: mimeType,
      cacheControl: '3600',
      upsert: false,
    });

  if (uploadError) {
    console.error('Error subiendo imagen a Supabase Storage:', uploadError);
    throw new Error('No se pudo guardar la fotografía en el servidor');
  }

  const { data } = admin.storage.from('alert-photos').getPublicUrl(fileName);
  return data.publicUrl;
}

