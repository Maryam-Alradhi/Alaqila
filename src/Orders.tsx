import { useContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { collection, query, where, onSnapshot, doc, getDoc } from "firebase/firestore";
import { db } from "./firebase";
import { useAuth } from "./AuthContext";
import { CartContext } from "./CartContext";
import { useToast } from "./Toast";
import ReturnRequestForm from "./ReturnRequestForm";
import { STATUS_COLORS, STATUS_EMOJIS, statusLabel, isCompleted } from "./orderStatus";
import { currentUnitPrice, stockOf } from "./pricing";

const TABS = [
  { key: "all",       label: "الكل",     match: (_: string) => true },
  { key: "active",    label: "الحالية",  match: (st: string) => !isCompleted(st) && st !== "rejected" },
  { key: "completed", label: "المستلمة", match: (st: string) => isCompleted(st) },
  { key: "cancelled", label: "الملغية",  match: (st: string) => st === "rejected" },
] as const;

export default function Orders() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { addToCart } = useContext(CartContext);
  const { showToast } = useToast();
  const [orders,  setOrders]  = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<string|null>(null);
  const [loadError, setLoadError] = useState(false);
  const [tab, setTab] = useState<typeof TABS[number]["key"]>("all");

  // ✅ إعادة الطلب: ناخذ السعر والتوفّر الحالي من المنتج، مو السعر القديم المحفوظ بالطلب
  const reorder = async (order: any) => {
    try {
      let added = 0, skipped = 0;
      for (const item of order.items || []) {
        const snap = await getDoc(doc(db, "products", item.id));
        const product = snap.exists() ? (snap.data() as any) : null;
        const price = product ? currentUnitPrice(product, item.selectedNecklaceType) : null;
        const stock = product ? stockOf(product) : 0;
        const qty = Math.min(Math.max(1, Number(item.quantity) || 1), stock);
        if (price === null || qty < 1) { skipped++; continue; }
        const line = { ...item, price, ...(Number.isFinite(stock) ? { maxStock: stock } : {}) };
        for (let i = 0; i < qty; i++) addToCart(line);
        added++;
      }
      if (!added) { showToast("منتجات هذا الطلب ما عادت متوفرة", "warning"); return; }
      showToast(skipped ? "أضفنا المتوفر للسلة — بعض المنتجات ما عادت متوفرة" : "تمت إضافة منتجات الطلب للسلة 🛒", skipped ? "warning" : "success");
      navigate("/cart");
    } catch { showToast("تعذّرت إعادة الطلب، حاولي مرة ثانية", "error"); }
  };

  useEffect(() => {
    // ✅ ننتظر فايربيس يتأكد من حالة تسجيل الدخول أول — وإلا أي تحديث صفحة يطردك لتسجيل الدخول
    // بالخطأ لأن "user" يكون فاضي لحظياً قبل ما فايربيس يرجع الجواب
    if (authLoading) return;
    if (!user) { navigate("/login"); return; }
    // ✅ تحديث لحظي: أول ما الأدمن يغيّر حالة الطلب لـ "تم التوصيل/الاستلام" يطلع هنا فوراً بدون تحديث الصفحة.
    // وبدون orderBy بالاستعلام (نرتّب بالمتصفح) عشان ما نعتمد على فهرس مركّب — لو الفهرس ناقص الصفحة كانت تطلع فاضية بصمت
    const q = query(collection(db, "orders"), where("userId", "==", user.uid));
    const unsub = onSnapshot(q, (snap) => {
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() })) as any[];
      list.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      setOrders(list); setLoadError(false); setLoading(false);
    }, () => { setLoadError(true); setLoading(false); });
    return unsub;
  }, [user, authLoading]);

  const shown = orders.filter(o => TABS.find(t => t.key === tab)!.match(o.status));

  if (loading) return (
    <div style={{ minHeight:"60vh", display:"flex", alignItems:"center", justifyContent:"center" }}>
      <div style={{ textAlign:"center" }}>
        <div className="animate-spin" style={{ width:"40px", height:"40px", border:"3px solid var(--border)", borderTop:"3px solid var(--gold)", borderRadius:"50%", margin:"0 auto 16px" }} />
        <p style={{ color:"var(--text-muted)" }}>جاري التحميل...</p>
      </div>
    </div>
  );

  return (
    <div style={{ minHeight:"100vh", background:"var(--bg)", padding:"32px 16px", direction:"rtl" }}>
      <div style={{ maxWidth:"680px", margin:"0 auto" }}>

        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:"6px", flexWrap:"wrap", gap:"10px" }}>
          <h1 className="font-display" style={{ color:"var(--gold)", fontSize:"22px", fontWeight:"800" }}>📦 طلباتي</h1>
          <button onClick={() => navigate("/shop")} className="btn-ghost" style={{ fontSize:"13px", padding:"8px 16px" }}>
            🛍️ تسوق مجدداً
          </button>
        </div>
        <p style={{ color:"var(--text-muted)", fontSize:"12px", marginBottom:"16px" }}>
          كل طلباتك هنا — اضغطي على الطلب عشان تشوفين التفاصيل، تتبعينه، تعيدين طلبه، أو تطلبين إرجاع بعد ما يوصلك.
        </p>

        <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:"8px", marginBottom:"18px" }}>
          {TABS.map(t => {
            const count = orders.filter(o => t.match(o.status)).length;
            const active = tab === t.key;
            return (
              <button key={t.key} onClick={() => setTab(t.key)} className="btn-3d" aria-pressed={active}
                style={{ padding:"10px 4px", borderRadius:"var(--radius)", border:`1.5px solid ${active?"var(--gold)":"var(--border)"}`, background:active?"var(--gold-dim)":"transparent", color:active?"var(--gold)":"var(--text-muted)", cursor:"pointer", fontWeight:"700", fontSize:"12px" }}>
                {t.label} <span style={{ opacity:0.7 }}>({count})</span>
              </button>
            );
          })}
        </div>

        {shown.length === 0 ? (
          <div className="card animate-slideUp" style={{ textAlign:"center", padding:"60px 20px" }}>
            <div style={{ fontSize:"56px", marginBottom:"16px" }}>{loadError ? "⚠️" : "📭"}</div>
            <h3 style={{ color:"var(--text)", marginBottom:"8px" }}>{loadError ? "تعذّر تحميل طلباتك" : orders.length === 0 ? "ما عندك طلبات بعد" : "ما في طلبات بهذا القسم"}</h3>
            <p style={{ color:"var(--text-muted)", marginBottom:"24px", fontSize:"12px" }}>أنتِ مسجّلة بحساب: <span dir="ltr" style={{ color:"var(--gold)" }}>{user?.email}</span> — الطلبات اللي تمت بحساب ثاني ما تظهر هنا</p>
            <button onClick={() => navigate("/shop")} className="btn-gold">تصفح المتجر ✦</button>
          </div>
        ) : (
          <div style={{ display:"flex", flexDirection:"column", gap:"12px" }}>
            {shown.map((order, i) => {
              const color = STATUS_COLORS[order.status] || "#888";
              const isOpen = expanded === order.id;
              return (
                <div key={order.id} className="animate-slideUp card" style={{ animationDelay:`${i*0.05}s`, padding:0, overflow:"hidden" }}>
                  {/* Header */}
                  <div onClick={() => setExpanded(isOpen ? null : order.id)}
                    style={{ padding:"16px 18px", cursor:"pointer", display:"flex", justifyContent:"space-between", alignItems:"center", gap:"12px" }}>
                    <div style={{ display:"flex", alignItems:"center", gap:"12px", flex:1, minWidth:0 }}>
                      <div style={{ width:"42px", height:"42px", borderRadius:"50%", background:color+"22", border:`1.5px solid ${color}44`, display:"flex", alignItems:"center", justifyContent:"center", fontSize:"18px", flexShrink:0 }}>
                        {STATUS_EMOJIS[order.status] || "📦"}
                      </div>
                      <div style={{ minWidth:0 }}>
                        <p style={{ color:"var(--gold)", fontWeight:"700", fontSize:"14px", margin:0 }}><bdi dir="ltr">#{order.orderNumber}</bdi></p>
                        <p style={{ color:"var(--text-muted)", fontSize:"11px", margin:"2px 0 0" }}>
                          {order.createdAt?.toDate?.()?.toLocaleDateString("ar-BH")||"—"} · {(order.items||[]).length} منتج
                        </p>
                      </div>
                    </div>
                    <div style={{ textAlign:"left", flexShrink:0 }}>
                      <p style={{ color:"var(--gold)", fontWeight:"800", fontSize:"15px", margin:0 }}>{(order.total||0).toFixed(3)} BD</p>
                      <span style={{ background:color+"22", color, fontSize:"10px", fontWeight:"700", padding:"2px 8px", borderRadius:"99px", border:`1px solid ${color}33` }}>
                        {statusLabel(order)}
                      </span>
                    </div>
                    <span style={{ color:"var(--text-muted)", fontSize:"18px", flexShrink:0, transform:isOpen?"rotate(180deg)":"rotate(0deg)", transition:"var(--transition)" }}>›</span>
                  </div>

                  {/* Expanded */}
                  {isOpen && (
                    <div style={{ borderTop:"1px solid var(--border)", padding:"16px 18px", background:"rgba(0,0,0,0.2)" }} className="animate-fadeIn">
                      {(order.items||[]).map((item:any,j:number) => (
                        <div key={j} style={{ padding:"8px 0", borderBottom:"1px solid var(--border)" }}>
                          <div style={{ display:"flex", gap:"10px", alignItems:"center" }}>
                            {item.image && <img src={item.image} style={{ width:"40px",height:"40px",objectFit:"cover",borderRadius:"8px",flexShrink:0 }} alt="" />}
                            <div style={{ flex:1 }}>
                              <p style={{ color:"var(--text)", fontSize:"13px", margin:0 }}>{item.name}{item.selectedSize&&` (م${item.selectedSize})`}{item.selectedNecklaceType&&` (${item.selectedNecklaceType})`}</p>
                              <p style={{ color:"var(--text-muted)", fontSize:"11px", margin:"2px 0 0" }}>× {item.quantity}</p>
                            </div>
                            <span style={{ color:"var(--gold)", fontSize:"13px", fontWeight:"700" }}>{(item.price*item.quantity).toFixed(3)} BD</span>
                          </div>
                          {Array.isArray(item.customization) && item.customization.length > 0 && (
                            <div style={{ marginTop:"6px", marginRight:"50px" }}>
                              {item.customization.map((c:any,ci:number)=>(
                                <p key={ci} style={{ color:"var(--gold)", fontSize:"11px", margin:0 }}>🎨 {c.label}: <span style={{ color:"var(--text-muted)" }}>{c.value}</span></p>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", paddingTop:"10px", marginTop:"4px", flexWrap:"wrap", gap:"8px" }}>
                        <div style={{ display:"flex", gap:"8px", flexWrap:"wrap" }}>
                          <button onClick={() => navigate(`/track/${order.orderNumber}`)} className="btn-3d"
                            style={{ padding:"8px 16px", background:"var(--gold-dim)", border:"1px solid var(--gold-border)", borderRadius:"var(--radius-sm)", color:"var(--gold)", cursor:"pointer", fontSize:"12px", fontWeight:"600", fontFamily:"inherit" }}>
                            📍 تتبع الطلب
                          </button>
                          <button onClick={() => reorder(order)} className="btn-3d"
                            style={{ padding:"8px 16px", background:"rgba(255,255,255,0.05)", border:"1px solid var(--border)", borderRadius:"var(--radius-sm)", color:"var(--text-dim)", cursor:"pointer", fontSize:"12px", fontWeight:"600", fontFamily:"inherit" }}>
                            🔁 إعادة الطلب
                          </button>
                        </div>
                        <span style={{ color:"var(--text)", fontWeight:"700", fontSize:"15px" }}>
                          {(order.total||0).toFixed(3)} BD
                        </span>
                      </div>
                      <div style={{ marginTop:"12px" }}>
                        <ReturnRequestForm order={order} />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
