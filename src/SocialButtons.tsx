import whatsappIcon from "./assets/icons/whatsapp.png";
import instagramIcon from "./assets/icons/instagram.png";
import { TikTokIcon } from "./Icons";
import { INSTAGRAM_URL, TIKTOK_URL } from "./socialLinks";

// ✅ دوائر عائمة: ضغطة وحدة توصل لأي حساب — واتساب فوق، تحتها إنستغرام، وتحتها تيك توك
export default function SocialButtons({ whatsapp, aboveBottomNav }: { whatsapp: string; aboveBottomNav: boolean }) {
  const img = (src: string) => <img src={src} alt="" style={{ filter: "invert(1)" }} />;
  const items = [
    { label: "واتساب",   href: `https://wa.me/${whatsapp}`, background: "#25D366", icon: img(whatsappIcon) },
    { label: "إنستغرام", href: INSTAGRAM_URL, background: "linear-gradient(45deg,#f09433,#e6683c 25%,#dc2743 50%,#cc2366 75%,#bc1888)", icon: img(instagramIcon) },
    { label: "تيك توك",  href: TIKTOK_URL, background: "#000", icon: <TikTokIcon /> },
  ];
  return (
    <div className={`social-fabs${aboveBottomNav ? " above-nav" : ""}`}>
      {items.map(i => (
        <a key={i.label} href={i.href} target="_blank" rel="noreferrer" aria-label={i.label} title={i.label}
          className="social-fab" style={{ background: i.background }}>
          {i.icon}
        </a>
      ))}
    </div>
  );
}
