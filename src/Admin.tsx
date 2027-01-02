import { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { collection, deleteDoc, doc, query, orderBy, onSnapshot, writeBatch, increment, getDoc, serverTimestamp, deleteField } from "firebase/firestore";
import { signOut } from "firebase/auth";
import { db, auth } from "./firebase";
import { useToast } from "./Toast";
import { awardLoyaltyBalance } from "./LoyaltyService";
import { STATUS_COLORS as statusColors } from "./orderStatus";
import ManageProducts from "./ManageProducts";
import CustomizationManager from "./CustomizationManager";
import NotificationSettings from "./NotificationSettings";
import ReceiptViewer from "./ReceiptViewer";
import { waLink, buildStatusEmailHtml } from "./emailTemplates";
import { sendEmail } from "./notify";
import StoreSettings from "./StoreSettings";
import Customers from "./Customers";
import Notifications from "./Notifications";
import ReviewsManager from "./ReviewsManager";
import ReturnRequestsManager from "./ReturnRequestsManager";

// ── أيقونات القائمة الجانبية ──
import ordersIcon from "./assets/icons/orders.png";
import productsIcon from "./assets/icons/products.png";
import customizationIcon from "./assets/icons/customization.png";
import customersIcon from "./assets/icons/customers.png";
import notificationsIcon from "./assets/icons/notifications.png";
import statisticsIcon from "./assets/icons/statistics.png";
import reviewsIcon from "./assets/icons/quality.png";
import returnsIcon from "./assets/icons/customer-service.png";
import settingIcon from "./assets/icons/setting.png";
import orderAlertsIcon from "./assets/icons/order-alerts.png";
import whatsappIcon from "./assets/icons/whatsapp.png";
// ── أيقونات حالة الطلب ──
import pendingIcon from "./assets/icons/pending.png";
import confirmedIcon from "./assets/icons/confirmed.png";
import onTheWayIcon from "./assets/icons/on_the_way.png";
import deliveredIcon from "./assets/icons/delivered.png";
import collectedIcon from "./assets/icons/collected.png";
import rejectedIcon from "./assets/icons/rejected.png";

type Tab = "orders"|"products"|"customization"|"customers"|"stats"|"notifications"|"orderAlerts"|"store"|"reviews"|"returns";
type OrderStatus = "pending"|"confirmed"|"on_the_way"|"delivered"|"collected"|"rejected";

const deliverySteps = ["pending","confirmed","on_the_way","delivered"];
const pickupSteps   = ["pending","confirmed","collected"];
// ✅ الطلبات النشطة تحتاج متابعة يومية، والمكتملة (سجل) نخليها بعيدة عن الواجهة الافتراضية عشان ما تصير مزدحمة
const ACTIVE_STATUSES  = ["pending","confirmed","on_the_way"];
const HISTORY_STATUSES = ["delivered","collected","rejected"];

const statusLabels: Record<string,string> = {
  pending:"بانتظار المراجعة", confirmed:"مؤكد",
  on_the_way:"في الطريق", delivered:"تم التوصيل",
  collected:"تم الاستلام", rejected:"مرفوض",
};
// ✅ نص بسيط — يُستخدم بالرسائل النصية (توست) اللي ما تقدر تعرض صورة
const statusEmojis: Record<string,string> = {
  pending:"⏳", confirmed:"✅", on_the_way:"🚗",
  delivered:"📦", collected:"🤝", rejected:"❌",
};
// ✅ صور — تُستخدم بكل مكان نقدر نعرض فيه <img> بدل نص
const statusIcons: Record<string,string> = {
  pending:pendingIcon, confirmed:confirmedIcon, on_the_way:onTheWayIcon,
  delivered:deliveredIcon, collected:collectedIcon, rejected:rejectedIcon,
};

const paymentStatusLabels: Record<string,string> = {
  cod: "لم يُدفع بعد (كاش عند الاستلام)",
  balance: "مدفوع بالكامل من الرصيد",
};

// ✅ إشعار بريدي للعميل عند تغيّر حالة الطلب — بس للحالات الثلاث المهمة، عشان نوفر حصة EmailJS المجانية
// يعمل فقط لو ضُبطت مفاتيح EmailJS بملف .env، وإلا يتجاهل الإرسال بصمت بدون ما يوقف تحديث الطلب
async function sendOrderStatusEmail(order: any, status: OrderStatus) {
  if (!["confirmed","on_the_way","rejected"].includes(status)) return;
  const email = order?.customer?.email;
  if (!email) return;
  const statusLabel = statusLabels[status] || status;
  const paymentLabel = paymentStatusLabels[order.paymentMethod] || "مدفوع بتحويل (طلب قديم)";
  const text = `مرحباً ${order.customer?.name || "عميلنا"}، حالة طلبك رقم ${order.orderNumber}: ${statusLabel}. الإجمالي: ${Number(order.total || 0).toFixed(3)} BD.`;
  // sendEmail ما يرمي خطأ أبداً — فشل الإيميل ما يوقف تحديث حالة الطلب
  await sendEmail(email, `${statusLabel} — طلبك رقم ${order.orderNumber}`, text, buildStatusEmailHtml({
    orderNumber: order.orderNumber, customerName: order.customer?.name, statusLabel, paymentLabel, total: Number(order.total || 0), status,
  }));
}
const navItems: { key: Tab; icon: string; label: string; group?: string }[] = [
  { key:"orders",        icon:ordersIcon,          label:"الطلبات",         group:"main" },
  { key:"products",      icon:productsIcon,        label:"المنتجات",        group:"main" },
  { key:"customization", icon:customizationIcon,   label:"صياغة حسب الطلب",         group:"main" },
  { key:"customers",     icon:customersIcon,       label:"العملاء",         group:"main" },
  { key:"reviews",       icon:reviewsIcon,         label:"التقييمات",       group:"main" },
  { key:"returns",       icon:returnsIcon,         label:"طلبات الإرجاع",   group:"main" },
  { key:"notifications", icon:notificationsIcon,   label:"الإشعارات",       group:"main" },
  { key:"stats",         icon:statisticsIcon,      label:"الإحصائيات",      group:"main" },
  { key:"store",         icon:settingIcon,         label:"إعدادات المتجر",  group:"settings" },
  { key:"orderAlerts",   icon:orderAlertsIcon, label:"إشعارات الطلبات",group:"settings" },
];

export default function Admin() {
  const navigate = useNavigate();
  const [tab,         setTab]         = useState<Tab>("orders");
  const [orders,      setOrders]      = useState<any[]>([]);
  const [filter,      setFilter]      = useState("active");
  const [orderSearch, setOrderSearch] = useState("");
  const [loading,     setLoading]     = useState(true);
  // ✅ على الجوال القائمة الجانبية درج منزلق فوق المحتوى (مغلق افتراضياً) بدل ما تضغط المحتوى
  const [isMobile, setIsMobile] = useState(() => typeof window !== "undefined" && window.matchMedia("(max-width: 820px)").matches);
  const [sidebarOpen, setSidebarOpen] = useState(() => !(typeof window !== "undefined" && window.matchMedia("(max-width: 820px)").matches));
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 820px)");
    const onChange = (e: MediaQueryListEvent) => { setIsMobile(e.matches); setSidebarOpen(!e.matches); };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  const { showToast } = useToast();

  // ✅ Fix: single onSnapshot for ALL orders — replaces getDocs + separate pending listener
  const unsubRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const q = query(collection(db,"orders"), orderBy("createdAt","desc"));
    const unsub = onSnapshot(q, snap => {
      setOrders(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      setLoading(false);
    }, () => { setLoading(false); });
    unsubRef.current = unsub;
    return () => unsub();
  }, []);

  // ✅ Derived from orders state — no extra listener needed
  const pendingCount = orders.filter(o => o.status === "pending").length;

  // ✅ يضيف (+1) أو يخصم (-1) كميات الطلب من المخزون ضمن نفس العملية
  const adjustStock = async (batch: ReturnType<typeof writeBatch>, order: any, sign: 1 | -1) => {
    for (const item of (order.items || [])) {
      if (!item?.id || item.customizable) continue;
      const ref = doc(db,"products",item.id);
      const snap = await getDoc(ref);
      if (!snap.exists()) continue;
      const data: any = snap.data() || {};
      const size = typeof item.selectedSize === "string" ? item.selectedSize : null;
      const delta = increment(sign * (item.quantity || 0));
      if (data.sizes && size && data.sizes[size] !== undefined) batch.update(ref, { [`sizes.${size}`]: delta });
      else batch.update(ref, { quantity: delta });
    }
  };

  // ✅ يرجّع (+1) أو يخصم مرة ثانية (-1) المبلغ اللي دفعه العميل من رصيده
  const adjustBalance = async (batch: ReturnType<typeof writeBatch>, order: any, sign: 1 | -1) => {
    const paid = Number(order.balanceDiscount || 0);
    if (paid <= 0 || !order.userId) return false;
    const userRef = doc(db,"users",order.userId);
    if (!(await getDoc(userRef)).exists()) return false;
    batch.update(userRef, { balance: increment(sign * paid) });
    batch.update(doc(db,"orders",order.id), { balanceRefunded: sign === 1 });
    return true;
  };

  const updateStatus = async (id: string, status: OrderStatus) => {
    try {
      const order = orders.find(o => o.id === id);
      if (!order) return;

      // ✅ لو العميل ألغى بنفسه فالكمية رجعت من طرفه — ما نعتبر الطلب "مخصوم" وإلا ينحسب المخزون زيادة
      const stockTaken = !!order.stockDeducted && !(order.status === "rejected" && order.cancelledBy === "customer");

      const batch = writeBatch(db);
      // ✅ نسجّل مين رفض/ألغى الطلب (الأدمن ولا العميل نفسه) — عشان ما يلتبس عليك لو طلب "نشط" فجأة صار مرفوض
      batch.update(doc(db,"orders",id), status==="rejected"
        ? { status, cancelledBy:"admin", cancelledAt:serverTimestamp() }
        : { status, ...(order.cancelledBy ? { cancelledBy:deleteField(), cancelledAt:deleteField() } : {}) });
      // ✅ نسجّل وقت الاكتمال بالضبط — تحتاجه خدمة طلبات الإرجاع (نافذة 15 يوم من هذا التاريخ)
      if (status === "delivered" || status === "collected") {
        batch.update(doc(db,"orders",id), { completedAt: serverTimestamp() });
      }

      if (order.stockDeducted && !stockTaken) batch.update(doc(db,"orders",id), { stockDeducted: false });

      // عند التأكيد: قلّل الكمية لو ما كانت مخصومة
      if (status === "confirmed" && !stockTaken) {
        await adjustStock(batch, order, -1);
        batch.update(doc(db,"orders",id), { stockDeducted: true });
      }

      // عند الرفض: استرجع الكمية (فقط لو مخصومة) ورجّع الرصيد المستخدم
      let refunded = false;
      if (status === "rejected") {
        if (stockTaken) {
          await adjustStock(batch, order, 1);
          batch.update(doc(db,"orders",id), { stockDeducted: false });
        }
        if (!order.balanceRefunded) refunded = await adjustBalance(batch, order, 1);
      } else if (order.status === "rejected" && order.balanceRefunded) {
        await adjustBalance(batch, order, -1);
      }

      await batch.commit();

      showToast(`${statusEmojis[status]} ${statusLabels[status]}`, "success");
      // ✅ تنبيه واضح إن الكمية رجعت تلقائياً للمخزون — ما يحتاج الأدمن يعدّلها يدوياً
      if (status === "rejected" && stockTaken) {
        showToast("📦 تم إرجاع كمية المنتجات للمخزون تلقائياً", "info");
      }
      if (refunded) showToast(`💰 رجع ${Number(order.balanceDiscount).toFixed(3)} BD لرصيد العميل`, "info");

      // ✅ إشعار العميل بالإيميل (لو مفعّل ومتوفر إيميله بالطلب)
      sendOrderStatusEmail(order, status);

      // Award loyalty balance when order is completed
      if (status === "delivered" || status === "collected") {
        const reward = await awardLoyaltyBalance({ ...order, status, id });
        if (reward) showToast(`🎁 تم إضافة ${reward} BD كرصيد مكافأة للعميل`, "success");
      }
    } catch { showToast("فشل التحديث", "error"); }
  };

  // ✅ الرفض عملية حساسة (ترجع الكمية وترسل إيميل للعميل) — نتأكد قبل ما ننفذها
  const rejectOrder = (id: string) => {
    if (!window.confirm("هل أنت متأكدة من رفض هذا الطلب؟ راح ترجع الكمية للمخزون ويوصل إيميل للعميل.")) return;
    updateStatus(id, "rejected");
  };

  // ✅ ترجيع رصيد طلب ألغاه العميل بنفسه (العميل ما يقدر يزيد رصيده، فالأدمن يرجّعه)
  const refundBalance = async (order: any) => {
    try {
      const batch = writeBatch(db);
      if (!(await adjustBalance(batch, order, 1))) { showToast("ما لقينا حساب العميل", "error"); return; }
      await batch.commit();
      showToast(`💰 رجع ${Number(order.balanceDiscount).toFixed(3)} BD لرصيد العميل`, "success");
    } catch { showToast("فشل ترجيع الرصيد", "error"); }
  };

  const deleteOrder = async (id: string) => {
    const order = orders.find(o => o.id === id);
    // ✅ حذف طلب لسا ما وصل: نرجّع كميته ورصيده قبل لا يختفي
    const active = !!order && ACTIVE_STATUSES.includes(order.status);
    if (!window.confirm(active ? "تأكيد الحذف؟ الطلب لسا نشط — راح ترجع كميته للمخزون." : "تأكيد الحذف؟")) return;
    try {
      const batch = writeBatch(db);
      if (active && order.stockDeducted) await adjustStock(batch, order, 1);
      if (active && !order.balanceRefunded) await adjustBalance(batch, order, 1);
      batch.delete(doc(db,"orders",id));
      await batch.commit();
      if (order?.hasReceipt) deleteDoc(doc(db,"orderReceipts",id)).catch(() => {});
      showToast("تم الحذف", "info");
    } catch { showToast("فشل الحذف", "error"); }
  };

  const exportCSV = () => {
    const header = ["رقم الطلب","الاسم","الهاتف","العنوان","الدفع","النوع","الحالة","الإجمالي","التاريخ"];
    const rows = filtered.map(o => [
      o.orderNumber||"", o.customer?.name||"", o.customer?.phone||"",
      o.customer?.address||"", o.paymentMethod==="balance"?"رصيد":o.paymentMethod==="cod"?"كاش":"تحويل",
      o.deliveryType==="delivery"?"توصيل":"استلام",
      statusLabels[o.status]||o.status, (o.total||0).toFixed(3),
      o.createdAt?.toDate?.()?.toLocaleDateString("ar-BH")||"",
    ]);
    // ✅ تنظيف الخلايا: يحمي من حقن المعادلات (خلية تبدأ بـ = + - @ تنفّذ كمعادلة بإكسل) ويحافظ على الأعمدة لو النص فيه فاصلة/سطر/علامة اقتباس
    const cell = (v: unknown) => {
      let t = String(v ?? "");
      if (/^[=+\-@\t\r]/.test(t)) t = "'" + t;
      return `"${t.replace(/"/g, '""')}"`;
    };
    const csv = [header,...rows].map(r=>r.map(cell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF"+csv],{type:"text/csv;charset=utf-8;"}));
    const a = document.createElement("a");
    a.href = url;
    a.download = `orders-${Date.now()}.csv`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("تم التصدير 📊","success");
  };

  const filtered = orders
    .filter(o => {
      if (filter==="all") return true;
      if (filter==="active") return ACTIVE_STATUSES.includes(o.status);
      if (filter==="history") return HISTORY_STATUSES.includes(o.status);
      return o.status===filter;
    })
    .filter(o => {
      if (!orderSearch.trim()) return true;
      const q = orderSearch.toLowerCase();
      return o.orderNumber?.toLowerCase().includes(q) || o.customer?.name?.toLowerCase().includes(q) || o.customer?.phone?.includes(q);
    });

  const totalRevenue = orders.filter(o=>o.status!=="rejected").reduce((s,o)=>s+(o.total||0),0);
  const todayRevenue = orders.filter(o=>o.status!=="rejected"&&o.createdAt?.toDate?.()?.toDateString()===new Date().toDateString()).reduce((s,o)=>s+(o.total||0),0);
  const doneCount    = orders.filter(o=>o.status==="delivered"||o.status==="collected").length;

  const SIDEBAR_W = sidebarOpen ? "220px" : "60px";
  const mobileDrawer = isMobile;   // جوال: الدرج fixed، وإذا انقفل يختفي كلياً

  return (
    <div style={{ display:"flex", minHeight:"100vh", background:"var(--bg)", direction:"rtl", fontFamily:"'Cairo',sans-serif" }}>

      {/* ── Sidebar ── */}
      {mobileDrawer && sidebarOpen && (
        <div onClick={()=>setSidebarOpen(false)} style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.6)", zIndex:90 }} />
      )}
      <div style={{
        width:SIDEBAR_W, minHeight:"100vh", background:"var(--bg-2)",
        borderLeft:"1px solid var(--border)", flexShrink:0,
        display: mobileDrawer && !sidebarOpen ? "none" : "flex", flexDirection:"column",
        transition:"width 0.25s cubic-bezier(0.4,0,0.2,1)",
        overflow:"hidden",
        ...(mobileDrawer ? { position:"fixed", top:0, right:0, bottom:0, height:"100dvh", zIndex:100, boxShadow:"-8px 0 30px rgba(0,0,0,0.6)" } : { position:"sticky", top:0, height:"100vh" }),
      }}>
        <div style={{ padding:"18px 14px", borderBottom:"1px solid var(--border)", display:"flex", alignItems:"center", gap:"10px", minHeight:"64px" }}>
          <div className="icon-badge-3d" style={{ width:"32px", height:"32px", borderRadius:"50%", display:"flex", alignItems:"center", justifyContent:"center", fontSize:"16px", flexShrink:0 }}>💍</div>
          {sidebarOpen && <span className="font-display" style={{ color:"var(--gold)", fontWeight:"700", fontSize:"15px", whiteSpace:"nowrap" }}>لوحة العقيلة</span>}
          <button onClick={()=>setSidebarOpen(!sidebarOpen)} style={{ marginRight:"auto", background:"none", border:"none", color:"var(--text-muted)", cursor:"pointer", fontSize:"16px", flexShrink:0, padding:"4px" }}>
            {sidebarOpen ? "◄" : "►"}
          </button>
        </div>

        <div style={{ flex:1, padding:"10px 8px", display:"flex", flexDirection:"column", gap:"2px", overflowY:"auto" }}>
          {["main","settings"].map(group => (
            <div key={group}>
              {sidebarOpen && (
                <p style={{ color:"var(--text-muted)", fontSize:"10px", fontWeight:"700", textTransform:"uppercase", letterSpacing:"0.08em", padding:"10px 8px 4px" }}>
                  {group==="main"?"الرئيسية":"الإعدادات"}
                </p>
              )}
              {navItems.filter(n=>n.group===group).map(item => {
                const active = tab === item.key;
                return (
                  <button key={item.key} onClick={()=>{ setTab(item.key); if (mobileDrawer) setSidebarOpen(false); }} title={item.label} className="btn-3d"
                    style={{
                      width:"100%", padding: sidebarOpen ? "10px 12px" : "10px", borderRadius:"10px",
                      border:"none", background:active?"rgba(203,174,130,0.12)":"transparent",
                      color:active?"var(--gold)":"var(--text-muted)",
                      cursor:"pointer", fontSize:"13px", fontWeight:active?"700":"500",
                      display:"flex", alignItems:"center", gap:"10px",
                      transition:"var(--transition)", fontFamily:"inherit",
                      position:"relative", textAlign:"right",
                    }}
                    onMouseEnter={e => !active && (e.currentTarget.style.background="rgba(255,255,255,0.04)")}
                    onMouseLeave={e => !active && (e.currentTarget.style.background="transparent")}>
                    <img src={item.icon} alt="" style={{ width:"18px", height:"18px", flexShrink:0, objectFit:"contain", filter:"invert(1)" }} />
                    {sidebarOpen && <span style={{ whiteSpace:"nowrap" }}>{item.label}</span>}
                    {item.key==="notifications" && pendingCount>0 && (
                      <span style={{ marginRight:"auto", background:"#ef4444", color:"white", borderRadius:"99px", padding:"1px 6px", fontSize:"10px", fontWeight:"800", minWidth:"18px", textAlign:"center" }}>
                        {pendingCount}
                      </span>
                    )}
                    {active && <div style={{ position:"absolute", left:0, top:"20%", height:"60%", width:"3px", background:"var(--gold)", borderRadius:"0 4px 4px 0" }} />}
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        <div style={{ padding:"10px 8px", borderTop:"1px solid var(--border)" }}>
          <button onClick={async ()=>{ await signOut(auth); navigate("/"); }} title="تسجيل الخروج" className="btn-3d"
            style={{ width:"100%", padding: sidebarOpen?"10px 12px":"10px", borderRadius:"10px", border:"none", background:"transparent", color:"#ef4444", cursor:"pointer", fontSize:"13px", display:"flex", alignItems:"center", gap:"10px", fontFamily:"inherit", transition:"var(--transition)" }}
            onMouseEnter={e => e.currentTarget.style.background="rgba(239,68,68,0.08)"}
            onMouseLeave={e => e.currentTarget.style.background="transparent"}>
            <span style={{ fontSize:"16px", flexShrink:0 }}>🚪</span>
            {sidebarOpen && <span>خروج</span>}
          </button>
        </div>
      </div>

      {/* ── Main content ── */}
      <div style={{ flex:1, minWidth:0, display:"flex", flexDirection:"column" }}>
        <div style={{ background:"var(--bg-2)", borderBottom:"1px solid var(--border)", padding: isMobile ? "0 12px" : "0 20px", height:"64px", display:"flex", alignItems:"center", justifyContent:"space-between", gap:"12px", position:"sticky", top:0, zIndex:40 }}>
          {isMobile && (
            <button onClick={()=>setSidebarOpen(true)} aria-label="القائمة" style={{ background:"var(--gold-dim)", border:"1px solid var(--gold-border)", color:"var(--gold)", borderRadius:"10px", width:"40px", height:"40px", fontSize:"20px", cursor:"pointer", flexShrink:0 }}>☰</button>
          )}
          <h2 className="font-display" style={{ color:"var(--text)", fontSize:"16px", fontWeight:"700", margin:0, display:"flex", alignItems:"center", gap:"8px", flex: isMobile ? 1 : undefined }}>
            <img src={navItems.find(n=>n.key===tab)?.icon} alt="" style={{ width:"18px", height:"18px", objectFit:"contain", filter:"invert(1)" }} />
            {navItems.find(n=>n.key===tab)?.label}
          </h2>
          <div style={{ display:"flex", alignItems:"center", gap:"10px" }}>
            {pendingCount>0 && (
              <div onClick={()=>setTab("notifications")} style={{ display:"flex", alignItems:"center", gap:"6px", background:"rgba(239,68,68,0.1)", border:"1px solid rgba(239,68,68,0.3)", borderRadius:"99px", padding:"5px 12px", cursor:"pointer", animation:"goldGlow 2s ease-in-out infinite" }}>
                <span style={{ fontSize:"14px" }}>🔔</span>
                <span style={{ color:"#ef4444", fontSize:"12px", fontWeight:"700" }}>{pendingCount} طلب جديد</span>
              </div>
            )}
            <div style={{ background:"var(--gold-dim)", border:"1px solid var(--gold-border)", borderRadius:"99px", padding:"5px 12px", display:"flex", alignItems:"center", gap:"6px" }}>
              <span style={{ color:"var(--gold)", fontSize:"12px", fontWeight:"700" }}>أدمن</span>
            </div>
          </div>
        </div>

        <div style={{ flex:1, padding:"24px 20px", maxWidth:"1000px", width:"100%", margin:"0 auto" }}>

          {/* ── Stats ── */}
          {tab==="stats" && (
            <div className="animate-fadeIn">
              <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(150px,1fr))", gap:"14px", marginBottom:"24px" }}>
                {[
                  {label:"إجمالي الطلبات",  val:orders.length,               icon:"📋", c:"#3b82f6"},
                  {label:"بانتظار المراجعة",val:pendingCount,                 icon:"⏳", c:"#CBAE82"},
                  {label:"تم التسليم",       val:doneCount,                    icon:"✅", c:"#22c55e"},
                  {label:"إيرادات اليوم",   val:todayRevenue.toFixed(3)+" BD",icon:"📅", c:"#a78bfa"},
                  {label:"إجمالي الإيرادات",val:totalRevenue.toFixed(3)+" BD",icon:"💰", c:"#CBAE82"},
                ].map(s=>(
                  <div key={s.label} className="card" style={{ textAlign:"center", border:`1px solid ${s.c}22` }}>
                    <div style={{ fontSize:"26px", marginBottom:"6px" }}>{s.icon}</div>
                    <div style={{ color:s.c, fontSize:"20px", fontWeight:"900", lineHeight:1.2 }}>{s.val}</div>
                    <div style={{ color:"var(--text-muted)", fontSize:"11px", marginTop:"4px" }}>{s.label}</div>
                  </div>
                ))}
              </div>
              {(() => {
                const map: Record<string,{name:string;qty:number;revenue:number}> = {};
                orders.filter(o=>o.status!=="rejected").forEach(o=>(o.items||[]).forEach((item:any)=>{
                  if (!map[item.name]) map[item.name]={name:item.name,qty:0,revenue:0};
                  map[item.name].qty+=(item.quantity||0); map[item.name].revenue+=(item.price||0)*(item.quantity||0);
                }));
                const top = Object.values(map).sort((a,b)=>b.qty-a.qty).slice(0,6);
                if (!top.length) return null;
                return (
                  <div className="card">
                    <p className="section-title">🏆 أكثر المنتجات مبيعاً</p>
                    {top.map((p,i)=>(
                      <div key={p.name} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"8px 0", borderBottom:i<top.length-1?"1px solid var(--border)":"none" }}>
                        <div style={{ display:"flex", alignItems:"center", gap:"10px" }}>
                          <span style={{ background:"var(--gold-dim)", color:"var(--gold)", borderRadius:"50%", width:"22px", height:"22px", display:"flex", alignItems:"center", justifyContent:"center", fontSize:"10px", fontWeight:"800" }}>{i+1}</span>
                          <span style={{ color:"var(--text-dim)", fontSize:"13px" }}>{p.name}</span>
                        </div>
                        <div style={{ display:"flex", gap:"12px" }}>
                          <span style={{ color:"var(--gold)", fontWeight:"700", fontSize:"13px" }}>{p.qty} قطعة</span>
                          <span style={{ color:"var(--text-muted)", fontSize:"12px" }}>{p.revenue.toFixed(3)} BD</span>
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>
          )}

          {tab==="products"      && <div className="animate-fadeIn"><ManageProducts /></div>}
          {tab==="customization" && <div className="animate-fadeIn"><CustomizationManager /></div>}
          {tab==="customers"     && <div className="animate-fadeIn"><Customers /></div>}
          {tab==="reviews"       && <div className="animate-fadeIn"><ReviewsManager /></div>}
          {tab==="returns"       && <div className="animate-fadeIn"><ReturnRequestsManager /></div>}
          {tab==="notifications" && <div className="animate-fadeIn"><Notifications /></div>}
          {tab==="orderAlerts"   && <div className="animate-fadeIn"><NotificationSettings /></div>}
          {tab==="store"         && <div className="animate-fadeIn"><StoreSettings /></div>}

          {/* ── Orders ── */}
          {tab==="orders" && (
            <div className="animate-fadeIn">
              <div style={{ display:"flex", gap:"10px", marginBottom:"14px", flexWrap:"wrap" }}>
                <input className="inp" placeholder="🔍 بحث برقم الطلب أو الاسم أو الهاتف..."
                  value={orderSearch} onChange={e=>setOrderSearch(e.target.value)} style={{ flex:1, minWidth:"180px" }} />
                <button onClick={exportCSV} className="btn-3d"
                  style={{ padding:"10px 14px", background:"rgba(34,197,94,0.1)", border:"1px solid rgba(34,197,94,0.3)", borderRadius:"var(--radius-sm)", color:"#22c55e", cursor:"pointer", fontSize:"12px", fontWeight:"700", fontFamily:"inherit", whiteSpace:"nowrap" }}>
                  📤 تصدير CSV
                </button>
              </div>

              <div style={{ display:"flex", gap:"6px", flexWrap:"wrap", marginBottom:"16px" }}>
                {["active","pending","confirmed","on_the_way","history","delivered","collected","rejected","all"].map(f=>{
                  const isGroup = f==="active" || f==="history" || f==="all";
                  const count = f==="active" ? orders.filter(o=>ACTIVE_STATUSES.includes(o.status)).length
                    : f==="history" ? orders.filter(o=>HISTORY_STATUSES.includes(o.status)).length
                    : f==="all" ? orders.length
                    : orders.filter(o=>o.status===f).length;
                  const label = f==="active" ? "🔵 نشطة" : f==="history" ? "📁 السجل (مكتملة)" : f==="all" ? "الكل" : statusLabels[f];
                  return (
                    <button key={f} onClick={()=>setFilter(f)} className="btn-3d"
                      style={{ padding:"5px 12px", borderRadius:"99px", border:"1px solid var(--border)", background:filter===f?"var(--gold)":"transparent", color:filter===f?"#000":"var(--text-muted)", cursor:"pointer", fontSize:"11px", fontWeight:filter===f?"700":"400", fontFamily:"inherit", transition:"var(--transition)", display:"inline-flex", alignItems:"center", gap:"5px" }}>
                      {!isGroup && <img src={statusIcons[f]} alt="" style={{ width:"13px", height:"13px", objectFit:"contain", filter:filter===f?"none":"invert(1)" }} />}
                      {label}
                      <span style={{ opacity:0.6 }}>({count})</span>
                    </button>
                  );
                })}
              </div>

              {loading && (
                <div style={{ textAlign:"center", padding:"60px" }}>
                  <div className="animate-spin" style={{ width:"36px", height:"36px", border:"3px solid var(--border)", borderTop:"3px solid var(--gold)", borderRadius:"50%", margin:"0 auto 12px" }} />
                  <p style={{ color:"var(--text-muted)" }}>جاري التحميل...</p>
                </div>
              )}
              {!loading && filtered.length===0 && <p style={{ color:"var(--text-muted)", textAlign:"center", padding:"60px" }}>لا توجد طلبات 📭</p>}

              <div style={{ display:"flex", flexDirection:"column", gap:"12px" }}>
                {filtered.map((order,i) => {
                  const customer = order.customer||{};
                  const items    = order.items||[];
                  const isDel    = order.deliveryType==="delivery";
                  const steps    = isDel ? deliverySteps : pickupSteps;
                  const curIdx   = steps.indexOf(order.status);
                  const c        = statusColors[order.status]||"#888";

                  return (
                    <div key={order.id} className="animate-slideUp card" style={{ animationDelay:`${i*0.03}s`, padding:0, overflow:"hidden", border:`1px solid ${order.status==="pending"?"rgba(203,174,130,0.3)":"var(--border)"}` }}>
                      <div style={{ padding:"16px 18px", display:"flex", justifyContent:"space-between", flexWrap:"wrap", gap:"10px", background:order.status==="pending"?"rgba(203,174,130,0.04)":"transparent" }}>
                        <div>
                          <div style={{ display:"flex", alignItems:"center", gap:"8px", flexWrap:"wrap" }}>
                            <span style={{ color:"var(--gold)", fontWeight:"800", fontSize:"14px" }}><bdi dir="ltr">#{order.orderNumber}</bdi></span>
                            <span style={{ background:c+"22", color:c, padding:"2px 10px", borderRadius:"99px", fontSize:"10px", border:`1px solid ${c}33`, fontWeight:"700", display:"inline-flex", alignItems:"center", gap:"5px" }}>
                              <img src={statusIcons[order.status]} alt="" style={{ width:"12px", height:"12px", objectFit:"contain", filter:"invert(1)" }} />
                              {statusLabels[order.status]}
                            </span>
                            {order.status==="pending" && (
                              <span style={{ background:"rgba(203,174,130,0.15)", color:"#CBAE82", padding:"2px 8px", borderRadius:"99px", fontSize:"10px", border:"1px solid rgba(203,174,130,0.3)", fontWeight:"700" }}>
                                🔔 يحتاج مراجعة
                              </span>
                            )}
                            {order.status==="rejected" && order.cancelledBy==="customer" && (
                              <span style={{ background:"rgba(59,130,246,0.12)", color:"#60a5fa", padding:"2px 8px", borderRadius:"99px", fontSize:"10px", border:"1px solid rgba(59,130,246,0.3)", fontWeight:"700" }}>
                                🙋 ألغاه العميل بنفسه
                              </span>
                            )}
                          </div>
                          <p style={{ color:"var(--text-muted)", fontSize:"11px", marginTop:"4px", margin:"4px 0 0" }}>
                            {order.createdAt?.toDate?.()?.toLocaleString("ar-BH")||"—"}
                          </p>
                        </div>
                        <div style={{ textAlign:"left" }}>
                          <div style={{ color:"var(--gold)", fontWeight:"900", fontSize:"18px" }}>{(order.total||0).toFixed(3)} BD</div>
                          <div style={{ color:"var(--text-muted)", fontSize:"11px" }}>{isDel?"🚗 توصيل":"🤝 استلام"}</div>
                        </div>
                      </div>

                      <div style={{ padding:"10px 18px", background:"rgba(0,0,0,0.2)", borderTop:"1px solid var(--border)", display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(130px,1fr))", gap:"6px", fontSize:"12px" }}>
                        <span style={{ color:"var(--text-dim)" }}>👤 {customer.name||"—"}</span>
                        <a href={`tel:${customer.phone}`} style={{ color:"#3b82f6", textDecoration:"none" }}>📞 {customer.phone||"—"}</a>
                        {customer.address && <span style={{ color:"var(--text-dim)" }}>📍 {customer.address}</span>}
                        <span style={{ color:"var(--text-dim)" }}>💳 {order.paymentMethod==="balance"?"رصيد":order.paymentMethod==="cod"?"كاش":"تحويل (طلب قديم)"}</span>
                        {order.hasReceipt && <ReceiptViewer orderNumber={order.orderNumber || order.id} />}
                      </div>

                      <div style={{ padding:"10px 18px", borderTop:"1px solid var(--border)" }}>
                        {items.map((item:any,j:number)=>(
                          <div key={j} style={{ padding:"5px 0", borderBottom:"1px solid rgba(255,255,255,0.04)" }}>
                            <div style={{ display:"flex", alignItems:"center", gap:"10px" }}>
                              {item.image && <img src={item.image} loading="lazy" decoding="async" alt="" style={{ width:"34px",height:"34px",objectFit:"cover",borderRadius:"6px",flexShrink:0 }} />}
                              <span style={{ flex:1, color:"var(--text-dim)", fontSize:"12px" }}>{item.name}{item.selectedSize&&` (م${item.selectedSize})`}{item.selectedNecklaceType&&` (${item.selectedNecklaceType})`} × {item.quantity}</span>
                              <span style={{ color:"var(--gold)", fontSize:"12px", fontWeight:"700" }}>{(item.price*item.quantity).toFixed(3)} BD</span>
                            </div>
                            {Array.isArray(item.customization) && item.customization.length > 0 && (
                              <div style={{ marginTop:"4px", marginRight:"44px", background:"rgba(203,174,130,0.06)", border:"1px solid rgba(203,174,130,0.2)", borderRadius:"6px", padding:"4px 8px" }}>
                                {item.customization.map((c:any,ci:number)=>(
                                  <p key={ci} style={{ color:"var(--gold)", fontSize:"11px", margin:0, fontWeight:"700" }}>🎨 {c.label}: <span style={{ color:"var(--text-dim)", fontWeight:"400" }}>{c.value}</span></p>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                        {order.deliveryFee>0 && (
                          <div style={{ display:"flex", justifyContent:"space-between", color:"var(--text-muted)", fontSize:"12px", padding:"4px 0" }}>
                            <span>🚗 رسوم توصيل</span><span>{(order.deliveryFee).toFixed(3)} BD</span>
                          </div>
                        )}
                      </div>

                      {/* ✅ الشريط يقدر يتقدم بس للمرحلة الجاية مباشرة (idx === curIdx+1) — يشتغل كزر
                          "انتقل للمرحلة الجاية"، بس ما يقدر يرجع للخلف أو يقفز مرحلة — يمنع نفس ثغرة
                          "رجوع الطلب المكتمل لقيد الانتظار" اللي صارت قبل، بدون ما يعطّل الاستخدام العادي */}
                      {order.status!=="rejected" && (
                        <div style={{ padding:"10px 18px", borderTop:"1px solid var(--border)", display:"flex", gap:"4px", overflowX:"auto" }}>
                          {steps.map((step,idx)=>{
                            const isNext = idx === curIdx + 1;
                            return (
                              <div key={step} onClick={isNext ? () => updateStatus(order.id, step as OrderStatus) : undefined}
                                style={{ flex:1, minWidth:"60px", textAlign:"center", padding:"6px 4px", borderRadius:"8px",
                                  background:idx<=curIdx?"rgba(203,174,130,0.1)":"transparent",
                                  border:`1px solid ${idx<=curIdx?"var(--gold-border)":isNext?"var(--gold-border)":"var(--border)"}`,
                                  color:idx<=curIdx?"var(--gold)":isNext?"var(--text)":"var(--text-muted)",
                                  fontSize:"10px", cursor:isNext?"pointer":"default", whiteSpace:"nowrap", transition:"var(--transition)", fontWeight:idx===curIdx?"700":"400",
                                  display:"flex", flexDirection:"column", alignItems:"center", gap:"3px",
                                  opacity:isNext?1:idx<=curIdx?1:0.6 }}>
                                <img src={statusIcons[step]} alt="" style={{ width:"14px", height:"14px", objectFit:"contain", filter:"invert(1)" }} />
                                {statusLabels[step]}
                              </div>
                            );
                          })}
                        </div>
                      )}

                      <div style={{ padding:"10px 18px", borderTop:"1px solid var(--border)", display:"flex", gap:"6px", flexWrap:"wrap" }}>
                        {order.status==="pending" && <>
                          <button onClick={()=>updateStatus(order.id,"confirmed")} className="btn-3d" style={ab("#22c55e")}>✅ قبول</button>
                          <button onClick={()=>rejectOrder(order.id)}  className="btn-3d" style={ab("#ef4444")}>❌ رفض</button>
                        </>}
                        {order.status==="rejected" && (
                          <button onClick={()=>updateStatus(order.id,"pending")} className="btn-3d" style={ab("#CBAE82")}>↩️ استرجاع الطلب</button>
                        )}
                        {order.status==="rejected" && order.userId && Number(order.balanceDiscount)>0 && !order.balanceRefunded && (
                          <button onClick={()=>refundBalance(order)} className="btn-3d" style={ab("#CBAE82")}>💰 رجّعي الرصيد ({Number(order.balanceDiscount).toFixed(3)} BD)</button>
                        )}
                        {order.status==="confirmed"  && isDel  && <button onClick={()=>updateStatus(order.id,"on_the_way")} className="btn-3d" style={ab("#3b82f6")}>🚗 خرج للتوصيل</button>}
                        {order.status==="on_the_way"            && <button onClick={()=>updateStatus(order.id,"delivered")}  className="btn-3d" style={ab("#8b5cf6")}>📦 تم التوصيل</button>}
                        {order.status==="confirmed"  && !isDel  && <button onClick={()=>updateStatus(order.id,"collected")}  className="btn-3d" style={ab("#8b5cf6")}>🤝 تم الاستلام</button>}
                        {/* ✅ لسا ما وصل الطلب فعلياً (مؤكد أو بالطريق) — نخلي فرصة نرفضه لو صار خطأ، قبل ما يوصل ويصير نهائي */}
                        {(order.status==="confirmed" || order.status==="on_the_way") && (
                          <button onClick={()=>rejectOrder(order.id)} className="btn-3d" style={ab("#ef4444")}>❌ رفض</button>
                        )}
                        <a href={waLink(customer.phone)} target="_blank" rel="noreferrer" className="btn-3d"
                          style={{...ab("#25D366"),textDecoration:"none",display:"inline-flex",alignItems:"center",gap:"5px"}}>
                          <img src={whatsappIcon} alt="" style={{ width:"12px", height:"12px", objectFit:"contain", filter:"invert(1)" }} /> واتساب
                        </a>
                        <button onClick={()=>deleteOrder(order.id)} className="btn-3d" style={{...ab("#ef4444"),marginRight:"auto"}}>🗑️ حذف</button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const ab = (c:string):React.CSSProperties=>({
  padding:"6px 13px", borderRadius:"8px", cursor:"pointer",
  fontSize:"11px", fontWeight:"700", background:c+"18",
  color:c, border:`1px solid ${c}33`, fontFamily:"inherit",
});
