import { getApp, getApps, initializeApp } from 'firebase/app';
import { getMessaging, getToken, isSupported } from 'firebase/messaging';

export function getFirebasePublicConfig() {
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim();
  const authDomain = process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim();
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim();
  const storageBucket = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim();
  const messagingSenderId = process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID?.trim();
  const appId = process.env.NEXT_PUBLIC_FIREBASE_APP_ID?.trim();
  const vapidKey = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY?.trim();

  if (!apiKey || !projectId || !messagingSenderId || !appId || !vapidKey) {
    return null;
  }

  return {
    firebaseConfig: {
      apiKey,
      authDomain,
      projectId,
      storageBucket,
      messagingSenderId,
      appId,
    },
    vapidKey,
  };
}

export async function requestBrowserFcmToken(): Promise<string> {
  const config = getFirebasePublicConfig();
  if (!config) {
    throw new Error(
      'Firebase Web Push keys are not configured in frontend/.env.local (NEXT_PUBLIC_FIREBASE_* and NEXT_PUBLIC_FIREBASE_VAPID_KEY).',
    );
  }

  if (typeof window === 'undefined' || !('Notification' in window)) {
    throw new Error('This browser does not support Web Push Notifications.');
  }

  const supported = await isSupported();
  if (!supported) {
    throw new Error(
      'Web Push is not supported in this browser context. On iPhone/iPad, install the app to Home Screen (iOS 16.4+) first.',
    );
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error('Notification permission was denied in browser settings.');
  }

  const registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
  const app = getApps().length > 0 ? getApp() : initializeApp(config.firebaseConfig);
  const messaging = getMessaging(app);

  const token = await getToken(messaging, {
    vapidKey: config.vapidKey,
    serviceWorkerRegistration: registration,
  });

  if (!token) {
    throw new Error('Firebase did not return a push token for this browser.');
  }

  return token;
}
