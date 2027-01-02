import { useState } from "react";
import { useToast } from "./Toast";
import { notifyAdmin, adminAlertsConfigured, adminAlertsEmail } from "./notify";
import dataProtectedIcon from "./assets/icons/data-protected.png";

// ✅ إشعارات الأدمن بالإيميل (EmailJS — مجاني 200 إيميل/شهر) بدل ntfy
export default function NotificationSettings() {
  const { showToast } = useToast();
  const [testing, setTesting] = useState(false);

  const handleTest = async () => {
    setTesting(true);
    const ok = await notifyAdmin("إيميل تجريبي — متجر العقيلة", "اتصال ناجح! إشعارات الطلبات الجديدة وتنبيهات المخزون راح توصلك على هذا الإيميل 🎉");
    setTesting(false);
    if (ok) showToast("تم الإرسال ✅ — شيكي صندوق الوارد (وأيضاً السبام أول مرة)", "success");
    else showToast("فشل الإرسال — افتحي الكونسول (F12) لمعرفة السبب", "error");
  };

  const steps = [
    "ادخلي emailjs.com ← Email Templates ← Create New Template",
    "خانة To Email اكتبي: {{to_email}}",
    "خانة Subject اكتبي: {{subject}}",
    "بالمحتوى (Content): Edit Content ← Code Editor ← امسحي كل شي واكتبي فقط: {{{html}}} (ثلاث أقواس — الإيميل كامل يتصمم من الموقع)",
    "احفظي القالب وانسخي الـ Template ID، وحطيه بـ Vercel وملف .env باسم VITE_EMAILJS_ADMIN_TEMPLATE_ID",
    "اعملي Redeploy للموقع، وارجعي هنا واضغطي \"إرسال إيميل تجريبي\"",
  ];

  return (
    <div>
      <div style={{ background:"rgba(34,197,94,0.08)", border:"1px solid rgba(34,197,94,0.2)", borderRadius:"var(--radius)", padding:"14px 16px", marginBottom:"20px", display:"flex", gap:"12px" }}>
        <img src={dataProtectedIcon} alt="" style={{ width:"20px", height:"20px", objectFit:"contain", flexShrink:0, filter:"invert(1)" }} />
        <div>
          <p style={{ color:"#22c55e", fontWeight:"700", fontSize:"13px", margin:"0 0 4px" }}>إشعارات الطلبات بالإيميل (مجاني)</p>
          <p style={{ color:"rgba(34,197,94,0.7)", fontSize:"12px", margin:0, lineHeight:"1.6" }}>
            كل طلب جديد وكل تنبيه مخزون منخفض يوصلك على إيميلك. إيصال التحويل (Benefit) يظهر لك داخل بطاقة الطلب بزر "عرض إيصال الدفع".
          </p>
        </div>
      </div>

      <div style={{ background:"var(--bg-card)", border:`1px solid ${adminAlertsConfigured ? "rgba(34,197,94,0.35)" : "rgba(203,174,130,0.4)"}`, borderRadius:"var(--radius)", padding:"14px 16px", marginBottom:"20px" }}>
        {adminAlertsConfigured ? (
          <>
            <p style={{ color:"#22c55e", fontWeight:700, fontSize:"13px", margin:"0 0 6px" }}>✅ الإشعارات مفعّلة</p>
            <p style={{ color:"var(--text-dim)", fontSize:"12px", margin:0 }}>الإيميل المستلم: <span dir="ltr" style={{ fontFamily:"monospace" }}>{adminAlertsEmail}</span></p>
          </>
        ) : (
          <>
            <p style={{ color:"#CBAE82", fontWeight:700, fontSize:"13px", margin:"0 0 6px" }}>⚠️ الإشعارات غير مفعّلة بعد</p>
            <p style={{ color:"var(--text-dim)", fontSize:"12px", margin:0, lineHeight:1.7 }}>
              لازم تكون هذي المتغيرات مضبوطة: VITE_EMAILJS_SERVICE_ID و VITE_EMAILJS_PUBLIC_KEY و VITE_EMAILJS_ADMIN_TEMPLATE_ID و VITE_ADMIN_EMAIL (أو VITE_NOTIFY_EMAIL) — اتبعي الخطوات تحت.
            </p>
          </>
        )}
      </div>

      <button onClick={handleTest} disabled={testing || !adminAlertsConfigured} className="btn-gold"
        style={{ width:"100%", opacity:(testing || !adminAlertsConfigured) ? 0.5 : 1, cursor:(testing || !adminAlertsConfigured) ? "not-allowed" : "pointer" }}>
        {testing ? "جاري الإرسال..." : "🧪 إرسال إيميل تجريبي"}
      </button>

      <div style={{ marginTop:"24px", background:"var(--bg-card)", border:"1px solid var(--border)", borderRadius:"var(--radius)", padding:"16px" }}>
        <p style={{ color:"var(--gold)", fontSize:"13px", fontWeight:"700", marginBottom:"12px" }}>📖 إعداد القالب (مرة وحدة بس)</p>
        {steps.map((step, i) => (
          <div key={i} style={{ display:"flex", gap:"10px", alignItems:"flex-start", padding:"6px 0", borderBottom:i<steps.length-1?"1px solid var(--border)":"none" }}>
            <span style={{ background:"var(--gold-dim)", color:"var(--gold)", borderRadius:"50%", width:"20px", height:"20px", display:"flex", alignItems:"center", justifyContent:"center", fontSize:"10px", fontWeight:"700", flexShrink:0, marginTop:"1px" }}>{i+1}</span>
            <span style={{ color:"var(--text-dim)", fontSize:"12px", lineHeight:1.7 }}>{step}</span>
          </div>
        ))}
        <p style={{ color:"var(--text-muted)", fontSize:"11px", marginTop:"12px", lineHeight:1.7 }}>
          الحصة المجانية 200 إيميل بالشهر مشتركة بين إيميلات الأدمن وإيميلات العملاء. نفس القالب يُستخدم أيضاً لإيميل "رجع متوفر".
        </p>
      </div>
    </div>
  );
}
