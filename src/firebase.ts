import { initializeApp } from "firebase/app";
import { getFirestore, connectFirestoreEmulator } from "firebase/firestore";
import { getAuth, connectAuthEmulator } from "firebase/auth";
import { getStorage } from "firebase/storage";
import { initializeAppCheck, ReCaptchaV3Provider } from "firebase/app-check";

const firebaseConfig = {
  apiKey:            import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain:        import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId:         import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket:     import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId:             import.meta.env.VITE_FIREBASE_APP_ID,
};

const app = initializeApp(firebaseConfig);

// ── App Check — يتحقق إن الطلبات جايه من موقعك الحقيقي مب سكربت آلي (شبيه بالكابتشا) ──
// يشتغل فقط لو حطيت VITE_RECAPTCHA_SITE_KEY بملف .env، وإلا التطبيق يشتغل عادي بدونه
const recaptchaSiteKey = import.meta.env.VITE_RECAPTCHA_SITE_KEY as string | undefined;
if (recaptchaSiteKey) {
  // بالتطوير المحلي (localhost) لازم توكن تجريبي، لأن reCAPTCHA ما يتحقق على localhost
  if (import.meta.env.DEV) {
    (self as any).FIREBASE_APPCHECK_DEBUG_TOKEN = true;
  }
  initializeAppCheck(app, {
    provider: new ReCaptchaV3Provider(recaptchaSiteKey),
    isTokenAutoRefreshEnabled: true,
  });
}

export const db      = getFirestore(app);
export const auth    = getAuth(app);
export const storage = getStorage(app);

// ── وضع الاختبار المحلي: يوصّل الموقع بمحاكي Firebase (بيانات وهمية على جهازك فقط) بدل قاعدة البيانات الحقيقية ──
// يشتغل بس لما تشغّلين `npm run dev:emulator` (ملف .env.emulator) — بالإنتاج هذا المتغير غير موجود فما يتفعّل أبداً
if (import.meta.env.VITE_USE_EMULATOR === "true") {
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
  connectAuthEmulator(auth, "http://127.0.0.1:9250", { disableWarnings: true });
}
