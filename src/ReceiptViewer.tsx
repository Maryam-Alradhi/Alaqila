import { useState } from "react";
import { createPortal } from "react-dom";
import { doc, getDoc } from "firebase/firestore";
import { db } from "./firebase";

// عرض إيصال التحويل للطلبات القديمة فقط (الدفع بالتحويل موقوف) — للأدمن — يُجلب عند الضغط فقط عشان ما نحمّل صور ثقيلة مع قائمة الطلبات
export default function ReceiptViewer({ orderNumber }: { orderNumber: string }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [image, setImage] = useState<string | null>(null);
  const [error, setError] = useState("");

  const show = async () => {
    setOpen(true);
    if (image) return;
    setLoading(true); setError("");
    try {
      const snap = await getDoc(doc(db, "orderReceipts", orderNumber));
      if (snap.exists() && snap.data().image) setImage(snap.data().image as string);
      else setError("ما لقيت صورة الإيصال لهذا الطلب (طلبات قديمة كان الإيصال يوصل بالإشعار فقط)");
    } catch { setError("تعذّر تحميل الإيصال"); }
    finally { setLoading(false); }
  };

  return (
    <>
      <button onClick={show} style={{ background:"rgba(34,197,94,0.1)", color:"#22c55e", border:"1px solid rgba(34,197,94,0.3)", borderRadius:"8px", padding:"3px 10px", fontSize:"12px", cursor:"pointer", fontFamily:"inherit" }}>
        🧾 عرض إيصال الدفع
      </button>
      {open && createPortal(
        <div onClick={() => setOpen(false)} style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.88)", zIndex:600, display:"flex", alignItems:"center", justifyContent:"center", padding:"20px" }}>
          <div onClick={e => e.stopPropagation()} style={{ maxWidth:"520px", width:"100%", maxHeight:"90vh", overflow:"auto", background:"var(--bg-card)", border:"1px solid var(--gold-border)", borderRadius:"var(--radius)", padding:"16px", direction:"rtl", textAlign:"center" }}>
            <p style={{ color:"var(--gold)", fontWeight:700, fontSize:"13px", margin:"0 0 12px", fontFamily:"monospace" }}><bdi dir="ltr">#{orderNumber}</bdi></p>
            {loading && <p style={{ color:"var(--text-muted)" }}>جاري التحميل...</p>}
            {error && <p style={{ color:"#CBAE82", fontSize:"13px", lineHeight:1.7 }}>{error}</p>}
            {image && <img src={image} alt="إيصال الدفع" style={{ width:"100%", borderRadius:"8px" }} />}
            <button onClick={() => setOpen(false)} className="btn-ghost" style={{ marginTop:"14px", padding:"8px 24px" }}>إغلاق</button>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
