import { useState } from "react";
import {
  ArrowRight,
  BriefcaseBusiness,
  GraduationCap,
  Store,
  UserRound,
  Users,
  ShieldCheck,
  ShoppingBag,
  MapPin,
  Wrench,
  BookOpen,
  CheckCircle2,
  Sparkles,
} from "lucide-react";

interface MobileOnboardingProps {
  onComplete: () => void;
}

const slides = [
  {
    eyebrow: "WELCOME TO",
    title: "Everything you need, in one place.",
    description:
      "Discover trusted services, skilled professionals, products, learning opportunities and more with Need One Service.",
    icon: Sparkles,
    features: [
      { icon: Wrench, label: "Find services" },
      { icon: ShoppingBag, label: "Explore marketplace" },
      { icon: BookOpen, label: "Discover learning" },
    ],
  },
  {
    eyebrow: "EXPLORE MORE",
    title: "One app. Many possibilities.",
    description:
      "Explore services around you, connect with professionals, discover products and access opportunities from one convenient app.",
    icon: MapPin,
    features: [
      { icon: MapPin, label: "Discover nearby" },
      { icon: Users, label: "Connect with people" },
      { icon: ShieldCheck, label: "Manage your activity" },
    ],
  },
  {
    eyebrow: "SIX WAYS TO CONNECT",
    title: "Choose the role that fits you.",
    description:
      "Need One Service has dedicated accounts and experiences for each type of participant.",
    icon: Users,
    features: [
      { icon: UserRound, label: "User – Find and book services" },
      { icon: BriefcaseBusiness, label: "Professional – Offer your expertise" },
      { icon: Store, label: "Vendor – Manage city listings" },
      { icon: ShoppingBag, label: "Seller – Sell products" },
      { icon: GraduationCap, label: "Student – Access learning" },
      { icon: ShieldCheck, label: "Admin – Manage the platform" },
    ],
  },
  {
    eyebrow: "GETTING STARTED",
    title: "Your journey starts here.",
    description:
      "Explore as a guest, or create an account to access features for your chosen role.",
    icon: CheckCircle2,
    features: [
      { icon: UserRound, label: "Choose your account role" },
      { icon: CheckCircle2, label: "Complete the required details" },
      { icon: ShieldCheck, label: "Verify your account if required" },
      { icon: ArrowRight, label: "Sign in and access your dashboard" },
    ],
  },
];

export default function MobileOnboarding({
  onComplete,
}: MobileOnboardingProps) {
  const [currentSlide, setCurrentSlide] = useState(0);
  const slide = slides[currentSlide];
  const SlideIcon = slide.icon;
  const isLastSlide = currentSlide === slides.length - 1;

  function next() {
    if (isLastSlide) {
      onComplete();
      return;
    }

    setCurrentSlide((value) => value + 1);
  }

  return (
    <main className="nos-mobile-onboarding">
      <header className="nos-onboarding-header">
        <img src="/images/logo.png" alt="Need One Service" />
        <button type="button" onClick={onComplete}>
          Skip
        </button>
      </header>

      <section className="nos-onboarding-content" key={currentSlide}>
        <div className="nos-onboarding-illustration">
          <SlideIcon size={48} strokeWidth={1.7} />
        </div>

        <span className="nos-onboarding-eyebrow">{slide.eyebrow}</span>
        <h1>{slide.title}</h1>
        <p className="nos-onboarding-description">{slide.description}</p>

        <div className="nos-onboarding-features">
          {slide.features.map((feature) => {
            const FeatureIcon = feature.icon;

            return (
              <div className="nos-onboarding-feature" key={feature.label}>
                <span className="nos-onboarding-feature-icon">
                  <FeatureIcon size={19} />
                </span>
                <span>{feature.label}</span>
              </div>
            );
          })}
        </div>
      </section>

      <footer className="nos-onboarding-footer">
        <div className="nos-onboarding-dots" aria-label={`Slide ${currentSlide + 1} of ${slides.length}`}>
          {slides.map((item, index) => (
            <span
              key={item.eyebrow}
              className={index === currentSlide ? "active" : ""}
            />
          ))}
        </div>

        <button
          type="button"
          className="nos-onboarding-next"
          onClick={next}
        >
          {isLastSlide ? "Get Started" : "Next"}
          <ArrowRight size={19} />
        </button>
      </footer>
    </main>
  );
}
