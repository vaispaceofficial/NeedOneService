import { Link, useLocation } from "react-router-dom";
import {
  Home,
  LayoutGrid,
  ShoppingBag,
  UserRound,
  Search,
  MapPin,
} from "lucide-react";
import "./mobile.css";

export function MobileAppShell({ children }: { children: React.ReactNode }) {
  const location = useLocation();

  const showBottomNav = [
    "/",
    "/services",
    "/marketplace",
    "/profile",
    "/cart",
  ].includes(location.pathname);

  const tabs = [
    { label: "Home", path: "/", icon: Home },
    { label: "Services", path: "/services", icon: LayoutGrid },
    { label: "Market", path: "/marketplace", icon: ShoppingBag },
    { label: "Profile", path: "/profile", icon: UserRound },
  ];

  return (
    <div className="nos-mobile-app">
      <header className="nos-mobile-header">
        <Link to="/" className="nos-mobile-brand">
          <img src="/images/logo.png" alt="Need One Service" />
        </Link>

        <Link to="/city-listings" className="nos-mobile-location">
          <MapPin size={17} />
          <span>Choose location</span>
        </Link>

        <Link to="/services" className="nos-mobile-search" aria-label="Search services">
          <Search size={21} />
        </Link>
      </header>

      <main className="nos-mobile-content">
        {children}
      </main>

      {showBottomNav && (
        <nav className="nos-mobile-bottom-nav">
          {tabs.map(({ label, path, icon: Icon }) => {
            const active =
              path === "/"
                ? location.pathname === "/"
                : location.pathname.startsWith(path);

            return (
              <Link
                key={path}
                to={path}
                className={`nos-mobile-tab${active ? " active" : ""}`}
              >
                <Icon size={21} strokeWidth={active ? 2.5 : 1.8} />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
}
