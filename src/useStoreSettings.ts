import { useEffect, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "./firebase";

// ✅ إعدادات المتجر تنقرأ مرة وحدة وتتشارك بين الصفحات
let cache: any = null;
let pending: Promise<any> | null = null;

export const loadStoreSettings = (force = false): Promise<any> => {
  if (force) { cache = null; pending = null; }
  if (cache) return Promise.resolve(cache);
  pending ??= getDoc(doc(db, "settings", "store"))
    .then(snap => (cache = snap.exists() ? snap.data() : {}))
    .catch(() => { pending = null; return {}; });
  return pending;
};

export function useStoreSettings(): any {
  const [settings, setSettings] = useState<any>(cache ?? {});
  useEffect(() => { loadStoreSettings().then(setSettings); }, []);
  return settings;
}

// رقم الواتساب من إعدادات الأدمن، ولو فاضي نرجع لرقم ملف البيئة
export function useWhatsappNumber(): string {
  const { whatsapp } = useStoreSettings();
  return String(whatsapp || "").replace(/\D/g, "") || (import.meta.env.VITE_WHATSAPP_NUMBER as string);
}
