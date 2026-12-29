import { useEffect } from "react";

interface MobileSplashProps {
  onComplete: () => void;
}

export default function MobileSplash({
  onComplete,
}: MobileSplashProps) {
  useEffect(() => {
    const timer = window.setTimeout(onComplete, 2200);
    return () => window.clearTimeout(timer);
  }, [onComplete]);

  return (
    <main className="nos-mobile-splash">
      <div className="nos-mobile-splash-content">
        <img
          src="/images/webVerticalLogo.png"
          alt="Need One Service"
        />
        <h1>Need One Service</h1>
        <p>Everything you need, all in one place.</p>
        <div className="nos-mobile-splash-loader" />
      </div>
      <span className="nos-mobile-splash-footer">
        SERVICES · PROFESSIONALS · MARKETPLACE
      </span>
    </main>
  );
}
