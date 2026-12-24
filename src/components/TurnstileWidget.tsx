'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ShieldCheck, RefreshCw, AlertCircle } from 'lucide-react';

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
  }
}

const CLOUDFLARE_TEST_SITEKEY_PREFIX = '1x00000000';

export default function TurnstileWidget({ onVerify, onError }: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const onVerifyRef = useRef(onVerify);
  const onErrorRef = useRef(onError);
  const [isLoaded, setIsLoaded] = useState(false);
  const [tokenReceived, setTokenReceived] = useState<string | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);

  onVerifyRef.current = onVerify;
  onErrorRef.current = onError;

  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || '';
  const isProd = process.env.NODE_ENV === 'production';

  useEffect(() => {
    if (!siteKey || siteKey === 'tu-turnstile-site-key') {
      if (isProd) {
        setConfigError('Verificación de seguridad no configurada en el servidor.');
        onErrorRef.current?.();
        return;
      }
      const timer = setTimeout(() => {
        setTokenReceived('dev-turnstile-token');
        onVerifyRef.current('dev-turnstile-token');
        setIsLoaded(true);
      }, 200);
      return () => clearTimeout(timer);
    }

    if (siteKey.startsWith(CLOUDFLARE_TEST_SITEKEY_PREFIX) && !isProd) {
      const timer = setTimeout(() => {
        setTokenReceived('dev-turnstile-token');
        onVerifyRef.current('dev-turnstile-token');
        setIsLoaded(true);
      }, 200);
      return () => clearTimeout(timer);
    }

    const scriptId = 'cf-turnstile-script';
    let script = document.getElementById(scriptId) as HTMLScriptElement | null;

    if (!script) {
      script = document.createElement('script');
      script.id = scriptId;
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.defer = true;
      document.body.appendChild(script);
    }

    const checkReady = setInterval(() => {
      if (window.turnstile && containerRef.current && !widgetIdRef.current) {
        clearInterval(checkReady);
        setIsLoaded(true);
        try {
          widgetIdRef.current = window.turnstile.render(containerRef.current, {
            sitekey: siteKey,
            callback: (token: string) => {
              setTokenReceived(token);
              onVerifyRef.current(token);
            },
            'error-callback': () => {
              setTokenReceived(null);
              onErrorRef.current?.();
            },
            'expired-callback': () => {
              setTokenReceived(null);
              onVerifyRef.current('');
            },
            theme: 'light',
          });
        } catch (e) {
          console.warn('No se pudo renderizar Turnstile:', e);
        }
      }
    }, 100);

    return () => clearInterval(checkReady);
  }, [siteKey, isProd]);

  return (
    <div className="my-2 p-3 bg-slate-50 border border-slate-200 rounded-xl flex flex-col items-center justify-center min-h-[64px]">
      <div ref={containerRef} />

      {configError ? (
        <div className="flex items-center gap-2 text-red-700 text-sm font-semibold">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{configError}</span>
        </div>
      ) : tokenReceived ? (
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
