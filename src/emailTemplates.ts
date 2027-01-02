// ✅ قوالب HTML للإيميلات — دوال نقية بدون أي اعتماديات (تُبنى هنا وتُرسل داخل متغير {{{html}}} في قالب EmailJS)
// ⚠️ كل نص جاي من العميل (اسم/عنوان/ملاحظات) لازم يمر بـ esc() عشان ما يندسّ HTML بإيميلك

export const SITE_URL = "https://alaqila-store.vercel.app";
const GOLD = "#CBAE82";      // على الخلفية الداكنة
const GOLD_INK = "#80603E";  // على الخلفية البيضاء (أوضح للقراءة)
const DARK = "#14110c";

export function esc(v: unknown): string {
  return String(v ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

/** رابط واتساب لرقم عميل — الأرقام البحرينية 8 خانات تنضاف لها 973 */
export function waLink(phone: unknown): string {
  let d = String(phone ?? "").replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.length === 8) d = "973" + d;
  return `https://wa.me/${d}`;
}

function button(href: string, label: string, bg: string, color = "#ffffff"): string {
  return `<a href="${esc(href)}" target="_blank" style="display:inline-block;background:${bg};color:${color};text-decoration:none;font-weight:700;font-size:15px;padding:13px 26px;border-radius:10px;margin:4px;">${label}</a>`;
}

function shell(title: string, bodyHtml: string): string {
  return `<div dir="rtl" style="background:#f4f1ea;padding:24px 12px;font-family:Tahoma,Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e7dfc9;">
    <tr><td style="background:${DARK};padding:22px;text-align:center;">
      <div style="color:${GOLD};font-size:26px;font-weight:800;letter-spacing:1px;">العقيلة</div>
      <div style="color:#cfc7b0;font-size:13px;margin-top:4px;">${esc(title)}</div>
    </td></tr>
    <tr><td style="padding:22px 20px;color:#222;font-size:15px;line-height:1.9;">${bodyHtml}</td></tr>
    <tr><td style="background:#faf7ef;padding:14px;text-align:center;color:#8a8167;font-size:12px;">متجر العقيلة — إشعار تلقائي من الموقع</td></tr>
  </table></div>`;
}

/** إيميل نصي عادي (تنبيه مخزون / تجربة / رجع متوفر) بنفس الشكل الأنيق */
export function wrapTextEmailHtml(title: string, text: string, cta?: { href: string; label: string }): string {
  const body = `<div style="white-space:pre-line;">${esc(text)}</div>` +
    (cta ? `<div style="text-align:center;margin-top:20px;">${button(cta.href, cta.label, GOLD_INK)}</div>` : "");
  return shell(title, body);
}

/** إيميل طلب جديد للأدمن: معلومات العميل + المنتجات بصورها + الإجمالي + أزرار (واتساب العميل / لوحة التحكم) */
export function buildOrderEmailHtml(orderNumber: string, o: any): string {
  const items: any[] = Array.isArray(o.items) ? o.items : [];
  const isDelivery = o.deliveryType === "delivery";
  const pay = o.paymentMethod;
  const payBadge =
    pay === "cod" ? { bg: "#f6efe2", fg: "#80603E", text: "⚠️ لم يُدفع بعد — كاش عند الاستلام" }
    : pay === "benefit" ? { bg: "#e5f7ea", fg: "#16793a", text: "✅ تحويل Benefit — الإيصال داخل لوحة التحكم" }
    : { bg: "#e5f7ea", fg: "#16793a", text: "✅ مدفوع من رصيد العميل" };

  const row = (label: string, value: string) =>
    `<tr><td style="padding:7px 0;color:#8a8167;font-size:13px;width:34%;vertical-align:top;">${label}</td><td style="padding:7px 0;color:#222;font-size:14px;font-weight:600;">${value}</td></tr>`;

  const itemsHtml = items.map(it => {
    const price = Number(it.price || 0), qty = Number(it.quantity || 0);
    const variant = it.selectedSize ? `المقاس: ${it.selectedSize}` : it.selectedNecklaceType ? `النوع: ${it.selectedNecklaceType}` : "";
    const cust = Array.isArray(it.customization) && it.customization.length
      ? `<div style="margin-top:6px;background:#faf7ef;border-radius:8px;padding:8px 10px;font-size:12px;color:#5c5438;">🎨 ${it.customization.map((c: any) => `${esc(c.label)}: <b>${esc(c.value)}</b>`).join("<br>🎨 ")}</div>` : "";
    const img = typeof it.image === "string" && /^https?:\/\//.test(it.image)
      ? `<img src="${esc(it.image)}" width="64" height="64" alt="" style="width:64px;height:64px;object-fit:cover;border-radius:10px;border:1px solid #e7dfc9;display:block;">` : "";
    return `<tr>
      <td style="padding:10px 0;border-bottom:1px solid #eee7d3;width:76px;vertical-align:top;">${img}</td>
      <td style="padding:10px 10px;border-bottom:1px solid #eee7d3;vertical-align:top;">
        <div style="font-weight:700;font-size:14px;">${esc(it.name)}</div>
        <div style="color:#8a8167;font-size:12px;">${esc(variant)}${variant ? " · " : ""}الكمية: ${qty}</div>${cust}
      </td>
      <td style="padding:10px 0;border-bottom:1px solid #eee7d3;text-align:left;white-space:nowrap;font-weight:700;color:${GOLD_INK};vertical-align:top;">${(price * qty).toFixed(3)} BD</td>
    </tr>`;
  }).join("");

  const feeRow = isDelivery && Number(o.deliveryFee) > 0
    ? `<tr><td colspan="2" style="padding:8px 0;color:#8a8167;font-size:13px;">🚗 رسوم التوصيل</td><td style="padding:8px 0;text-align:left;font-size:13px;">${Number(o.deliveryFee).toFixed(3)} BD</td></tr>` : "";
  const discRow = Number(o.couponDiscount) > 0
    ? `<tr><td colspan="2" style="padding:8px 0;color:#8a8167;font-size:13px;">🏷️ خصم الكوبون${o.couponCode ? ` (${esc(o.couponCode)})` : ""}</td><td style="padding:8px 0;text-align:left;font-size:13px;color:#16793a;">- ${Number(o.couponDiscount).toFixed(3)} BD</td></tr>` : "";
  const balRow = Number(o.balanceDiscount) > 0
    ? `<tr><td colspan="2" style="padding:8px 0;color:#8a8167;font-size:13px;">💰 مدفوع من الرصيد</td><td style="padding:8px 0;text-align:left;font-size:13px;color:#16793a;">- ${Number(o.balanceDiscount).toFixed(3)} BD</td></tr>` : "";

  const c = o.customer || {};
  const body = `
    <div style="text-align:center;margin-bottom:16px;">
      <div style="font-size:13px;color:#8a8167;">طلب جديد رقم</div>
      <div style="font-size:22px;font-weight:800;color:${GOLD_INK};font-family:monospace;direction:ltr;">#${esc(orderNumber)}</div>
      <div style="display:inline-block;margin-top:10px;background:${payBadge.bg};color:${payBadge.fg};font-size:13px;font-weight:700;padding:6px 14px;border-radius:20px;">${payBadge.text}</div>
    </div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #eee7d3;border-bottom:1px solid #eee7d3;margin-bottom:14px;">
      ${row("👤 الاسم", esc(c.name))}
      ${row("📞 الهاتف", `<span dir="ltr">${esc(c.phone)}</span>`)}
      ${row("🚚 الاستلام", isDelivery ? "توصيل" : "استلام شخصي")}
      ${isDelivery ? row("📍 العنوان", esc(c.address)) : ""}
      ${o.notes ? row("📝 ملاحظات", esc(o.notes)) : ""}
    </table>
    <div style="font-weight:800;font-size:15px;margin:6px 0;">📦 المنتجات</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${itemsHtml}${feeRow}${discRow}${balRow}
      <tr><td colspan="2" style="padding:14px 0 4px;font-weight:800;font-size:16px;">💰 الإجمالي</td><td style="padding:14px 0 4px;text-align:left;font-weight:800;font-size:20px;color:${GOLD_INK};white-space:nowrap;">${Number(o.total || 0).toFixed(3)} BD</td></tr>
    </table>
    <div style="text-align:center;margin-top:22px;">
      ${button(waLink(c.phone), "💬 تواصل مع العميل على واتساب", "#25a244")}
      ${button(`${SITE_URL}/manage-store-aqeela`, "🛠️ فتح لوحة التحكم", DARK)}
    </div>`;
  return shell("طلب جديد بانتظار المراجعة", body);
}

/** إيميل تحديث حالة الطلب للعميل (تم التأكيد / في الطريق / مرفوض) بنفس التصميم */
export function buildStatusEmailHtml(o: { orderNumber: string; customerName: string; statusLabel: string; paymentLabel: string; total: number; status: string }): string {
  const rejected = o.status === "rejected";
  const badge = rejected ? { bg: "#fde8e8", fg: "#b42318" } : { bg: "#e5f7ea", fg: "#16793a" };
  const note = rejected
    ? "نعتذر منك، تعذّر تنفيذ هذا الطلب. إذا كان لديك أي استفسار فنحن بخدمتك عبر واتساب."
    : o.status === "on_the_way" ? "طلبك الآن في الطريق إليك، وسيصلك قريباً بإذن الله."
    : "شكراً لثقتك بنا. بدأنا بتجهيز طلبك وسنوافيك بكل جديد.";
  const body = `
    <div style="font-size:16px;font-weight:700;">مرحباً ${esc(o.customerName || "عميلنا")} 👋</div>
    <div style="text-align:center;margin:18px 0;">
      <div style="font-size:13px;color:#8a8167;">رقم طلبك</div>
      <div style="font-size:22px;font-weight:800;color:${GOLD_INK};font-family:monospace;direction:ltr;">#${esc(o.orderNumber)}</div>
      <div style="display:inline-block;margin-top:10px;background:${badge.bg};color:${badge.fg};font-size:15px;font-weight:800;padding:8px 20px;border-radius:20px;">${esc(o.statusLabel)}</div>
    </div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #eee7d3;border-bottom:1px solid #eee7d3;margin-bottom:14px;">
      <tr><td style="padding:9px 0;color:#8a8167;font-size:13px;">💳 حالة الدفع</td><td style="padding:9px 0;font-weight:600;font-size:14px;">${esc(o.paymentLabel)}</td></tr>
      <tr><td style="padding:9px 0;color:#8a8167;font-size:13px;">💰 الإجمالي</td><td style="padding:9px 0;font-weight:800;font-size:16px;color:${GOLD_INK};">${Number(o.total || 0).toFixed(3)} BD</td></tr>
    </table>
    <div style="color:#444;">${note}</div>
    <div style="text-align:center;margin-top:20px;">${button(`${SITE_URL}/track/${encodeURIComponent(o.orderNumber)}`, "📍 تتبع طلبك", GOLD_INK)}</div>`;
  return shell("تحديث حالة طلبك", body);
}
