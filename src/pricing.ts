// ✅ الخصم يصير غير فعّال تلقائياً بعد تاريخ الانتهاء (discountEndsAt) بدون أي تدخل يدوي —
// نحسبها وقت العرض بس، فما يحتاج أحد يرجع يصفّر حقل discount بنفسه بعد ما تنتهي مدة العرض
export function getActiveDiscount(product: any): number {
  const d = Number(product?.discount) || 0;
  if (d <= 0) return 0;
  if (product?.discountEndsAt) {
    const end = new Date(`${product.discountEndsAt}T23:59:59`);
    if (!isNaN(end.getTime()) && Date.now() > end.getTime()) return 0;
  }
  return Math.min(99, d);
}

// ✅ المخزون المتاح — المنتج المصنوع حسب الطلب بلا حد
export function stockOf(product: any): number {
  if (product?.customizable) return Infinity;
  if (product?.sizes) return Object.values(product.sizes).reduce<number>((s, q) => s + Number(q), 0);
  return Number(product?.quantity ?? 0);
}

// ✅ سعر القطعة الحالي من بيانات المنتج (يشمل الخصم ونوع السلسلة) — null يعني النوع المختار ما عاد موجود
export function currentUnitPrice(product: any, necklaceType?: string | null): number | null {
  const types = Array.isArray(product?.necklaceTypes) ? product.necklaceTypes : [];
  if (product?.category === "necklace" && types.length > 0) {
    const t = types.find((x: any) => x.name === necklaceType);
    return t ? Number(t.price) : null;
  }
  return getDiscountedPrice(product);
}

export function getDiscountedPrice(product: any): number {
  const discount = getActiveDiscount(product);
  const base = Number(product?.price) || 0;
  return discount > 0 ? Math.max(0, base * (1 - discount / 100)) : base;
}
