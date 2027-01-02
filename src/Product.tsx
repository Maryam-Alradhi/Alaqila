import { useEffect, useState, useContext, useRef } from "react";
import { createPortal } from "react-dom";
import { useParams, useNavigate } from "react-router-dom";
import { doc, getDoc } from "firebase/firestore";
import { db } from "./firebase";
import { CartContext } from "./CartContext";
import { WishlistContext } from "./WishlistContext";
import ProductReviews from "./ProductReviews";
import StockAlertButton from "./StockAlertButton";
import { getActiveDiscount, getDiscountedPrice } from "./pricing";
import { useToast } from "./Toast";

function Product() {
  const { id } = useParams();
  const [product, setProduct] = useState<any>(null);
  const [notFound, setNotFound] = useState(false);
  const navigate = useNavigate();
  const { cart, addToCart } = useContext(CartContext);
  const { isWishlisted, toggleWishlist } = useContext(WishlistContext);
  const { showToast } = useToast();
  const [activeImage, setActiveImage] = useState(0);
  const [customValues, setCustomValues] = useState<Record<number, string>>({});
  const [showConfirm, setShowConfirm] = useState(false);
  const [ringSize, setRingSize] = useState("");
  const [selectedType, setSelectedType] = useState<{ name: string; price: number } | null>(null);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    if (!id) return;
    setActiveImage(0);
    setRingSize("");
    setSelectedType(null);
    setProduct(null); setNotFound(false);
    getDoc(doc(db, "products", id)).then(snap => {
      if (snap.exists()) setProduct({ id: snap.id, ...snap.data() });
      else setNotFound(true);
    }).catch(() => setNotFound(true));
  }, [id]);

  if (notFound)
    return (
      <div style={{ textAlign: "center", padding: "80px 20px" }}>
        <h2 style={{ color: "var(--gold)", marginBottom: "8px" }}>المنتج غير موجود</h2>
        <p style={{ color: "var(--text-muted)", marginBottom: "20px" }}>ممكن يكون انحذف أو الرابط غير صحيح</p>
        <button onClick={() => navigate("/shop")} className="btn-gold">العودة للمتجر</button>
      </div>
    );
  if (!product)
    return <h2 style={{ color: "var(--gold)", textAlign: "center", marginTop: "80px" }}>جاري التحميل...</h2>;

  // ✅ منتج مصنوع حسب الطلب (customizable) ما يخضع لمخزون إطلاقاً — دايماً متاح للطلب
  const isSoldOut = product.customizable ? false : product.sizes
    ? Object.values(product.sizes).every((q: any) => Number(q) === 0)
    : Number(product.quantity ?? 0) === 0;

  // Stock level
  const stockLevel = product.sizes
    ? Object.values(product.sizes).reduce((s: number, q: any) => s + Number(q), 0)
    : Number(product.quantity ?? 0);

  const stockColor = stockLevel === 0 ? "#ef4444" : stockLevel <= 3 ? "#CBAE82" : "#22c55e";
  const stockLabel = stockLevel === 0
    ? "نفذ المخزون"
    : stockLevel <= 3
      ? `⚠️ باقي ${stockLevel} فقط!`
      : `✅ متوفر (${stockLevel} قطعة)`;

  // ✅ Check how many already in cart for this product
  const getCartQty = () => {
    return cart
      .filter((item: any) => item.id === product.id)
      .reduce((s: number, item: any) => s + (item.quantity || 0), 0);
  };

  // ✅ Get available stock — منتجات قديمة فيها مقاسات نجمعها لرقم واحد
  // ✅ مصنوع حسب الطلب = بلا حد أقصى (رقم كبير جداً بدل ما نربط الحد بمخزون وهمي)
  const getAvailableStock = (): number => {
    if (product.customizable) return Infinity;
    if (product.sizes) return Object.values(product.sizes).reduce((s: number, q: any) => s + Number(q), 0);
    return Number(product.quantity ?? 0);
  };

  const galleryImages: string[] = Array.isArray(product.images) && product.images.length > 0
    ? product.images
    : [product.image].filter(Boolean);

  // ✅ فيديو + كل الصور بمعرض واحد قابل للتنقل — الغلاف المختار (coverType) يطلع أول عنصر
  const videoItem = product.video ? { type: "video" as const, src: product.video } : null;
  const imageItems = galleryImages.map(src => ({ type: "image" as const, src }));
  const mediaItems: { type: "video" | "image"; src: string }[] = videoItem
    ? (product.coverType === "video" ? [videoItem, ...imageItems] : [...imageItems, videoItem])
    : imageItems;
  const activeMedia = mediaItems[Math.min(activeImage, mediaItems.length - 1)];

  const goToMedia = (delta: number) => {
    setActiveImage(prev => {
      const total = mediaItems.length;
      if (total === 0) return prev;
      return ((prev + delta) % total + total) % total;
    });
  };

  const handleTouchStart = (e: React.TouchEvent) => { touchStartX.current = e.touches[0].clientX; };
  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(dx) < 40) return;
    goToMedia(dx > 0 ? -1 : 1); // سحب لليمين = السابق، سحب لليسار = التالي
  };

  const customFields: { label: string; required: boolean }[] = product.customizable && Array.isArray(product.customFields) ? product.customFields : [];

  // ✅ خواتم غير مخصصة — نطلب مقاس العميل كنص حر بدل نظام المقاسات القديم
  const needsRingSize = product.category === "rings" && !product.customizable;

  // ✅ سلاسل بأنواع مختلفة الأسعار — العميل لازم يختار نوع قبل الإضافة للسلة
  const necklaceTypes: { name: string; price: number }[] = Array.isArray(product.necklaceTypes) ? product.necklaceTypes : [];
  const needsNecklaceType = product.category === "necklace" && necklaceTypes.length > 0;
  const minTypePrice = needsNecklaceType ? Math.min(...necklaceTypes.map(t => Number(t.price) || 0)) : null;
  // ✅ الخصم ما يطبّق على منتجات أنواع السلسلة (سعرها يتحدد بالنوع المختار نفسه)
  const activeDiscount = needsNecklaceType ? 0 : getActiveDiscount(product);
  const finalPrice = needsNecklaceType ? null : getDiscountedPrice(product);
  const displayPrice = needsNecklaceType ? (selectedType ? selectedType.price : minTypePrice) : finalPrice;

  const missingRequiredField = () => customFields.some((field, i) => field.required && !customValues[i]?.trim());

  const buildCustomizationPayload = () =>
    customFields
      .map((field, i) => ({ label: field.label, value: (customValues[i] || "").trim() }))
      .filter(f => f.value !== "");

  const proceedToAddToCart = () => {
    const customization = product.customizable ? buildCustomizationPayload() : undefined;
    addToCart({
      ...product,
      ...(Number.isFinite(getAvailableStock()) ? { maxStock: getAvailableStock() } : {}),
      ...(needsRingSize ? { selectedSize: ringSize.trim() } : {}),
      ...(needsNecklaceType && selectedType ? { selectedNecklaceType: selectedType.name, price: selectedType.price } : {}),
      ...(!needsNecklaceType && activeDiscount > 0 ? { price: finalPrice } : {}),
      ...(customization && customization.length ? { customization } : {}),
    });
    showToast(`تمت إضافة "${product.name}" للسلة 🛒`, "success");
  };

  return (
    <div style={{ background: "var(--bg)", minHeight: "100vh", padding: "40px 16px", display: "flex", flexDirection: "column", alignItems: "center" }}>
      <div style={{
        display: "flex", gap: "40px", flexWrap: "wrap", alignItems: "flex-start",
        background: "var(--bg-card)", padding: "28px", borderRadius: "20px",
        border: "1px solid var(--border)", maxWidth: "860px", width: "100%",
      }}>
        {/* Media */}
        <div style={{ flex: "1 1 280px", maxWidth: "360px", margin: "0 auto" }}>
          {activeMedia ? (
            <>
              <div style={{ position: "relative" }} onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}>
                {activeMedia.type === "video" ? (
                  <video key={activeMedia.src} src={activeMedia.src} autoPlay loop muted playsInline
                    style={{ width: "100%", aspectRatio: "1", objectFit: "cover", borderRadius: "14px", boxShadow: "0 0 25px rgba(203,174,130,0.25)", opacity: isSoldOut ? 0.4 : 1, transition: "opacity 0.3s ease" }} />
                ) : (
                  <img src={activeMedia.src} alt={product.name}
                    style={{ width: "100%", aspectRatio: "1", objectFit: "cover", borderRadius: "14px", boxShadow: "0 0 25px rgba(203,174,130,0.25)", opacity: isSoldOut ? 0.4 : 1, transition: "opacity 0.3s ease" }} />
                )}
                {mediaItems.length > 1 && (
                  <>
                    <button onClick={() => goToMedia(-1)} className="btn-3d"
                      style={{ position: "absolute", top: "50%", right: "8px", transform: "translateY(-50%)", width: "34px", height: "34px", borderRadius: "50%", background: "rgba(0,0,0,0.55)", border: "1px solid rgba(255,255,255,0.2)", color: "#fff", cursor: "pointer", fontSize: "16px", display: "flex", alignItems: "center", justifyContent: "center" }}>‹</button>
                    <button onClick={() => goToMedia(1)} className="btn-3d"
                      style={{ position: "absolute", top: "50%", left: "8px", transform: "translateY(-50%)", width: "34px", height: "34px", borderRadius: "50%", background: "rgba(0,0,0,0.55)", border: "1px solid rgba(255,255,255,0.2)", color: "#fff", cursor: "pointer", fontSize: "16px", display: "flex", alignItems: "center", justifyContent: "center" }}>›</button>
                  </>
                )}
              </div>
              {mediaItems.length > 1 && (
                <div style={{ display: "flex", gap: "8px", marginTop: "10px", flexWrap: "wrap", justifyContent: "center" }}>
                  {mediaItems.map((m, i) => (
                    <div key={i} onClick={() => setActiveImage(i)}
                      style={{ width: "56px", height: "56px", borderRadius: "8px", cursor: "pointer", border: activeImage === i ? "2px solid var(--gold)" : "2px solid transparent", opacity: activeImage === i ? 1 : 0.65, transition: "all 0.2s", overflow: "hidden", position: "relative", background: "#000" }}>
                      {m.type === "video" ? (
                        <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "18px" }}>🎬</div>
                      ) : (
                        <img src={m.src} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                      )}
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div style={{ width: "100%", aspectRatio: "1", borderRadius: "14px", background: "var(--bg-elevated)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-muted)" }}>
              لا توجد صورة
            </div>
          )}
        </div>

        {/* Details */}
        <div style={{ color: "white", flex: "1 1 240px" }}>
          <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "10px" }}>
            <h1 className="font-display" style={{ color: "var(--gold)", marginBottom: "8px", fontSize: "clamp(20px,4vw,28px)" }}>{product.name}</h1>
            <button onClick={() => toggleWishlist(product.id)} className="btn-3d"
              style={{ flexShrink: 0, width: "38px", height: "38px", borderRadius: "50%", background: "rgba(255,255,255,0.06)", border: "1px solid var(--border-strong)", color: isWishlisted(product.id) ? "#ef4444" : "var(--text-dim)", cursor: "pointer", fontSize: "18px", display: "flex", alignItems: "center", justifyContent: "center" }}>
              {isWishlisted(product.id) ? "♥" : "♡"}
            </button>
          </div>
          <h2 style={{ color: "var(--text)", marginBottom: "12px", fontSize: "clamp(16px,3vw,22px)", display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            {needsNecklaceType ? (
              !selectedType ? `يبدأ من ${displayPrice} BD` : `${displayPrice} BD`
            ) : activeDiscount > 0 ? (
              <>
                <span style={{ background: "rgba(239,68,68,0.15)", color: "#ef4444", fontSize: "12px", fontWeight: "800", padding: "2px 8px", borderRadius: "6px" }}>-{activeDiscount}%</span>
                <span style={{ color: "var(--text-muted)", textDecoration: "line-through", fontSize: "15px" }}>{product.price} BD</span>
                <span>{finalPrice!.toFixed(3)} BD</span>
              </>
            ) : `${product.price} BD`}
          </h2>

          {/* Stock badge — ما يظهر للمنتجات المصنوعة حسب الطلب (بلا مخزون أصلاً) */}
          {!product.customizable && (
            <span style={{
              display: "inline-block", padding: "4px 12px", borderRadius: "20px",
              background: stockColor + "22", color: stockColor,
              border: `1px solid ${stockColor}44`, fontSize: "13px",
              fontWeight: "bold", marginBottom: "16px", marginLeft: "8px",
            }}>
              {stockLabel}
            </span>
          )}

          {/* Gender badge — اختياري */}
          {["female","male","kids"].includes(product.gender) && (
            <span style={{
              display: "inline-block", padding: "4px 12px", borderRadius: "20px",
              background: "rgba(255,255,255,0.06)", color: "var(--text)",
              border: "1px solid var(--border-strong)", fontSize: "13px",
              fontWeight: "bold", marginBottom: "16px",
            }}>
              {product.gender === "female" ? " نسائي" : product.gender === "male" ? " رجالي" : "👶 أطفال"}
            </span>
          )}

          {/* Ring size — free text, only for non-customized rings */}
          {needsRingSize && (
            <div style={{ marginBottom: "16px" }}>
              <label style={{ display: "block", color: "var(--text-dim)", fontSize: "13px", marginBottom: "6px" }}>
                مقاسك <span style={{ color: "#ef4444" }}>*</span>
              </label>
              <input className="inp" value={ringSize}
                onChange={e => setRingSize(e.target.value)}
                placeholder="مثال: 17" />
            </div>
          )}

          {/* نوع السلسلة — لازم يختار العميل عشان نحدد السعر */}
          {needsNecklaceType && (
            <div style={{ marginBottom: "16px" }}>
              <label style={{ display: "block", color: "var(--text-dim)", fontSize: "13px", marginBottom: "8px" }}>
                نوع السلسلة <span style={{ color: "#ef4444" }}>*</span>
              </label>
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                {necklaceTypes.map((t, i) => (
                  <button key={i} onClick={() => setSelectedType(t)} className="btn-3d"
                    style={{
                      padding: "9px 16px", borderRadius: "10px",
                      border: `2px solid ${selectedType?.name === t.name ? "var(--gold)" : "var(--border-strong)"}`,
                      background: selectedType?.name === t.name ? "rgba(203,174,130,0.12)" : "transparent",
                      color: selectedType?.name === t.name ? "var(--gold)" : "var(--text-dim)",
                      cursor: "pointer", fontSize: "13px", fontWeight: "700", fontFamily: "inherit",
                    }}>
                    {t.name} — {t.price} BD
                  </button>
                ))}
              </div>
            </div>
          )}

          {product.description && (
            <p style={{ color: "var(--text-dim)", fontSize: "14px", marginBottom: "20px", lineHeight: "1.7", background: "var(--bg)", padding: "12px 14px", borderRadius: "10px", border: "1px solid var(--border)" }}>
              {product.description}
            </p>
          )}
          {!product.description && (
            <p style={{ color: "var(--text-muted)", fontSize: "13px", marginBottom: "20px", lineHeight: "1.6" }}>
              قطعة أنيقة تضيف لمسة فخمة لإطلالتك ✦
            </p>
          )}

          {/* Customization fields */}
          {customFields.length > 0 && (
            <div style={{ marginBottom: "20px", background: "rgba(203,174,130,0.05)", border: "1px solid rgba(203,174,130,0.2)", borderRadius: "12px", padding: "14px" }}>
              <p style={{ color: "var(--gold)", fontSize: "13px", fontWeight: "bold", marginBottom: "10px" }}>🎨 خيارات الصياغة حسب الطلب</p>
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                {customFields.map((field, i) => (
                  <div key={i}>
                    <label style={{ display: "block", color: "var(--text-dim)", fontSize: "12px", marginBottom: "5px" }}>
                      {field.label} {field.required && <span style={{ color: "#ef4444" }}>*</span>}
                    </label>
                    <input className="inp" value={customValues[i] || ""}
                      onChange={e => setCustomValues(v => ({ ...v, [i]: e.target.value }))}
                      placeholder={field.label} />
                  </div>
                ))}
              </div>
              <p style={{ color: "#CBAE82", fontSize: "11px", marginTop: "10px", lineHeight: "1.6" }}>
                ⏱️ يستغرق تنفيذ الصياغة حسب الطلب من أسبوع إلى أسبوعين، وسنتواصل معك لتأكيد التفاصيل قبل التنفيذ.
              </p>
            </div>
          )}

          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            {isSoldOut ? (
              <StockAlertButton productId={product.id} productName={product.name} />
            ) : (
              <button onClick={() => {
                if (needsRingSize && !ringSize.trim()) { showToast("أدخل مقاسك أولاً ⚠️", "warning"); return; }
                if (needsNecklaceType && !selectedType) { showToast("اختر نوع السلسلة أولاً ⚠️", "warning"); return; }

                // ✅ Check stock vs cart quantity before adding
                const available = getAvailableStock();
                const inCart = getCartQty();

                if (inCart >= available) {
                  showToast(`لا يمكن إضافة أكثر من ${available} قطعة من هذا المنتج ❌`, "error");
                  return;
                }

                if (product.customizable) {
                  if (missingRequiredField()) { showToast("عبّي كل حقول التخصيص الإلزامية ⚠️", "warning"); return; }
                  setShowConfirm(true);
                  return;
                }

                proceedToAddToCart();
              }} className="btn-3d" style={{ padding: "12px 28px", borderRadius: "12px", border: "none", background: "var(--gold-gradient)", color: "#000", fontWeight: "bold", cursor: "pointer", fontSize: "15px" }}>
                {product.customizable ? "اطلب الصياغة حسب الطلب 🎨" : "أضف للسلة 🛒"}
              </button>
            )}
            <button onClick={() => navigate("/shop")} className="btn-3d" style={{ padding: "12px 20px", borderRadius: "12px", border: "1px solid var(--border-strong)", background: "transparent", color: "var(--text-dim)", cursor: "pointer" }}>
              ← رجوع
            </button>
          </div>

          {/* ✅ Show cart qty warning */}
          {(() => {
            const available = getAvailableStock();
            const inCart = getCartQty();
            if (!product.customizable && inCart > 0 && available > 0) {
              return (
                <p style={{ color: "#CBAE82", fontSize: "12px", marginTop: "10px" }}>
                  🛒 لديك {inCart} في السلة — متبقي {available - inCart} قطعة
                </p>
              );
            }
            return null;
          })()}
        </div>
      </div>

      <ProductReviews productId={product.id} productName={product.name} />

      {/* ── Customization confirmation modal ── */}
      {showConfirm && createPortal(
        <>
          <div onClick={() => setShowConfirm(false)}
            style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.8)", backdropFilter: "blur(6px)", zIndex: 500 }} />
          <div style={{ position: "fixed", inset: 0, zIndex: 501, overflowY: "auto", padding: "40px 16px" }}>
            <div onClick={e => e.stopPropagation()}
              style={{ background: "var(--bg-card)", border: "1px solid rgba(203,174,130,0.3)", borderRadius: "18px", padding: "26px 22px", width: "100%", maxWidth: "380px", margin: "0 auto", textAlign: "center", direction: "rtl" }}>
              <div style={{ fontSize: "40px", marginBottom: "10px" }}>🎨</div>
              <h3 style={{ color: "var(--gold)", fontSize: "17px", marginBottom: "10px" }}>طلب تخصيص خاص</h3>
              <p style={{ color: "var(--text)", fontSize: "13px", lineHeight: "1.8", marginBottom: "18px" }}>
                هذا المنتج يُصنّع حسب طلبك، ويستغرق التنفيذ من <strong style={{ color: "var(--gold)" }}>أسبوع إلى أسبوعين</strong>.
                سيتواصل معك فريقنا لتأكيد كل التفاصيل قبل البدء بالتنفيذ.
                <br />هل توافق على المتابعة؟
              </p>
              <div style={{ display: "flex", gap: "10px" }}>
                <button onClick={() => setShowConfirm(false)} className="btn-3d"
                  style={{ flex: 1, padding: "12px", background: "transparent", border: "1px solid var(--border-strong)", borderRadius: "10px", color: "var(--text-dim)", cursor: "pointer", fontSize: "13px" }}>
                  إلغاء
                </button>
                <button onClick={() => { setShowConfirm(false); proceedToAddToCart(); navigate("/checkout"); }} className="btn-3d"
                  style={{ flex: 1, padding: "12px", background: "var(--gold-gradient)", border: "none", borderRadius: "10px", color: "#000", fontWeight: "bold", cursor: "pointer", fontSize: "13px" }}>
                  أوافق، أكمل الطلب ✅
                </button>
              </div>
            </div>
          </div>
        </>,
        document.body
      )}
    </div>
  );
}

export default Product;
