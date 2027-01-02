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
export const TikTokIcon = ({ size = 20 }: Props) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z" /></svg>
);
