// ✅ أيقونات موحّدة للتنقل — خطية وتاخذ لون النص (currentColor) فتتلون تلقائياً حسب الحالة
type Props = { size?: number; filled?: boolean };

const base = (size: number) => ({
  width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor",
  strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true,
});

export const StoreIcon = ({ size = 22 }: Props) => (
  <svg {...base(size)}><path d="M6 3h12l3 6-9 12L3 9z" /><path d="M3 9h18M9 3 7.5 9 12 21l4.5-12L15 3" /></svg>
);
export const OrdersIcon = ({ size = 22 }: Props) => (
  <svg {...base(size)}><path d="M21 8 12 3 3 8v8l9 5 9-5z" /><path d="M3 8l9 5 9-5M12 13v8M7.5 5.5l9 5" /></svg>
);
export const TrackIcon = ({ size = 22 }: Props) => (
  <svg {...base(size)}><path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11z" /><circle cx="12" cy="10" r="2.6" /></svg>
);
export const CartIcon = ({ size = 22 }: Props) => (
  <svg {...base(size)}><path d="M5 8h14l-1.2 12H6.2z" /><path d="M9 10V6a3 3 0 0 1 6 0v4" /></svg>
);
export const UserIcon = ({ size = 22 }: Props) => (
  <svg {...base(size)}><circle cx="12" cy="8" r="4" /><path d="M4 21c1.2-4 4.4-6 8-6s6.8 2 8 6" /></svg>
);
export const HeartIcon = ({ size = 22, filled }: Props) => (
  <svg {...base(size)} fill={filled ? "currentColor" : "none"}><path d="M12 20s-8-4.6-8-10.4A4.6 4.6 0 0 1 12 6.7a4.6 4.6 0 0 1 8 2.9C20 15.4 12 20 12 20z" /></svg>
);
