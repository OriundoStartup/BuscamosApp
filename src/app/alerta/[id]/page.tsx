import React from 'react';
import type { Metadata } from 'next';
import { getAdminClient } from '@/lib/supabase/admin';
import { SITE_CONFIG, isAdminSupabaseConfigured } from '@/lib/config/site';
import AlertDetailClient from '@/components/AlertDetailClient';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata({
  params,
}: {
  params: { id: string };
}): Promise<Metadata> {
  if (!UUID_REGEX.test(params.id) || !isAdminSupabaseConfigured()) {
    return {
      title: `Alerta de búsqueda | ${SITE_CONFIG.appName}`,
    };
  }

  try {
    const admin = getAdminClient();
    const { data } = await admin
      .from('missing_alerts_public')
      .select('full_name, age, comuna, region, photo_url, status')
      .eq('id', params.id)
      .single();

    if (!data) {
      return {
        title: `Alerta no disponible | ${SITE_CONFIG.appName}`,
      };
    }

    const prefix = data.status === 'found' ? 'ENCONTRADO/A' : 'SE BUSCA';
    const title = `${prefix}: ${data.full_name} (${data.age} años) – ${data.comuna}`;
    const description = `Alerta comunitaria en ${data.comuna}, ${data.region}. Comparte o avisa si tienes información. Complementario a 133 / 134.`;

    return {
      title,
      description,
      openGraph: {
        title,
        description,
        type: 'article',
        locale: 'es_CL',
        images: data.photo_url ? [{ url: data.photo_url, alt: `Fotografía de ${data.full_name}` }] : undefined,
      },
    };
  } catch {
    return {
      title: `Alerta de búsqueda | ${SITE_CONFIG.appName}`,
    };
  }
}

export default function AlertDetailPage({ params }: { params: { id: string } }) {
  return <AlertDetailClient alertId={params.id} />;
}
