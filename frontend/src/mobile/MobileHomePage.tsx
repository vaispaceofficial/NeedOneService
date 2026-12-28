import { Link } from "react-router-dom";
import {
  ArrowRight,
  ChevronRight,
  Clock3,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

const categories = [
  {
    title: "Home Appliances",
    description: "Repair and maintenance",
    image: "/images/services/homeappliances.webp",
    path: "/services/home-appliances",
  },
  {
    title: "Home Services",
    description: "Electricians, plumbers and more",
    image: "/images/services/HomeServices.webp",
    path: "/services/home-services",
  },
  {
    title: "Personal Services",
    description: "Care, beauty and wellness",
    image: "/images/services/PersonalServices.webp",
    path: "/services/personal-services",
  },
  {
    title: "Home Staff",
    description: "Trusted help for your home",
    image: "/images/services/homestaff.webp",
    path: "/services/home-staff",
  },
  {
    title: "Education",
    description: "Tutors and learning support",
    image: "/images/edutech.jpg",
    path: "/services/edutech",
  },
  {
    title: "Professionals",
    description: "Expert services and advice",
    image: "/images/Lawyers.jpg",
    path: "/services/professional-services",
  },
];

export default function MobileHomePage() {
  return (
    <div className="nos-mobile-home">
      <section className="nos-mobile-welcome">
        <p className="nos-mobile-eyebrow">WELCOME TO NEED ONE SERVICE</p>
        <h1>What do you need <span>today?</span></h1>
        <p>Find trusted services and professionals, all in one place.</p>

        <Link to="/services" className="nos-mobile-search-card">
          <span>Search for a service</span>
          <ArrowRight size={20} />
        </Link>
      </section>

      <section className="nos-mobile-hero">
        <img
          src="/images/hero/Electrician.webp"
          alt="Professional home service"
        />
        <div className="nos-mobile-hero-overlay">
          <span className="nos-mobile-hero-tag">
            <Sparkles size={13} /> SERVICES MADE SIMPLE
          </span>
          <h2>Your everyday needs, taken care of.</h2>
          <Link to="/services" className="nos-mobile-hero-link">
            Explore services <ArrowRight size={16} />
          </Link>
        </div>
      </section>

      <section className="nos-mobile-section">
        <div className="nos-mobile-section-heading">
          <div>
            <p className="nos-mobile-eyebrow">EXPLORE</p>
            <h2>Browse categories</h2>
          </div>
          <Link to="/services" className="nos-mobile-view-all">
            View all <ChevronRight size={16} />
          </Link>
        </div>

        <div className="nos-mobile-category-grid">
          {categories.map((category) => (
            <Link
              to={category.path}
              className="nos-mobile-category"
              key={category.title}
            >
              <div className="nos-mobile-category-image">
                <img src={category.image} alt={category.title} loading="lazy" />
              </div>
              <div className="nos-mobile-category-copy">
                <h3>{category.title}</h3>
                <p>{category.description}</p>
              </div>
              <ChevronRight className="nos-mobile-category-arrow" size={17} />
            </Link>
          ))}
        </div>
      </section>

      <section className="nos-mobile-benefits">
        <div>
          <ShieldCheck size={22} />
          <span>Convenient service discovery</span>
        </div>
        <div>
          <Clock3 size={22} />
          <span>Save time finding help</span>
        </div>
      </section>

      <section className="nos-mobile-partner-card">
        <div>
          <p className="nos-mobile-eyebrow">GROW WITH US</p>
          <h2>Are you a service professional?</h2>
          <p>Join our network and connect with customers.</p>
          <Link to="/register" className="nos-mobile-partner-link">
            Join our network <ArrowRight size={17} />
          </Link>
        </div>
      </section>
    </div>
  );
}
