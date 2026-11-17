'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ShieldCheck, RefreshCw } from 'lucide-react';

interface TurnstileWidgetProps {
  onVerify: (token: string) => void;
  onError?: () => void;
}

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: string | HTMLElement,
        options: {
          sitekey: string;
          callback: (token: string) => void;
          'error-callback'?: () => void;
          'expired-callback'?: () => void;
          theme?: 'light' | 'dark' | 'auto';
        }
      ) => string;
      reset: (widgetId: string) => void;
    };
    onTurnstileLoaded?: () => void;
  }
}

export default function TurnstileWidget({ onVerify, onError }: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [tokenReceived, setTokenReceived] = useState<string | null>(null);

  const siteKey =
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || '1x00000000000000000000AA';

  useEffect(() => {
    // Si estamos en entorno de pruebas/local con claves mock
    if (siteKey === '1x00000000000000000000AA' || siteKey === 'tu-turnstile-site-key') {
      const timer = setTimeout(() => {
        setTokenReceived('mock-turnstile-token');
        onVerify('mock-turnstile-token');
        setIsLoaded(true);
      }, 300);
      return () => clearTimeout(timer);
    }

    // Cargar script de Turnstile de Cloudflare
    const scriptId = 'cf-turnstile-script';
    let script = document.getElementById(scriptId) as HTMLScriptElement;

    if (!script) {
      script = document.createElement('script');
      script.id = scriptId;
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.defer = true;
      document.body.appendChild(script);
    }

    const checkReady = setInterval(() => {
      if (window.turnstile && containerRef.current) {
        clearInterval(checkReady);
        setIsLoaded(true);
        try {
          window.turnstile.render(containerRef.current, {
            sitekey: siteKey,
            callback: (token: string) => {
              setTokenReceived(token);
              onVerify(token);
            },
            'error-callback': () => {
              if (onError) onError();
            },
            theme: 'light',
          });
        } catch (e) {
          console.warn('Turnstile ya renderizado o error:', e);
        }
      }
    }, 100);

    return () => clearInterval(checkReady);
  }, [siteKey, onVerify, onError]);

  return (
    <div className="my-2 p-3 bg-slate-50 border border-slate-200 rounded-xl flex flex-col items-center justify-center min-h-[64px]">
      <div ref={containerRef} id="turnstile-container" />

      {tokenReceived ? (
        <div className="flex items-center gap-2 text-emerald-700 text-sm font-semibold mt-1">
          <ShieldCheck className="w-4 h-4" />
          <span>Verificación humana completada</span>
        </div>
      ) : !isLoaded ? (
        <div className="flex items-center gap-2 text-slate-500 text-sm">
          <RefreshCw className="w-4 h-4 animate-spin" />
          <span>Cargando verificación de seguridad...</span>
        </div>
      ) : null}
    </div>
  );
}

