import { useLocation, useNavigate } from "react-router-dom";
import { StoreIcon, OrdersIcon, TrackIcon, CartIcon, UserIcon } from "./Icons";

// ✅ شريط تنقل سفلي للجوال فقط — يخلي "طلباتي" و"تتبع الطلب" ظاهرة دايماً بدل ما تكون مخفية داخل قائمة الحساب
export default function BottomNav({ cartCount, loggedIn }: { cartCount: number; loggedIn: boolean }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const items = [
    { path: "/shop",   label: "المتجر",     Icon: StoreIcon },
    { path: "/orders", label: "طلباتي",     Icon: OrdersIcon },
    { path: "/track",  label: "تتبع الطلب", Icon: TrackIcon },
    { path: "/cart",   label: "السلة",      Icon: CartIcon, badge: cartCount },
    { path: loggedIn ? "/profile" : "/login", label: loggedIn ? "حسابي" : "دخول", Icon: UserIcon },
  ];

  return (
    <nav className="bottom-nav" aria-label="التنقل الرئيسي">
      {items.map(({ path, label, Icon, badge }) => {
        const active = pathname === path || pathname.startsWith(path + "/");
        return (
          <button key={path} onClick={() => navigate(path)} className={active ? "active" : ""} aria-current={active ? "page" : undefined}>
            <span className="bottom-nav-icon">
              <Icon />
              {!!badge && <span className="count-badge">{badge}</span>}
            </span>
            <span>{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
