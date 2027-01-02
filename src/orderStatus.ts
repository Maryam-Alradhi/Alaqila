// ✅ مصدر واحد لألوان وأسماء حالات الطلب — نفس الحالة تطلع بنفس اللون والاسم بكل الصفحات
export const STATUS_COLORS: Record<string, string> = {
  pending: "#CBAE82", confirmed: "#22c55e", on_the_way: "#3b82f6",
  delivered: "#8b5cf6", collected: "#8b5cf6", rejected: "#ef4444",
};

export const STATUS_LABELS: Record<string, string> = {
  pending: "قيد المراجعة", confirmed: "مؤكد", on_the_way: "في الطريق",
  delivered: "تم التوصيل", collected: "تم الاستلام", rejected: "مرفوض",
};

export const STATUS_EMOJIS: Record<string, string> = {
  pending: "⏳", confirmed: "✅", on_the_way: "🚗", delivered: "📦", collected: "🤝", rejected: "❌",
};

export const isCompleted = (status: string) => status === "delivered" || status === "collected";

// الطلب اللي ألغاه العميل بنفسه يبين "ملغي" مو "مرفوض" — عشان ما يحسب إن المتجر رفضه
export const statusLabel = (order: any): string =>
  order?.status === "rejected" && order?.cancelledBy === "customer" ? "ملغي" : STATUS_LABELS[order?.status] || order?.status || "—";
