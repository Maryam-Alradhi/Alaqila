// ✅ إيميلات الأدمن — VITE_ADMIN_EMAIL يقبل إيميل واحد أو أكثر مفصولين بفاصلة (مفيد وقت الانتقال من إيميل لإيميل)
// ⚠️ لازم تطابق قائمة الإيميلات داخل isAdmin() في firestore.rules و storage.rules
export const ADMIN_EMAILS: string[] = String(import.meta.env.VITE_ADMIN_EMAIL ?? "")
  .split(",").map(s => s.trim().toLowerCase()).filter(Boolean);

export const isAdminEmail = (email?: string | null): boolean =>
  !!email && ADMIN_EMAILS.includes(email.trim().toLowerCase());

/** أول إيميل بالقائمة — هو الافتراضي لاستلام تنبيهات الطلبات */
export const PRIMARY_ADMIN_EMAIL: string = ADMIN_EMAILS[0] ?? "";
