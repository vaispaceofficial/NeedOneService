
import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent, CSSProperties } from "react";

import {
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Crown,
  Diamond,
  MapPin,
  Phone,
  ShieldCheck,
  Star,
  Wrench,
  Wallet,
  X,
} from "lucide-react";

import { Link, useNavigate, useParams } from "react-router-dom";
import { services } from "../data/serviceMenu";
import "./ServiceDetailPage.css";

/* =========================================================
   TYPES
========================================================= */

type CustomerReview = {
  name: string;
  rating: number;
  comment: string;
};

type RegisteredServicePrice = {
  id: string;
  name: string;
  price: string;
};

type ProfessionalApplication = {
  id: string;
  fullName: string;
  mobile?: string;
  email?: string;
  city?: string;
  state?: string;
  category?: string;
  services?: string[];
  experience?: string;
  workType?: string;
  workingDays?: string[];
  serviceArea?: string;
  submittedAt?: string;
  status?: string;
  visitingFee?: string;
  about?: string;
  profileImage?: string;
  image?: string;
  rating?: number | string;
  reviews?: number;
  reviewCount?: number;
  customerReviews?: CustomerReview[];
};

type Professional = {
  id: string;
  name: string;
  image: string;
  rating: number;
  reviews: number;
  area: string;
  experience: string;
  responseTime: string;
  customerReviews: CustomerReview[];
  category: string;
  services: string[];
  workType: string;
  workingDays: string[];
  city: string;
  state: string;
  about: string;
  visitingFee: string;
  servicePrices: RegisteredServicePrice[];
};

type ServiceRequestStatus =
  | "pending"
  | "accepted"
  | "rejected"
  | "completed";

type ServiceRequest = {
  id: string;
  customerId: string | null;
  customerName: string;
  customerPhone: string;

  serviceId: string;
  serviceName: string;
  /** Comma-separated compatibility fields for existing admin views. */
  commonIssue: string;
  serviceType: string;
  /** Full multi-select values for newer views. */
  commonIssues: string[];
  serviceTypes: string[];

  preferredProfessionalId: string | null;
  preferredProfessionalName: string | null;

  status: ServiceRequestStatus;
  requestType: "booking" | "callback";

  createdAt: string;
  updatedAt: string;
};

/* =========================================================
   STORAGE KEYS
========================================================= */

const APPLICATION_KEY = "oneservice_professional_application";
const APPLICATIONS_KEY = "oneservice_professional_applications";
const PROFESSIONALS_KEY = "oneservice_professionals";
const PRICING_KEY = "oneservice_professional_service_prices";
const AVAILABILITY_KEY = "oneservice_professional_accepting_calls";

const SERVICE_REQUESTS_KEY = "oneservice_service_requests";

const SERVICE_REQUESTS_CHANGE_EVENT =
  "oneservice-service-requests-change";

const DEFAULT_PROFESSIONAL_IMAGE =
  "/images/professionals/image1.avif";

/* =========================================================
   STORAGE HELPERS
========================================================= */

function safeReadJson<T>(key: string): T | null {
  try {
    const value = localStorage.getItem(key);
    return value ? (JSON.parse(value) as T) : null;
  } catch {
    return null;
  }
}

function readRegisteredApplications(): ProfessionalApplication[] {
  const candidates: ProfessionalApplication[] = [];

  const single = safeReadJson<
    ProfessionalApplication | ProfessionalApplication[]
  >(APPLICATION_KEY);

  const collectionA =
    safeReadJson<ProfessionalApplication[]>(APPLICATIONS_KEY);

  const collectionB =
    safeReadJson<ProfessionalApplication[]>(PROFESSIONALS_KEY);

  if (Array.isArray(single)) {
    candidates.push(...single);
  } else if (single && typeof single === "object") {
    candidates.push(single);
  }

  if (Array.isArray(collectionA)) {
    candidates.push(...collectionA);
  }

  if (Array.isArray(collectionB)) {
    candidates.push(...collectionB);
  }

  const unique = new Map<string, ProfessionalApplication>();

  candidates.forEach((item, index) => {
    if (item?.id && item.fullName) {
      unique.set(String(item.id), item);
    } else if (item?.fullName) {
      unique.set(
        `professional-${index}-${item.fullName}`,
        item
      );
    }
  });

  return [...unique.values()];
}

function readPricesForProfessional(
  id: string
): RegisteredServicePrice[] {
  const perProfessional = safeReadJson<RegisteredServicePrice[]>(
    `${PRICING_KEY}_${id}`
  );

  if (Array.isArray(perProfessional)) {
    return perProfessional;
  }

  const stored = safeReadJson<
    RegisteredServicePrice[] |
    Record<string, RegisteredServicePrice[]>
  >(PRICING_KEY);

  if (Array.isArray(stored)) {
    return stored;
  }

  if (
    stored &&
    typeof stored === "object" &&
    Array.isArray(stored[id])
  ) {
    return stored[id];
  }

  return [];
}

/* =========================================================
   CUSTOMER AND SERVICE REQUEST STORAGE
========================================================= */

function getLoggedInCustomerId(): string | null {
  const user = safeReadJson<Record<string, unknown>>(
    "oneservice_user"
  );

  if (!user) return null;

  const id =
    user.id ??
    user.userId ??
    user.uid ??
    user.email ??
    user.mobile ??
    user.phone;

  return id ? String(id) : null;
}

function createServiceRequestId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }

  return `request-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 10)}`;
}

function saveServiceRequest(
  request: ServiceRequest
): boolean {
  try {
    const existing =
      safeReadJson<ServiceRequest[]>(SERVICE_REQUESTS_KEY);

    const requests = Array.isArray(existing)
      ? existing
      : [];

    localStorage.setItem(
      SERVICE_REQUESTS_KEY,
      JSON.stringify([request, ...requests])
    );

    window.dispatchEvent(
      new CustomEvent(SERVICE_REQUESTS_CHANGE_EVENT, {
        detail: request,
      })
    );

    return true;
  } catch (error) {
    console.error(
      "Unable to save service request:",
      error
    );

    return false;
  }
}

/* =========================================================
   PROFESSIONAL IMAGE
========================================================= */

