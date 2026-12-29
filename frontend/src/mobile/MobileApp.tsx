import { useCallback, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import MobileHomePage from "./MobileHomePage";
import MobileSplash from "./MobileSplash";
import MobileOnboarding from "./MobileOnboarding";

type MobileScreen = "splash" | "onboarding" | "home";

export default function MobileApp() {
  const [screen, setScreen] = useState<MobileScreen>("splash");

  const handleSplashComplete = useCallback(() => {
    const completed = localStorage.getItem("nos_mobile_onboarding_completed");
    setScreen(completed === "true" ? "home" : "onboarding");
  }, []);

  const handleOnboardingComplete = useCallback(() => {
    localStorage.setItem("nos_mobile_onboarding_completed", "true");
    setScreen("home");
  }, []);

  return (
    <BrowserRouter>
      <div className="nos-mobile-app">
        {screen === "splash" && (
          <MobileSplash onComplete={handleSplashComplete} />
        )}

        {screen === "onboarding" && (
          <MobileOnboarding onComplete={handleOnboardingComplete} />
        )}

        {screen === "home" && (
          <Routes>
            <Route path="/" element={<MobileHomePage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        )}
      </div>
    </BrowserRouter>
  );
}
