import emailjs from "@emailjs/browser";
import { PRIMARY_ADMIN_EMAIL } from "./adminEmails";
import { SITE_URL, wrapTextEmailHtml, buildOrderEmailHtml } from "./emailTemplates";

export { SITE_URL, buildOrderEmailHtml };

// ✅ إشعارات الأدمن عبر الإيميل (EmailJS) — بديل ntfy. قالب واحد عام يخدم كل التنبيهات:
// المتغيرات: to_email، subject، html (الإيميل كامل مصمّم بالكود — القالب بـ EmailJS سطر واحد: {{{html}}})، message (نص بسيط احتياطي)
const serviceId  = import.meta.env.VITE_EMAILJS_SERVICE_ID as string | undefined;
const publicKey  = import.meta.env.VITE_EMAILJS_PUBLIC_KEY as string | undefined;
const templateId = import.meta.env.VITE_EMAILJS_ADMIN_TEMPLATE_ID as string | undefined;
// إيميل استلام التنبيهات منفصل عن إيميل دخول الأدمن: لو VITE_NOTIFY_EMAIL غير موجود نستخدم إيميل الأدمن
const adminEmail = ((import.meta.env.VITE_NOTIFY_EMAIL as string | undefined) || PRIMARY_ADMIN_EMAIL);

export const adminAlertsConfigured = !!(serviceId && publicKey && templateId && adminEmail);
export const adminAlertsEmail = adminEmail || "";

/** يرسل إيميل عام (القالب العام: to_email + subject + html). يرجّع true لو نجح. ما يرمي خطأ أبداً. */
export async function sendEmail(to: string, subject: string, message: string, html?: string): Promise<boolean> {
  if (!serviceId || !publicKey || !templateId || !to) return false;
  try {
    await emailjs.send(serviceId, templateId, {
      to_email: to, subject, message,
      html: html ?? wrapTextEmailHtml(subject, message),
    }, { publicKey });
    return true;
  } catch (err) {
    console.error("sendEmail failed:", err);
    return false;
  }
}

/** يرسل إيميل للأدمن — فشل التنبيه ما يوقف أي عملية أساسية. */
export function notifyAdmin(subject: string, message: string, html?: string): Promise<boolean> {
  return adminEmail ? sendEmail(adminEmail, subject, message, html) : Promise.resolve(false);
}

/** هل القالب العام مضبوط (للإيميلات العامة مثل "رجع متوفر") */
export const genericEmailConfigured = !!(serviceId && publicKey && templateId);

/** نص تفاصيل طلب جديد للأدمن */
export function buildOrderMessage(orderNumber: string, orderData: any): string {
  const items: any[] = Array.isArray(orderData.items) ? orderData.items : [];
  const itemsList = items.map(item => {
    const price = Number(item.price || 0), qty = Number(item.quantity || 0);
    const custLines = Array.isArray(item.customization) && item.customization.length
      ? "\n   " + item.customization.map((c: any) => `🎨 ${c.label}: ${c.value}`).join("\n   ")
      : "";
    const variant = item.selectedSize || item.selectedNecklaceType;
    return `• ${item.name || ""}${variant ? ` (${variant})` : ""} × ${qty} — ${(price * qty).toFixed(3)} BD${custLines}`;
  }).join("\n");

  const isDelivery = orderData.deliveryType === "delivery";
  const delivLine = isDelivery
    ? `📍 العنوان: ${orderData.customer?.address || ""}\n🚗 توصيل: ${Number(orderData.deliveryFee || 0)} BD`
    : `🤝 الاستلام: شخصي`;
  const paymentLabel = orderData.paymentMethod === "cod" ? "كاش عند الاستلام" : orderData.paymentMethod === "benefit" ? "Benefit (تحويل)" : "رصيد";
  const payNote = orderData.paymentMethod === "cod" ? "\n⚠️ لم يتم الدفع بعد — يُدفع كاش عند الاستلام"
    : orderData.paymentMethod === "benefit" ? "\n🧾 إيصال التحويل مرفق بالطلب داخل لوحة التحكم" : "";

  return [
    `طلب جديد رقم ${orderNumber}`,
    ``,
    `👤 الاسم: ${orderData.customer?.name || ""}`,
    `📞 الهاتف: ${orderData.customer?.phone || ""}`,
    delivLine,
    `💳 الدفع: ${paymentLabel}${payNote}`,
    ``,
    `📦 المنتجات:`,
    itemsList,
    ``,
    `💰 الإجمالي: ${Number(orderData.total || 0).toFixed(3)} BD`,
    ``,
    `لوحة التحكم: ${SITE_URL}/manage-store-aqeela`,
  ].join("\n");
}

/** يضغط صورة (إيصال) لحجم صغير يناسب التخزين بفايرستور — يرجّع data URL بصيغة JPEG */
export function compressImageToDataUrl(file: File, maxSide = 1100, quality = 0.7): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) { URL.revokeObjectURL(url); reject(new Error("no canvas")); return; }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("bad image")); };
    img.src = url;
  });
}