function ProfessionalAvatar({
  src,
  name,
  className = "",
}: {
  src?: string;
  name: string;
  className?: string;
}) {
  const [imageFailed, setImageFailed] = useState(!src);

  useEffect(() => {
    setImageFailed(!src);
  }, [src]);

  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");

  if (!src || imageFailed) {
    return (
      <span
        className={`professional-image-fallback ${className}`}
        aria-label={`${name} profile`}
        role="img"
      >
        {initials || "P"}
      </span>
    );
  }

  return (
    <img
      src={src}
      alt={`${name} profile`}
      className={className}
      loading="lazy"
      onError={() => setImageFailed(true)}
    />
  );
}

/* =========================================================
   NORMALIZE PROFESSIONAL DATA
========================================================= */

function normalizeProfessional(
  application: ProfessionalApplication
): Professional {
  const parsedRating = Number(application.rating) || 0;

  const rating = Math.max(
    0,
    Math.min(5, parsedRating)
  );

  const customerReviews = Array.isArray(
    application.customerReviews
  )
    ? application.customerReviews.filter(
      (review) =>
        review &&
        typeof review.name === "string" &&
        typeof review.comment === "string" &&
        Number(review.rating) >= 1 &&
        Number(review.rating) <= 5
    )
    : [];

  const reviewCount =
    Number(
      application.reviewCount ?? application.reviews
    ) || customerReviews.length;

  return {
    id: String(application.id),
    name: application.fullName,

    image:
      application.profileImage ||
      application.image ||
      DEFAULT_PROFESSIONAL_IMAGE,

    rating,
    reviews: reviewCount,
    customerReviews,

    area:
      application.serviceArea ||
      [application.city, application.state]
        .filter(Boolean)
        .join(", ") ||
      "Service area not provided",

    experience:
      application.experience || "Experience not provided",

    responseTime: "Response time varies",

    category:
      application.category || "Professional service",

    services: Array.isArray(application.services)
      ? application.services
      : [],

    workType:
      application.workType || "Not specified",

    workingDays: Array.isArray(application.workingDays)
      ? application.workingDays
      : [],

    city: application.city || "",
    state: application.state || "",
    about: application.about || "",
    visitingFee: application.visitingFee || "",

    servicePrices: readPricesForProfessional(
      String(application.id)
    ),
  };
}

/* =========================================================
   SERVICE MATCHING
========================================================= */

function matchesService(
  professional: Professional,
  service: (typeof services)[number]
): boolean {
  const normalize = (value: string) =>
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();

  const targets = [
    service.name,
    service.shortName,
    service.category,
    ...(service.serviceTypes || []),
  ]
    .filter(Boolean)
    .map((value) => normalize(String(value)));

  const offered = [
    professional.category,
    ...professional.services,
    ...professional.servicePrices.map((item) => item.name),
  ]
    .filter(Boolean)
    .map(normalize);

  return offered.some((entry) =>
    targets.some(
      (target) =>
        entry === target ||
        entry.includes(target) ||
        target.includes(entry)
    )
  );
}

/* =========================================================
   MAIN COMPONENT
========================================================= */

