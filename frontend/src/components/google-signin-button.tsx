'use client';

import { Loader2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { apiRequest } from '@/lib/api-client';
import { AlertBanner, Skeleton } from './ui/primitives';

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: {
              theme?: 'outline' | 'filled_blue' | 'filled_black';
              size?: 'large' | 'medium' | 'small';
              width?: number;
              text?: 'signin_with' | 'signup_with' | 'continue_with';
            },
          ) => void;
        };
      };
    };
  }
}

export function GoogleSignInButton({
  onCredential,
  onError,
}: {
  onCredential: (idToken: string) => Promise<void>;
  onError: (message: string) => void;
}) {
  const buttonContainerRef = useRef<HTMLDivElement | null>(null);
  const [clientId, setClientId] = useState<string | null>(
    process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim() || null,
  );
  const [checkedServer, setCheckedServer] = useState(Boolean(clientId));
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (clientId) {
      return;
    }

    apiRequest<{ googleSignInEnabled: boolean; googleClientId: string | null }>('/auth/config', {
      skipAuth: true,
    })
      .then((cfg) => {
        if (cfg.googleSignInEnabled && cfg.googleClientId) {
          setClientId(cfg.googleClientId);
        }
      })
      .catch(() => {
        // ignore if backend offline
      })
      .finally(() => setCheckedServer(true));
  }, [clientId]);

  useEffect(() => {
    if (!clientId || !buttonContainerRef.current) return;

    const renderGoogleButton = () => {
      const gsi = window.google?.accounts?.id;
      if (!gsi || !buttonContainerRef.current) return;

      buttonContainerRef.current.innerHTML = '';
      gsi.initialize({
        client_id: clientId,
        callback: (response) => {
          if (!response.credential) {
            onError('Google Sign-In did not return a credential.');
            return;
          }
          setBusy(true);
          onCredential(response.credential)
            .catch((err) => {
              onError(err instanceof Error ? err.message : 'Google Sign-In failed');
            })
            .finally(() => setBusy(false));
        },
      });

      gsi.renderButton(buttonContainerRef.current, {
        theme: 'outline',
        size: 'large',
        width: 340,
        text: 'continue_with',
      });
    };

    if (window.google?.accounts?.id) {
      renderGoogleButton();
      return;
    }

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]',
    );
    if (existingScript) {
      existingScript.addEventListener('load', renderGoogleButton);
      return () => existingScript.removeEventListener('load', renderGoogleButton);
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = renderGoogleButton;
    document.head.appendChild(script);
  }, [clientId, onCredential, onError]);

  if (!checkedServer) {
    return <Skeleton className="h-11 w-full" />;
  }

  if (!clientId) {
    return (
      <AlertBanner
        tone="info"
        message="Google Sign-In is ready once you add your free Google OAuth Client ID (GOOGLE_CLIENT_ID & NEXT_PUBLIC_GOOGLE_CLIENT_ID)."
      />
    );
  }

  return (
    <div className="space-y-2.5">
      <div
        ref={buttonContainerRef}
        className={`flex min-h-[44px] justify-center ${busy ? 'pointer-events-none opacity-60' : ''}`}
      />
      {busy && (
        <div className="flex items-center justify-center gap-2 rounded-xl bg-primary/10 px-3 py-2 text-xs font-semibold text-primary">
          <Loader2 className="h-4 w-4 animate-spin" />
          Signing you in with Google... (waking server if needed)
        </div>
      )}
    </div>
  );
}