function ServiceDetailPage() {
  const { serviceId } = useParams();
  const navigate = useNavigate();

  const service = services.find(
    (item) =>
      item.id === serviceId ||
      item.legacyIds?.includes(serviceId ?? "")
  );

  /* =======================================================
     REGISTERED PROFESSIONALS
  ======================================================= */

  const [registeredProfessionals, setRegisteredProfessionals] =
    useState<Professional[]>([]);

  useEffect(() => {
    const loadProfessionals = () => {
      const applications = readRegisteredApplications();

      const available = applications
        .filter(
          (application) =>
            (application.status || "").toLowerCase() ===
            "approved"
        )
        .filter(() => {
          try {
            return (
              localStorage.getItem(AVAILABILITY_KEY) !==
              "false"
            );
          } catch {
            return true;
          }
        })
        .map(normalizeProfessional);

      setRegisteredProfessionals(available);
    };

    loadProfessionals();

    const onStorage = (event: StorageEvent) => {
      if (
        !event.key ||
        [
          APPLICATION_KEY,
          APPLICATIONS_KEY,
          PROFESSIONALS_KEY,
          PRICING_KEY,
          AVAILABILITY_KEY,
        ].includes(event.key) ||
        event.key.startsWith(`${PRICING_KEY}_`)
      ) {
        loadProfessionals();
      }
    };

    const onProfessionalChange = () => loadProfessionals();

    window.addEventListener("storage", onStorage);

    window.addEventListener(
      "oneservice-professional-change",
      onProfessionalChange
    );

    return () => {
      window.removeEventListener("storage", onStorage);

      window.removeEventListener(
        "oneservice-professional-change",
        onProfessionalChange
      );
    };
  }, []);

  const professionals = useMemo(
    () =>
      service
        ? registeredProfessionals.filter((professional) =>
          matchesService(professional, service)
        )
        : [],
    [registeredProfessionals, service]
  );

  /* =======================================================
     FRONTEND DEMO PROFESSIONALS
     Dummy profiles are for UI demonstration only.
     They are never written to localStorage or treated as
     real professionals for request assignment.
  ======================================================= */

  const matchingRealProfessional =
    professionals.find((professional) =>
      professional.name.toLowerCase().includes("sravanthi")
    ) ?? professionals[0] ?? null;

  const demoStartingPrice = Number(service?.price) || 499;

  const makeDemoProfessional = (
    id: string,
    name: string,
    area: string,
    experience: string,
    rating: number,
    reviews: number,
    price: number
  ): Professional => ({
    id,
    name,
    image: DEFAULT_PROFESSIONAL_IMAGE,
    rating,
    reviews,
    area,
    experience,
    responseTime: "Usually responds within 30 minutes",
    customerReviews: [],
    category: service?.name ?? "Home Service",
    services: service
      ? [service.name, service.shortName]
      : ["Home Services"],
    workType: "Home visit",
    workingDays: [
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
    ],
    city: area.split(",")[0] || "",
    state: "Andhra Pradesh",
    about:
      "Demo profile displayed for professional-card layout preview.",
    visitingFee: String(price),
    servicePrices: [
      {
        id: `${id}-service-price`,
        name: service?.name ?? "Service",
        price: String(price),
      },
    ],
  });

  const fallbackSravanthi = makeDemoProfessional(
    "demo-sravanthi",
    "Sravanthi Kondaviti",
    "Srikakulam",
    "Fresher",
    0,
    0,
    demoStartingPrice
  );

  const sravanthiProfessional =
    matchingRealProfessional ?? fallbackSravanthi;

  const premiumProfessionals: Professional[] = [
    makeDemoProfessional(
      "demo-premium-1",
      "Rajesh Kumar",
      "MVP Colony, Vizag",
      "8+ years",
      4.9,
      128,
      demoStartingPrice + 200
    ),
    makeDemoProfessional(
      "demo-premium-2",
      "Suresh Reddy",
      "Madhurawada, Vizag",
      "6+ years",
      4.8,
      96,
      demoStartingPrice + 150
    ),
    makeDemoProfessional(
      "demo-premium-3",
      "Ravi Teja",
      "Gajuwaka, Vizag",
      "5+ years",
      4.7,
      84,
      demoStartingPrice + 100
    ),
  ];

  const exclusiveProfessionals: Professional[] = [
    makeDemoProfessional(
      "demo-exclusive-1",
      "Venkatesh Rao",
      "Dwaraka Nagar, Vizag",
      "7+ years",
      4.9,
      112,
      demoStartingPrice + 180
    ),
    makeDemoProfessional(
      "demo-exclusive-2",
      "Prasad Kumar",
      "Siripuram, Vizag",
      "6+ years",
      4.8,
      89,
      demoStartingPrice + 120
    ),
    makeDemoProfessional(
      "demo-exclusive-3",
      "Kiran Varma",
      "Yendada, Vizag",
      "5+ years",
      4.7,
      73,
      demoStartingPrice + 90
    ),
  ];

  const regularProfessionals: Professional[] = [
    sravanthiProfessional,
    makeDemoProfessional(
      "demo-professional-2",
      "Anil Kumar",
      "MVP Colony, Vizag",
      "3+ years",
      4.6,
      58,
      demoStartingPrice
    ),
    makeDemoProfessional(
      "demo-professional-3",
      "Mahesh Babu",
      "Seethammadhara, Vizag",
      "2+ years",
      4.5,
      42,
      Math.max(199, demoStartingPrice - 50)
    ),
  ];

  const professionalGroups = [
    {
      tier: "premium" as const,
      professionals: premiumProfessionals,
    },
    {
      tier: "exclusive" as const,
      professionals: exclusiveProfessionals,
    },
    {
      tier: "professional" as const,
      professionals: regularProfessionals,
    },
  ];

  const allDisplayedProfessionals = professionalGroups.flatMap(
    (group) =>
      group.professionals.map((professional) => ({
        professional,
        tier: group.tier,
      }))
  );

  /* =======================================================
     SERVICE SELECTION
  ======================================================= */

  const [selectedIssues, setSelectedIssues] =
    useState<string[]>([]);

  const [selectedTypes, setSelectedTypes] =
    useState<string[]>([]);

  /* =======================================================
     BOOKING POPUP
  ======================================================= */

  const [showBookingPopup, setShowBookingPopup] =
    useState(false);

  const [showCustomerForm, setShowCustomerForm] =
    useState(false);

  const [requestSubmitted, setRequestSubmitted] =
    useState(false);

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");

  const [isSubmittingBooking, setIsSubmittingBooking] =
    useState(false);

  const [bookingRequestId, setBookingRequestId] =
    useState<string | null>(null);

  /* =======================================================
     CALLBACK POPUP
  ======================================================= */

  const [showCallbackPopup, setShowCallbackPopup] =
    useState(false);

  const [callbackSubmitted, setCallbackSubmitted] =
    useState(false);

  const [callbackName, setCallbackName] = useState("");
  const [callbackPhone, setCallbackPhone] = useState("");

  /* =======================================================
     PROFESSIONAL SELECTION AND DETAILS POPUP
  ======================================================= */

  const [selectedProfessional, setSelectedProfessional] =
    useState<string | null>(null);

  const [isProfessionalPopupPinned, setIsProfessionalPopupPinned] =
    useState(false);

  const professionalPopupCloseTimer =
    useRef<ReturnType<typeof setTimeout> | null>(null);

  const [confirmedProfessional, setConfirmedProfessional] =
    useState<string | null>(null);

  /* =======================================================
     DERIVED VALUES
  ======================================================= */

  const canBook =
    selectedIssues.length > 0 && selectedTypes.length > 0;

  const toggleSelection = (
    current: string[],
    value: string,
    update: (next: string[]) => void
  ) => {
    update(
      current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value]
    );
  };

  const topProfessional = professionals[0] ?? null;

  const selectedProfessionalDetails =
    allDisplayedProfessionals.find(
      (item) => item.professional.id === selectedProfessional
    )?.professional ?? null;

  const confirmedProfessionalDetails =
    allDisplayedProfessionals.find(
      (item) => item.professional.id === confirmedProfessional
    )?.professional ?? null;

  /* =======================================================
     PROFESSIONAL POPUP HANDLERS
  ======================================================= */

  const cancelProfessionalPopupClose = () => {
    if (professionalPopupCloseTimer.current !== null) {
      clearTimeout(professionalPopupCloseTimer.current);
      professionalPopupCloseTimer.current = null;
    }
  };

  const scheduleProfessionalPopupClose = () => {
    cancelProfessionalPopupClose();

    professionalPopupCloseTimer.current = setTimeout(() => {
      setSelectedProfessional(null);
      professionalPopupCloseTimer.current = null;
    }, 220);
  };

  const closeProfessionalPopup = () => {
    cancelProfessionalPopupClose();
    setSelectedProfessional(null);
    setIsProfessionalPopupPinned(false);
  };

  const confirmProfessionalSelection = () => {
    if (selectedProfessional !== null) {
      setConfirmedProfessional(selectedProfessional);
    }

    closeProfessionalPopup();
  };

  useEffect(() => {
    return () => {
      if (professionalPopupCloseTimer.current !== null) {
        clearTimeout(professionalPopupCloseTimer.current);
      }
    };
  }, []);

  /* =======================================================
     BOOKING HANDLERS
  ======================================================= */

  const closeBookingPopup = () => {
    setShowBookingPopup(false);
    setShowCustomerForm(false);
    setRequestSubmitted(false);
  };



  /* =======================================================
     CREATE AND SAVE SERVICE REQUEST
  ======================================================= */

  const submitServiceRequest = (
    name: string,
    phone: string,
    requestType: "booking" | "callback"
  ): boolean => {
    if (
      !service ||
      selectedIssues.length === 0 ||
      selectedTypes.length === 0
    ) {
      return false;
    }

    // A request can only be assigned to a genuine registered
    // professional. Demo profiles are not eligible.
    const realProfessional = registeredProfessionals.find(
      (professional) =>
        professional.id === confirmedProfessional
    );

    const now = new Date().toISOString();

    const request: ServiceRequest = {
      id: createServiceRequestId(),

      customerId: getLoggedInCustomerId(),
      customerName: name.trim(),
      customerPhone: phone,

      serviceId: service.id,
      serviceName: service.name,
      // Keep legacy string fields readable by existing admin screens.
      commonIssue: selectedIssues.join(", "),
      serviceType: selectedTypes.join(", "),
      commonIssues: [...selectedIssues],
      serviceTypes: [...selectedTypes],

      preferredProfessionalId:
        realProfessional?.id ?? null,

      preferredProfessionalName:
        realProfessional?.name ?? null,

      status: "pending",
      requestType,

      createdAt: now,
      updatedAt: now,
    };

    return saveServiceRequest(request);
  };

  /* =======================================================
     BACKEND BOOKING SUBMISSION
  ======================================================= */

  const submitBookingRequest = async (): Promise<boolean> => {
    if (
      !service ||
      selectedIssues.length === 0 ||
      selectedTypes.length === 0
    ) {
      return false;
    }

    const realProfessional = registeredProfessionals.find(
      (professional) =>
        professional.id === confirmedProfessional
    );

    setIsSubmittingBooking(true);

    try {
      const response = await fetch(
        "/api/service-tracking/bookings",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            customerName: customerName.trim(),
            customerPhone,
            customerId: getLoggedInCustomerId(),

            serviceId: service.id,
            serviceName: service.name,

            commonIssues: selectedIssues,
            serviceTypes: selectedTypes,

            preferredProfessionalId:
              realProfessional?.id ?? null,
          }),
        }
      );

      const result = await response.json();

      if (
        !response.ok ||
        !result.success ||
        !result.booking?.id ||
        !result.booking?.trackingToken
      ) {
        alert(
          result.message ||
          "Unable to submit your booking. Please try again."
        );

        return false;
      }

      const bookingId: string = result.booking.id;
      const trackingToken: string =
        result.booking.trackingToken;

      // The private token is required to access this booking.
      // Do not put it in the URL or expose it in page content.
      localStorage.setItem(
        `oneservice_tracking_${bookingId}`,
        trackingToken
      );

      setBookingRequestId(bookingId);
      setRequestSubmitted(true);

      return true;
    } catch (error) {
      console.error(
        "Booking submission failed:",
        error
      );

      alert(
        "Unable to connect to the booking service. Please try again."
      );

      return false;
    } finally {
      setIsSubmittingBooking(false);
    }
  };

  /* =======================================================
     CALLBACK HANDLERS
  ======================================================= */

  const closeCallbackPopup = () => {
    setShowCallbackPopup(false);
    setCallbackSubmitted(false);
  };

  const resetCallbackPopup = () => {
    closeCallbackPopup();
    setCallbackName("");
    setCallbackPhone("");
  };

  /* =======================================================
     SERVICE NOT FOUND
  ======================================================= */

  if (!service) {
    return (
      <main className="service-not-found">
        <h1>Service not found</h1>
        <Link to="/services">Back to Services</Link>
      </main>
    );
  }

  /* =======================================================
     RENDER
  ======================================================= */

  return (
    <main className="service-detail-page">
      {/* HERO */}

      <section className="service-detail-hero">
        <div className="service-detail-hero-image">
          <img src={service.image} alt={service.name} />
        </div>

        <div className="service-detail-hero-overlay" />

        <div className="service-detail-hero-content">
          <div className="service-breadcrumb">
            <Link to="/">Home</Link>
            <ChevronRight size={14} />
            <Link to="/services">Services</Link>
            <ChevronRight size={14} />
            <span>{service.name}</span>
          </div>

          <span className="detail-category">
            {service.category}
          </span>

          <h1>{service.name}</h1>

          <p>{service.description}</p>

          <div className="detail-meta">
            <div className="detail-rating">
              <Star size={16} fill="currentColor" />
              <strong>{service.rating}</strong>
              <span>({service.reviews} reviews)</span>
            </div>

            <div className="detail-price">
              Starting from{" "}
              <strong>₹{service.price}</strong>
            </div>
          </div>
        </div>
      </section>

      {/* NAVIGATION TABS */}

      <nav className="service-detail-tabs">
        <a href="#overview" className="active">
          Overview
        </a>
        <a href="#process">Process</a>
        <a href="#issues">Common Issues</a>
        <a href="#types">Service Types</a>
        <a href="#professionals">Professionals</a>
        <a href="#benefits">Benefits</a>
        <a href="#faq">FAQ</a>
        <a href="#reviews">Reviews</a>
      </nav>

      {/* MAIN CONTENT */}

      <section className="service-detail-body">
        <div className="service-detail-main">
          {/* OVERVIEW */}

          <section id="overview" className="detail-section">
            <span className="detail-section-label">
              ABOUT THIS SERVICE
            </span>

            <h2>
              Professional {service.shortName} you can
              <span> rely on.</span>
            </h2>

            <p>
              {service.description} Our certified professionals
              are equipped to diagnose issues, explain the
              required work and provide reliable service at
              your doorstep.
            </p>
          </section>

          {/* SERVICE PROCESS */}

          <section id="process" className="detail-section">
            <span className="detail-section-label">
              OUR SERVICE PROCESS
            </span>

            <h2>Simple from booking to completion</h2>

            <div className="process-grid">
              {service.process.map((step, index) => (
                <div
                  className="process-step"
                  key={step}
                  style={
                    {
                      "--step-index": index,
                    } as CSSProperties
                  }
                >
                  <div className="process-number">
                    <span>
                      {String(index + 1).padStart(2, "0")}
                    </span>
                  </div>

                  <span className="process-step-label">
                    {step}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* COMMON ISSUES */}

          <section id="issues" className="detail-section">
            <span className="detail-section-label">
              COMMON ISSUES
            </span>

            <h2>What can we help with?</h2>

            <p className="issues-helper-text">
              Select all the issues you need help with.
            </p>

            <p className="issues-helper-text" aria-live="polite">
              {selectedIssues.length} issue{selectedIssues.length === 1 ? "" : "s"} selected
            </p>

            <div className="issues-grid">
              {service.commonIssues.map((issue) => {
                const isSelected = selectedIssues.includes(issue);

                return (
                  <button
                    type="button"
                    key={issue}
                    className={`issue-item ${isSelected ? "selected" : ""
                      }`}
                    aria-pressed={isSelected}
                    onClick={() =>
                      toggleSelection(
                        selectedIssues,
                        issue,
                        setSelectedIssues
                      )
                    }
                  >
                    <CheckCircle2
                      size={17}
                      className="issue-check"
                    />
                    <span>{issue}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* SERVICE TYPES */}

          <section id="types" className="detail-section">
            <span className="detail-section-label">
              SERVICE TYPES
            </span>

            <h2>Choose the service you need</h2>

            <p className="issues-helper-text" aria-live="polite">
              {selectedTypes.length} service type{selectedTypes.length === 1 ? "" : "s"} selected
            </p>

            <div className="service-type-grid">
              {service.serviceTypes.map((type) => {
                const isSelected = selectedTypes.includes(type);

                return (
                  <button
                    type="button"
                    key={type}
                    className={`service-type-card ${isSelected ? "selected" : ""
                      }`}
                    aria-pressed={isSelected}
                    onClick={() =>
                      toggleSelection(
                        selectedTypes,
                        type,
                        setSelectedTypes
                      )
                    }
                  >
                    <Wrench size={19} />
                    <span>{type}</span>

                    {isSelected && (
                      <CheckCircle2
                        size={17}
                        className="selection-check"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {/* CHOOSE YOUR PROFESSIONAL */}

          <section id="professionals" className="detail-section">
            <span className="detail-section-label">
              OUR PROFESSIONALS
            </span>

            <h2>Choose your professional</h2>

            <p className="professional-section-description">
              Select a professional based on their experience,
              ratings, and service area.
            </p>

            <div className="professional-selection-grid professional-grid-animated professional-grid-compact">
              {allDisplayedProfessionals.map(
                ({ professional, tier }) => {
                  const isSelected =
                    selectedProfessional === professional.id ||
                    confirmedProfessional === professional.id;

                  const lowestPrice = professional.servicePrices
                    .map((item) => Number(item.price))
                    .filter(
                      (price) =>
                        Number.isFinite(price) && price >= 0
                    );

                  const startingPrice =
                    lowestPrice.length > 0
                      ? Math.min(...lowestPrice)
                      : Number(professional.visitingFee) ||
                      demoStartingPrice;

                  const tierLabel =
                    tier === "premium"
                      ? "Premium"
                      : tier === "exclusive"
                        ? "Exclusive"
                        : "Professional";

                  return (
                    <button
                      type="button"
                      key={professional.id}
                      className={`professional-selection-card professional-tier-${tier} professional-card-compact ${isSelected ? "selected" : ""
                        }`}
                      onMouseEnter={() => {
                        cancelProfessionalPopupClose();

                        if (!isProfessionalPopupPinned) {
                          setSelectedProfessional(
                            professional.id
                          );
                        }
                      }}
                      onMouseLeave={() => {
                        if (!isProfessionalPopupPinned) {
                          scheduleProfessionalPopupClose();
                        }
                      }}
                      onFocus={() => {
                        cancelProfessionalPopupClose();

                        if (!isProfessionalPopupPinned) {
                          setSelectedProfessional(
                            professional.id
                          );
                        }
                      }}
                      onBlur={() => {
                        if (!isProfessionalPopupPinned) {
                          scheduleProfessionalPopupClose();
                        }
                      }}
                      onClick={() => {
                        cancelProfessionalPopupClose();
                        setSelectedProfessional(
                          professional.id
                        );
                        setIsProfessionalPopupPinned(true);
                      }}
                      aria-pressed={
                        confirmedProfessional === professional.id
                      }
                    >
                      <span
                        className={`professional-tier-icon professional-tier-icon-${tier}`}
                        title={`${tierLabel} Professional`}
                        aria-label={`${tierLabel} Professional`}
                      >
                        {tier === "premium" ? (
                          <Diamond
                            size={15}
                            strokeWidth={2.1}
                          />
                        ) : tier === "exclusive" ? (
                          <Crown
                            size={15}
                            strokeWidth={2.1}
                          />
                        ) : (
                          <ShieldCheck
                            size={15}
                            strokeWidth={2.1}
                          />
                        )}
                      </span>

                      <div className="professional-selection-photo professional-photo-compact">
                        <ProfessionalAvatar
                          src={professional.image}
                          name={professional.name}
                        />

                        {isSelected && (
                          <span className="professional-selected-badge">
                            <CheckCircle2 size={11} />
                            Selected
                          </span>
                        )}
                      </div>

                      <div className="professional-selection-info professional-info-compact">
                        <h3>{professional.name}</h3>

                        <div className="professional-verified-row">
                          <span
                            className="professional-verified-badge"
                            title="Verified professional"
                          >
                            <BadgeCheck size={11} />
                            Verified
                          </span>
                        </div>

                        <div className="professional-selection-rating">
                          <Star
                            size={13}
                            fill="currentColor"
                          />

                          <strong>
                            {professional.rating > 0
                              ? professional.rating.toFixed(1)
                              : "New"}
                          </strong>

                          {professional.reviews > 0 && (
                            <span>
                              ({professional.reviews})
                            </span>
                          )}
                        </div>

                        <p className="professional-selection-area">
                          <MapPin size={12} />
                          <span>{professional.area}</span>
                        </p>

                        <span className="professional-experience">
                          {professional.experience} experience
                        </span>

                        <span className="professional-card-price">
                          Starts from ₹
                          {startingPrice.toLocaleString("en-IN")}
                        </span>
                      </div>
                    </button>
                  );
                }
              )}
            </div>
          </section>

          {/* BENEFITS */}

          <section id="benefits" className="detail-section">
            <span className="detail-section-label">
              WHY NEED ONE SERVICE
            </span>

            <h2>Built around your convenience</h2>

            <div className="benefits-grid">
              {service.benefits.map((benefit) => (
                <div className="detail-benefit" key={benefit}>
                  <ShieldCheck size={20} />
                  <span>{benefit}</span>
                </div>
              ))}
            </div>
          </section>

          {/* FAQ */}

          <section id="faq" className="detail-section">
            <span className="detail-section-label">FAQ</span>

            <h2>Frequently asked questions</h2>

            <div className="faq-list">
              <details open>
                <summary>How do I book this service?</summary>
                <p>
                  Select one or more common issues and service types, then
                  click Book Now to continue with your booking.
                </p>
              </details>

              <details>
                <summary>
                  Will the professional visit my home?
                </summary>
                <p>
                  Yes. NEED ONE SERVICE connects you with a
                  professional who can provide the service at
                  your selected location.
                </p>
              </details>

              <details>
                <summary>Is the final price fixed?</summary>
                <p>
                  The displayed starting price is indicative.
                  Any additional work or parts will be explained
                  before proceeding.
                </p>
              </details>
            </div>
          </section>

          {/* REVIEWS */}

          <section id="reviews" className="detail-section">
            <span className="detail-section-label">REVIEWS</span>

            <h2>What customers say</h2>

            <div className="review-card">
              <div className="review-avatar">
                <Star size={18} />
              </div>

              <div>
                <strong>
                  Customer reviews will appear here
                </strong>
                <p>
                  Verified customer ratings and feedback will
                  be displayed after customers complete services
                  and submit their reviews.
                </p>
              </div>
            </div>
          </section>
        </div>

        {/* SIDEBAR */}

        <aside className="service-detail-sidebar">
          {/* BOOKING CARD */}

          <div className="booking-card">
            <span>Starting from</span>

            <strong className="booking-price">
              ₹{service.price}
            </strong>

            <small>Visit charge may apply</small>

            <button
              type="button"
              className="book-now-button"
              disabled={!canBook}
              onClick={() => {
                if (canBook) setShowBookingPopup(true);
              }}
            >
              Book Now
              <ArrowRight size={18} />
            </button>

            <button
              type="button"
              className="callback-button"
              disabled={!canBook}
              onClick={() => {
                if (canBook) setShowCallbackPopup(true);
              }}
            >
              <Phone size={17} />
              Get a Callback
            </button>

            {!canBook && (
              <small className="booking-hint">
                Select at least one common issue and one service type
                to continue.
              </small>
            )}
          </div>

          {/* TOP PROFESSIONAL */}

          <div className="professional-card top-professional-card">
            <div className="professional-card-heading">
              <Star size={19} fill="currentColor" />
              <strong>Top Professional</strong>
            </div>

            {topProfessional ? (
              <>
                <div className="professional-profile">
                  <div className="professional-avatar professional-avatar-photo">
                    <ProfessionalAvatar
                      src={topProfessional.image}
                      name={topProfessional.name}
                    />
                  </div>

                  <div className="professional-profile-info">
                    <strong>{topProfessional.name}</strong>

                    <span>{topProfessional.category}</span>

                    <div className="professional-rating">
                      <BadgeCheck size={13} />
                      <strong>
                        Registered Professional
                      </strong>
                    </div>
                  </div>
                </div>

                <div className="verified-row">
                  <CheckCircle2 size={14} />
                  Verified Professional
                </div>

                <div className="experience-row">
                  <Clock3 size={14} />
                  {topProfessional.experience} Experience
                </div>

                <div className="experience-row">
                  <MapPin size={14} />
                  {topProfessional.area}
                </div>

                {topProfessional.rating > 0 && (
                  <div className="experience-row">
                    <Star
                      size={14}
                      fill="currentColor"
                    />
                    {topProfessional.rating.toFixed(1)} rating
                    {topProfessional.reviews > 0 &&
                      ` · ${topProfessional.reviews} reviews`}
                  </div>
                )}
              </>
            ) : (
              <p className="professional-empty-note">
                No approved professional is listed for this
                service yet.
              </p>
            )}
          </div>

          {/* SERVICE LOCATIONS */}

          <div className="location-card">
            <div className="location-heading">
              <MapPin size={19} />
              <strong>Service Locations</strong>
            </div>

            <ul>
              {[...new Set(service.locations)].map(
                (location) => (
                  <li key={location}>{location}</li>
                )
              )}
            </ul>

            <button
              type="button"
              onClick={() =>
                document
                  .getElementById("professionals")
                  ?.scrollIntoView({
                    behavior: "smooth",
                    block: "start",
                  })
              }
            >
              Find a Professional
              <ArrowRight size={14} />
            </button>
          </div>
        </aside>
      </section>

      {/* =====================================================
          SELECTED PROFESSIONAL DETAIL POPUP
      ===================================================== */}

      {selectedProfessionalDetails && (
        <div
          className={`professional-popup-backdrop ${isProfessionalPopupPinned ? "pinned" : "preview"
            }`}
          onClick={
            isProfessionalPopupPinned
              ? closeProfessionalPopup
              : undefined
          }
        >
          <section
            className="professional-detail-popup"
            role="dialog"
            aria-modal={isProfessionalPopupPinned}
            aria-labelledby="professional-popup-title"
            onMouseEnter={cancelProfessionalPopupClose}
            onMouseLeave={() => {
              if (!isProfessionalPopupPinned) {
                scheduleProfessionalPopupClose();
              }
            }}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="professional-popup-close"
              aria-label="Close professional details"
              onClick={closeProfessionalPopup}
            >
              <X size={19} />
            </button>

            <span className="professional-popup-label">
              <CheckCircle2 size={15} />
              Professional Profile
            </span>

            <div className="professional-popup-profile">
              <ProfessionalAvatar
                src={selectedProfessionalDetails.image}
                name={selectedProfessionalDetails.name}
                className="professional-popup-avatar"
              />

              <div className="professional-popup-profile-info">
                <h2 id="professional-popup-title">
                  {selectedProfessionalDetails.name}
                </h2>

                <p>{selectedProfessionalDetails.category}</p>

                <div className="professional-popup-header-rating">
                  <Star size={17} fill="currentColor" />

                  <strong>
                    {selectedProfessionalDetails.rating > 0
                      ? selectedProfessionalDetails.rating.toFixed(1)
                      : "New"}
                  </strong>

                  {selectedProfessionalDetails.reviews > 0 && (
                    <span>
                      ({selectedProfessionalDetails.reviews} reviews)
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="professional-popup-divider" />

            <div className="professional-popup-info-list">
              <div className="professional-popup-info-row">
                <Clock3 size={21} />

                <div>
                  <span>Experience</span>
                  <strong>
                    {selectedProfessionalDetails.experience}
                  </strong>
                </div>
              </div>

              <div className="professional-popup-info-row">
                <MapPin size={21} />

                <div>
                  <span>Service Area</span>
                  <strong>
                    {selectedProfessionalDetails.area}
                  </strong>
                </div>
              </div>

              <div className="professional-popup-info-row">
                <Wrench size={21} />

                <div>
                  <span>Average Response Time</span>
                  <strong>
                    {selectedProfessionalDetails.responseTime}
                  </strong>
                </div>
              </div>
            </div>

            <div className="professional-popup-divider" />

            <div className="professional-popup-pricing">
              <h3>
                <Wallet size={17} />
                Service Pricing
              </h3>

              {selectedProfessionalDetails.servicePrices?.length > 0 ? (
                selectedProfessionalDetails.servicePrices.map(
                  (item) => (
                    <div
                      className="professional-popup-price-row"
                      key={item.id}
                    >
                      <span>{item.name}</span>

                      <strong>
                        ₹
                        {Number(item.price).toLocaleString("en-IN")}
                      </strong>
                    </div>
                  )
                )
              ) : selectedProfessionalDetails.visitingFee ? (
                <div className="professional-popup-price-row">
                  <span>Visiting Fee</span>

                  <strong>
                    ₹
                    {Number(
                      selectedProfessionalDetails.visitingFee
                    ).toLocaleString("en-IN")}
                  </strong>
                </div>
              ) : (
                <div className="professional-popup-price-empty">
                  Service pricing has not been added yet.
                </div>
              )}
            </div>

            <div className="professional-popup-divider" />

            <div className="professional-popup-customer-reviews">
              <div className="professional-popup-reviews-heading">
                <h3>
                  <Star size={19} fill="currentColor" />
                  Customer Reviews
                </h3>
              </div>

              {selectedProfessionalDetails.customerReviews.length > 0 ? (
                selectedProfessionalDetails.customerReviews.map(
                  (review, index) => (
                    <div
                      className="professional-popup-review-item"
                      key={`${review.name}-${index}`}
                    >
                      <div className="professional-popup-review-top">
                        <strong>{review.name}</strong>

                        <span>
                          <Star size={14} fill="currentColor" />
                          {Number(review.rating).toFixed(1)}
                        </span>
                      </div>

                      <p>{review.comment}</p>
                    </div>
                  )
                )
              ) : (
                <div className="professional-popup-no-reviews">
                  <strong>No customer reviews yet</strong>

                  <p>
                    Customer feedback will appear here after
                    completed services receive verified reviews.
                  </p>
                </div>
              )}
            </div>

            <div className="professional-popup-overall-rating">
              <strong>
                {selectedProfessionalDetails.rating > 0
                  ? `${selectedProfessionalDetails.rating.toFixed(1)}/5`
                  : "New"}
              </strong>

              <span>
                Overall rating from{" "}
                {selectedProfessionalDetails.reviews} reviews
              </span>
            </div>

            <button
              type="button"
              className="professional-popup-select-button"
              onClick={confirmProfessionalSelection}
            >
              <CheckCircle2 size={17} />
              Done
            </button>
          </section>
        </div>
      )}

      {/* =====================================================
          BOOKING POPUP
      ===================================================== */}

      {showBookingPopup && (
        <div
          className="booking-popup-backdrop"
          onClick={closeBookingPopup}
        >
          <div
            className="booking-popup"
            role="dialog"
            aria-modal="true"
            aria-labelledby="booking-popup-title"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="booking-popup-close"
              aria-label="Close booking popup"
              onClick={closeBookingPopup}
            >
              <X size={20} />
            </button>

            {!requestSubmitted ? (
              <>
                {!showCustomerForm ? (
                  <>
                    <h2 id="booking-popup-title">
                      Book Your Service
                    </h2>

                    <p>Your selected service details:</p>

                    <div className="booking-popup-selection">
                      <span>Service</span>
                      <strong>{service.name}</strong>
                    </div>

                    <div className="booking-popup-selection">
                      <span>Common Issues</span>
                      <strong>{selectedIssues.join(", ")}</strong>
                    </div>

                    <div className="booking-popup-selection">
                      <span>Service Types</span>
                      <strong>{selectedTypes.join(", ")}</strong>
                    </div>

                    <div className="booking-popup-selection">
                      <span>Professional</span>
                      <strong>
                        {confirmedProfessionalDetails?.name ??
                          "Assigned by NeedOneService"}
                      </strong>
                    </div>

                    <div className="booking-popup-selection">
                      <span>Starting Price</span>
                      <strong>₹{service.price}</strong>
                    </div>

                    <button
                      type="button"
                      className="booking-confirm-button"
                      onClick={() =>
                        setShowCustomerForm(true)
                      }
                    >
                      Continue
                      <ArrowRight size={18} />
                    </button>
                  </>
                ) : (
                  <>
                    <h2 id="booking-popup-title">
                      Your Contact Details
                    </h2>

                    <p>
                      Enter your details so our team can contact
                      you about your booking.
                    </p>

                    <form
                      className="customer-booking-form"
                      onSubmit={async (
                        event: FormEvent<HTMLFormElement>
                      ) => {
                        event.preventDefault();

                        if (
                          isSubmittingBooking ||
                          !customerName.trim() ||
                          !/^[6-9]\d{9}$/.test(customerPhone)
                        ) {
                          return;
                        }

                        await submitBookingRequest();
                      }}
                    >
                      <div className="customer-form-field">
                        <label htmlFor="booking-customer-name">
                          Full Name
                        </label>

                        <input
                          id="booking-customer-name"
                          type="text"
                          placeholder="Enter your full name"
                          value={customerName}
                          onChange={(event) =>
                            setCustomerName(event.target.value)
                          }
                          autoComplete="name"
                          required
                        />
                      </div>

                      <div className="customer-form-field">
                        <label htmlFor="booking-customer-phone">
                          Phone Number
                        </label>

                        <div className="customer-phone-input">
                          <span>+91</span>

                          <input
                            id="booking-customer-phone"
                            type="tel"
                            placeholder="10-digit mobile number"
                            value={customerPhone}
                            onChange={(event) =>
                              setCustomerPhone(
                                event.target.value
                                  .replace(/\D/g, "")
                                  .slice(0, 10)
                              )
                            }
                            inputMode="numeric"
                            autoComplete="tel-national"
                            pattern="[6-9][0-9]{9}"
                            title="Enter a valid 10-digit Indian mobile number"
                            maxLength={10}
                            required
                          />
                        </div>
                      </div>

                      <button
                        type="submit"
                        className="booking-confirm-button"
                        disabled={isSubmittingBooking}
                      >
                        {isSubmittingBooking
                          ? "Submitting..."
                          : "Submit Request"}

                        {!isSubmittingBooking && (
                          <ArrowRight size={18} />
                        )}
                      </button>

                      <button
                        type="button"
                        className="booking-back-button"
                        onClick={() =>
                          setShowCustomerForm(false)
                        }
                      >
                        Back to Booking Details
                      </button>
                    </form>
                  </>
                )}
              </>
            ) : (
              <div className="booking-success">
                <div className="booking-success-icon">
                  <CheckCircle2 size={36} />
                </div>

                <h2 id="booking-popup-title">
                  Request Submitted!
                </h2>

                <p>
                  Thank you,{" "}
                  <strong>{customerName.trim()}</strong>.
                </p>

                <p>
                  Your booking has been submitted successfully.
                  You can now track your professional, service
                  updates, inspection details and charges.
                </p>

                <button
                  type="button"
                  className="booking-confirm-button"
                  disabled={!bookingRequestId}
                  onClick={() => {
                    if (!bookingRequestId) return;

                    closeBookingPopup();

                    navigate(
                      `/service-tracking/${bookingRequestId}`
                    );
                  }}
                >
                  Track Your Service
                  <ArrowRight size={18} />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =====================================================
          CALLBACK POPUP
      ===================================================== */}

      {showCallbackPopup && (
        <div
          className="booking-popup-backdrop"
          onClick={closeCallbackPopup}
        >
          <div
            className="booking-popup"
            role="dialog"
            aria-modal="true"
            aria-labelledby="callback-popup-title"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="booking-popup-close"
              aria-label="Close callback popup"
              onClick={closeCallbackPopup}
            >
              <X size={20} />
            </button>

            {!callbackSubmitted ? (
              <>
                <h2 id="callback-popup-title">
                  Request a Callback
                </h2>

                <p>
                  Enter your details and our team will contact
                  you about your service request.
                </p>

                <div className="booking-popup-selection">
                  <span>Service</span>
                  <strong>{service.name}</strong>
                </div>

                <div className="booking-popup-selection">
                  <span>Common Issues</span>
                  <strong>{selectedIssues.join(", ")}</strong>
                </div>

                <div className="booking-popup-selection">
                  <span>Service Types</span>
                  <strong>{selectedTypes.join(", ")}</strong>
                </div>

                <div className="booking-popup-selection">
                  <span>Professional</span>
                  <strong>
                    {confirmedProfessionalDetails?.name ??
                      "Assigned by NeedOneService"}
                  </strong>
                </div>

                <form
                  className="customer-booking-form"
                  onSubmit={(
                    event: FormEvent<HTMLFormElement>
                  ) => {
                    event.preventDefault();

                    if (
                      !callbackName.trim() ||
                      !/^[6-9]\d{9}$/.test(callbackPhone)
                    ) {
                      return;
                    }

                    const saved = submitServiceRequest(
                      callbackName,
                      callbackPhone,
                      "callback"
                    );

                    if (!saved) {
                      alert(
                        "Unable to submit your callback request. Please try again."
                      );
                      return;
                    }

                    setCallbackSubmitted(true);
                  }}
                >
                  <div className="customer-form-field">
                    <label htmlFor="callback-customer-name">
                      Full Name
                    </label>

                    <input
                      id="callback-customer-name"
                      type="text"
                      placeholder="Enter your full name"
                      value={callbackName}
                      onChange={(event) =>
                        setCallbackName(event.target.value)
                      }
                      autoComplete="name"
                      required
                    />
                  </div>

                  <div className="customer-form-field">
                    <label htmlFor="callback-customer-phone">
                      Mobile Number
                    </label>

                    <div className="customer-phone-input">
                      <span>+91</span>

                      <input
                        id="callback-customer-phone"
                        type="tel"
                        placeholder="10-digit mobile number"
                        value={callbackPhone}
                        onChange={(event) =>
                          setCallbackPhone(
                            event.target.value
                              .replace(/\D/g, "")
                              .slice(0, 10)
                          )
                        }
                        inputMode="numeric"
                        autoComplete="tel-national"
                        pattern="[6-9][0-9]{9}"
                        title="Enter a valid 10-digit Indian mobile number"
                        maxLength={10}
                        required
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="booking-confirm-button"
                  >
                    Request a Callback
                    <Phone size={17} />
                  </button>
                </form>
              </>
            ) : (
              <div className="booking-success">
                <div className="booking-success-icon">
                  <CheckCircle2 size={36} />
                </div>

                <h2 id="callback-popup-title">
                  Callback Requested!
                </h2>

                <p>
                  Thank you,{" "}
                  <strong>{callbackName.trim()}</strong>.
                </p>

                <p>
                  Your callback request has been saved
                  successfully. You can track its status in
                  your NEED ONE SERVICE profile.
                </p>

                <button
                  type="button"
                  className="booking-confirm-button"
                  onClick={resetCallbackPopup}
                >
                  <CheckCircle2 size={17} />
                  Done
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
}

export default ServiceDetailPage;
