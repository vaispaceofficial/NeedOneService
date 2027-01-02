
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
    ArrowLeft,
    Clock3,
    MapPin,
    MessageCircle,
    Wrench,
    Camera,
    Package,
    IndianRupee,
    Headphones,
    RefreshCw,
    ShieldCheck,
    AlertCircle,
    UserRound,
    CalendarDays,
    CheckCircle2,
    Navigation,
    ClipboardList,
    CarFront,
    ChevronRight,
    Info,
} from "lucide-react";
import "./ServiceTrackingPage.css";

type Booking = {
    id: string;
    customer_name: string;
    customer_phone: string;
    service_id: string;
    service_name: string;
    common_issue: string | null;
    common_issues: string[];
    service_type: string | null;
    service_types: string[];
    preferred_professional_id: number | null;
    assigned_professional_id: number | null;
    status: string;
    created_at: string;
    updated_at: string;
};

type TrackingUpdate = {
    id: number;
    actor_role: string;
    update_type: string;
    message: string | null;
    estimated_arrival_at: string | null;
    created_at: string;
};

type ServiceMessage = {
    id: number;
    sender_role: string;
    message: string;
    read_at: string | null;
    created_at: string;
};

type Inspection = {
    id: number;
    professional_id: number;
    issue_found: string | null;
    diagnosis: string | null;
    recommended_action: string | null;
    customer_approval_status: string;
    created_at: string;
    updated_at: string;
};

type InspectionPhoto = {
    id: number;
    inspection_id: number;
    storage_key: string;
    original_filename: string;
    mime_type: string;
    file_size: number;
    uploaded_at: string;
};

type Part = {
    id: number;
    inspection_id: number;
    part_name: string;
    description: string | null;
    quantity: number;
    unit_cost: number;
    total_cost: number;
    approval_status: string;
    created_at: string;
};

type Visit = {
    id: number;
    visit_number: number;
    visit_type: string;
    scheduled_at: string | null;
    arrived_at: string | null;
    completed_at: string | null;
    reason_for_visit: string | null;
    visit_status: string;
    created_at: string;
};

type Charge = {
    id: number;
    inspection_id: number | null;
    charge_type: string;
    description: string | null;
    service_amount: number;
    parts_amount: number;
    additional_amount: number;
    total_amount: number;
    approval_status: string;
    created_at: string;
};

type Support = {
    id: number;
    subject: string;
    description: string;
    support_status: string;
    created_at: string;
    updated_at: string;
};

type LocationUpdate = {
    latitude: number;
    longitude: number;
    accuracy_meters: number | null;
    captured_at: string;
    expires_at: string;
};

type TrackingData = {
    updates: TrackingUpdate[];
    messages: ServiceMessage[];
    inspections: Inspection[];
    photos: InspectionPhoto[];
    parts: Part[];
    visits: Visit[];
    charges: Charge[];
    support: Support[];
    locations: LocationUpdate[];
};

type ApiResponse = {
    success: boolean;
    message?: string;
    booking: Booking;
    tracking: TrackingData;
};

const money = (value: number | string | null | undefined) =>
    new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 2,
    }).format(Number(value || 0));

const dateTime = (value: string | null | undefined) => {
    if (!value) return "Not updated yet";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Not available";
    return date.toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
    });
};

const readable = (value: string | null | undefined) =>
    (value || "Not available")
        .replaceAll("_", " ")
        .replace(/\b\w/g, (letter) => letter.toUpperCase());



function SectionHeading({
    icon: Icon,
    title,
    description,
}: {
    icon: typeof Clock3;
    title: string;
    description: string;
}) {
    return (
        <div className="tracking-section-heading">
            <span className="tracking-icon">
                <Icon size={20} />
            </span>
            <div>
                <h2>{title}</h2>
                <p>{description}</p>
            </div>
        </div>
    );
}

export default function ServiceTrackingPage() {
    const { bookingId } = useParams<{ bookingId: string }>();

    const [data, setData] = useState<ApiResponse | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const loadTracking = useCallback(async () => {
        if (!bookingId) {
            setError("Booking reference is missing.");
            setLoading(false);
            return;
        }

        const token = localStorage.getItem(
            `oneservice_tracking_${bookingId}`
        );

        if (!token) {
            setError(
                "Tracking access was not found on this device. Please open the tracking page from your booking confirmation on the device where you submitted the booking."
            );
            setLoading(false);
            return;
        }

        try {
            setError("");

            const response = await fetch(
                `/api/service-tracking/bookings/${encodeURIComponent(bookingId)}`,
                {
                    method: "GET",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        Accept: "application/json",
                    },
                }
            );

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(
                    result.message || "Unable to load your service tracking."
                );
            }

            setData(result as ApiResponse);
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to load service tracking."
            );
        } finally {
            setLoading(false);
        }
    }, [bookingId]);

    useEffect(() => {
        void loadTracking();
    }, [loadTracking]);

    useEffect(() => {
        if (!data) return;
        const interval = window.setInterval(() => {
            void loadTracking();
        }, 30000);
        return () => window.clearInterval(interval);
    }, [data, loadTracking]);

    if (loading) {
        return (
            <main className="service-tracking-page">
                <div className="tracking-state">
                    <RefreshCw className="tracking-spinner" size={30} />
                    <h2>Loading your service tracking</h2>
                    <p>Please wait while we retrieve your booking updates.</p>
                </div>
            </main>
        );
    }

    if (error || !data) {
        return (
            <main className="service-tracking-page">
                <div className="tracking-state tracking-error">
                    <AlertCircle size={34} />
                    <h2>Unable to open tracking</h2>
                    <p>{error || "Tracking information is unavailable."}</p>
                    <button onClick={() => {
                        setLoading(true);
                        void loadTracking();
                    }}>
                        <RefreshCw size={16} /> Try again
                    </button>
                    <Link to="/services">Back to services</Link>
                </div>
            </main>
        );
    }

    const { booking, tracking } = data;
    const latestLocation = tracking.locations[0];
    const latestUpdate = tracking.updates.at(-1);
    const latestCharge = tracking.charges.at(-1);


    const mapUrl = latestLocation
        ? `https://maps.google.com/maps?q=${latestLocation.latitude},${latestLocation.longitude}&z=15&output=embed`
        : "";

    const eta = latestUpdate?.estimated_arrival_at
        ? dateTime(latestUpdate.estimated_arrival_at)
        : "Awaiting update";

    const progressSteps = [
        { label: "Booked", done: true },
        {
            label: "Accepted",
            done: ["accepted", "in_progress", "completed"].includes(booking.status),
        },
        {
            label: "On the way",
            done: tracking.updates.some(
                (item) =>
                    item.update_type === "eta" ||
                    item.update_type === "location_status"
            ),
        },
        {
            label: "Working",
            done: booking.status === "in_progress" || booking.status === "completed",
        },
        { label: "Completed", done: booking.status === "completed" },
    ];

    const activeStep = progressSteps.reduce(
        (last, step, index) => (step.done ? index : last),
        0
    );

    return (
        <main className="service-tracking-page">
            <div className="tracking-container">
                <div className="tracking-topbar">
                    <Link to="/services" className="tracking-back">
                        <ArrowLeft size={17} /> Back to services
                    </Link>
                    <button
                        className="tracking-refresh"
                        onClick={() => {
                            setLoading(true);
                            void loadTracking();
                        }}
                    >
                        <RefreshCw size={16} /> Refresh
                    </button>
                </div>

                <header className="tracking-header">
                    <div className="tracking-title-icon">
                        <MapPin size={29} />
                    </div>
                    <div className="tracking-title-copy">
                        <span className="tracking-eyebrow">NEED ONE SERVICE</span>
                        <h1>Track Your Service</h1>
                        <p>Real-time updates on your service request</p>
                    </div>
                    <div className="tracking-header-meta">
                        <span className="tracking-live-pill">
                            <span /> Tracking updates
                        </span>
                        <span className="tracking-booking-ref">
                            Booking #{booking.id.slice(0, 8).toUpperCase()}
                        </span>
                    </div>
                </header>

                {/* MAP HERO */}
                <section className="tracking-map-hero">
                    <div className="tracking-map-panel">
                        {latestLocation ? (
                            <iframe
                                title="Latest professional shared location"
                                src={mapUrl}
                                loading="lazy"
                                referrerPolicy="no-referrer-when-downgrade"
                                allowFullScreen
                            />
                        ) : (
                            <div className="tracking-map-placeholder">
                                <div className="tracking-map-grid" />
                                <div className="tracking-map-placeholder-pin">
                                    <MapPin size={29} />
                                </div>
                                <div className="tracking-map-placeholder-copy">
                                    <strong>Your service map</strong>
                                    <span>The professional's location will appear here once shared.</span>
                                </div>
                            </div>
                        )}

                        <div className="tracking-map-label">
                            <span className="tracking-map-label-icon">
                                <Navigation size={17} />
                            </span>
                            <div>
                                <strong>{latestLocation ? "Latest shared location" : "Location awaiting update"}</strong>
                                <span>
                                    {latestLocation
                                        ? `Updated ${dateTime(latestLocation.captured_at)}`
                                        : "Map updates appear when your professional shares their location"}
                                </span>
                            </div>
                        </div>

                        {latestLocation && (
                            <a
                                className="tracking-map-open"
                                href={`https://www.google.com/maps?q=${latestLocation.latitude},${latestLocation.longitude}`}
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                Open map <ChevronRight size={15} />
                            </a>
                        )}
                    </div>

                    <aside className="tracking-map-side">
                        <div className="tracking-eta-panel">
                            <div className="tracking-eta-icon">
                                <Clock3 size={23} />
                            </div>
                            <span className="tracking-card-label">ESTIMATED ARRIVAL</span>
                            <strong className="tracking-eta-value">{eta}</strong>
                            <p>Based on the latest professional update</p>
                            <div className="tracking-side-divider" />
                            <div className="tracking-map-status">
                                <span className="tracking-status-dot" />
                                <div>
                                    <strong>{readable(booking.status)}</strong>
                                    <span>Current booking status</span>
                                </div>
                            </div>
                            <div className="tracking-map-status">
                                <span className="tracking-status-dot muted" />
                                <div>
                                    <strong>Location sharing</strong>
                                    <span>{latestLocation ? "Location received" : "Not shared yet"}</span>
                                </div>
                            </div>
                        </div>
                        <div className="tracking-map-booking">
                            <span>YOUR SERVICE</span>
                            <strong>{booking.service_name}</strong>
                            <small>Booked {dateTime(booking.created_at)}</small>
                        </div>
                    </aside>
                </section>

                {/* BENTO SUMMARY */}
                <section className="tracking-bento-summary">
                    <article className="tracking-bento-card tracking-bento-blue">
                        <div className="tracking-bento-icon tracking-icon-blue">
                            <Clock3 size={22} />
                        </div>
                        <span>Arrival estimate</span>
                        <strong>{eta}</strong>
                        <small>Latest expected arrival</small>
                        <div className="tracking-bento-decoration blue" />
                    </article>

                    <article className="tracking-bento-card tracking-bento-green">
                        <div className="tracking-bento-icon tracking-icon-green">
                            <UserRound size={22} />
                        </div>
                        <span>Professional assignment</span>
                        <strong>
                            {booking.assigned_professional_id
                                ? "Assigned"
                                : "Awaiting assignment"}
                        </strong>
                        <small>
                            {booking.assigned_professional_id
                                ? `Professional ID: ${booking.assigned_professional_id}`
                                : "We'll show assignment details here"}
                        </small>
                        <div className="tracking-bento-decoration green" />
                    </article>

                    <article className="tracking-bento-card tracking-bento-orange">
                        <div className="tracking-bento-icon tracking-icon-orange">
                            <ClipboardList size={22} />
                        </div>
                        <span>Inspection updates</span>
                        <strong>
                            {tracking.inspections.length
                                ? `${tracking.inspections.length} update${tracking.inspections.length > 1 ? "s" : ""}`
                                : "Pending"}
                        </strong>
                        <small>Diagnosis and recommended work</small>
                        <div className="tracking-bento-decoration orange" />
                    </article>

                    <article className="tracking-bento-card tracking-bento-purple">
                        <div className="tracking-bento-icon tracking-icon-purple">
                            <IndianRupee size={22} />
                        </div>
                        <span>Service charges</span>
                        <strong>
                            {latestCharge ? money(latestCharge.total_amount) : "Pending"}
                        </strong>
                        <small>
                            {latestCharge
                                ? `${readable(latestCharge.charge_type)} amount`
                                : "Cost details will appear here"}
                        </small>
                        <div className="tracking-bento-decoration purple" />
                    </article>
                </section>

                {/* PROGRESS + MESSAGES */}
                <section className="tracking-bento-main">
                    <article className="tracking-panel tracking-progress-panel">
                        <SectionHeading
                            icon={CheckCircle2}
                            title="Service progress"
                            description="Follow each stage of your booking."
                        />
                        <div className="tracking-progress-track">
                            {progressSteps.map((step, index) => (
                                <div
                                    className={`tracking-progress-step ${step.done ? "done" : ""
                                        } ${index === activeStep ? "active" : ""}`}
                                    key={step.label}
                                >
                                    <span className="tracking-progress-marker">
                                        {step.done ? <CheckCircle2 size={19} /> : index + 1}
                                    </span>
                                    <strong>{step.label}</strong>
                                    {index === activeStep && (
                                        <small>{booking.status === "completed" ? "Finished" : "Current stage"}</small>
                                    )}
                                </div>
                            ))}
                        </div>

                        {tracking.updates.length === 0 ? (
                            <p className="tracking-empty">
                                Your professional has not shared an update yet.
                            </p>
                        ) : (
                            <div className="tracking-update-list">
                                {tracking.updates.map((update) => (
                                    <article className="tracking-update-item" key={update.id}>
                                        <span className="tracking-update-marker" />
                                        <div>
                                            <strong>{readable(update.update_type)}</strong>
                                            <p>{update.message || "Service status updated."}</p>
                                            {update.estimated_arrival_at && (
                                                <small>Expected arrival: {dateTime(update.estimated_arrival_at)}</small>
                                            )}
                                            <time>{dateTime(update.created_at)}</time>
                                        </div>
                                    </article>
                                ))}
                            </div>
                        )}
                    </article>

                    <article className="tracking-panel tracking-messages-panel">
                        <SectionHeading
                            icon={MessageCircle}
                            title="Messages"
                            description="Communication about this service."
                        />
                        {tracking.messages.length === 0 ? (
                            <p className="tracking-empty">No messages yet.</p>
                        ) : (
                            <div className="tracking-messages">
                                {tracking.messages.map((message) => (
                                    <article className="tracking-message" key={message.id}>
                                        <div>
                                            <strong>{readable(message.sender_role)}</strong>
                                            <time>{dateTime(message.created_at)}</time>
                                        </div>
                                        <p>{message.message}</p>
                                    </article>
                                ))}
                            </div>
                        )}
                        <div className="tracking-readonly-note">
                            <Info size={15} />
                            Messaging is currently read-only. Reply functionality will be enabled when the messaging API is implemented.
                        </div>
                    </article>
                </section>

                {/* BOOKING DETAILS */}
                <section className="tracking-bento-details">
                    <article className="tracking-panel tracking-booking-panel">
                        <SectionHeading
                            icon={CalendarDays}
                            title="Booking details"
                            description="Your submitted service information."
                        />
                        <div className="tracking-detail-row">
                            <strong>Booking reference</strong>
                            <span>{booking.id}</span>
                        </div>
                        <div className="tracking-detail-row">
                            <strong>Customer</strong>
                            <span>{booking.customer_name}</span>
                        </div>
                        <div className="tracking-detail-row">
                            <strong>Service type</strong>
                            <span>
                                {booking.service_types?.length
                                    ? booking.service_types.join(", ")
                                    : booking.service_type || "Not specified"}
                            </span>
                        </div>
                        <div className="tracking-detail-row">
                            <strong>Selected issues</strong>
                            <span>
                                {booking.common_issues?.length
                                    ? booking.common_issues.join(", ")
                                    : booking.common_issue || "Not specified"}
                            </span>
                        </div>
                    </article>

                    <article className="tracking-panel tracking-location-panel">
                        <SectionHeading
                            icon={MapPin}
                            title="Professional location"
                            description="Location shared during the active visit."
                        />
                        {latestLocation ? (
                            <>
                                <div className="tracking-location-coordinate">
                                    <MapPin size={20} />
                                    <div>
                                        <strong>Latest shared position</strong>
                                        <span>
                                            {latestLocation.latitude.toFixed(5)}, {latestLocation.longitude.toFixed(5)}
                                        </span>
                                    </div>
                                </div>
                                <div className="tracking-detail-row">
                                    <strong>Last updated</strong>
                                    <span>{dateTime(latestLocation.captured_at)}</span>
                                </div>
                                <div className="tracking-detail-row">
                                    <strong>Accuracy</strong>
                                    <span>
                                        {latestLocation.accuracy_meters != null
                                            ? `${latestLocation.accuracy_meters} metres`
                                            : "Not provided"}
                                    </span>
                                </div>
                                <a
                                    className="tracking-primary-link"
                                    href={`https://www.google.com/maps?q=${latestLocation.latitude},${latestLocation.longitude}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    Open location in Google Maps <ChevronRight size={16} />
                                </a>
                            </>
                        ) : (
                            <p className="tracking-empty">
                                The professional has not shared a location yet.
                            </p>
                        )}
                    </article>
                </section>

                {/* INSPECTION AND PHOTOS */}
                <section className="tracking-bento-main tracking-bento-inspection">
                    <article className="tracking-panel">
                        <SectionHeading
                            icon={Wrench}
                            title="Inspection and diagnosis"
                            description="Issue details and recommended service work."
                        />
                        {tracking.inspections.length === 0 ? (
                            <p className="tracking-empty">
                                Inspection details will appear here after the professional submits an inspection.
                            </p>
                        ) : (
                            tracking.inspections.map((inspection) => (
                                <article className="tracking-detail-card" key={inspection.id}>
                                    <div className="tracking-detail-row">
                                        <strong>Issue found</strong>
                                        <span>{inspection.issue_found || "Not provided"}</span>
                                    </div>
                                    <div className="tracking-detail-row">
                                        <strong>Diagnosis</strong>
                                        <span>{inspection.diagnosis || "Not provided"}</span>
                                    </div>
                                    <div className="tracking-detail-row">
                                        <strong>Recommended action</strong>
                                        <span>{inspection.recommended_action || "Not provided"}</span>
                                    </div>
                                    <div className="tracking-detail-row">
                                        <strong>Customer approval</strong>
                                        <span>{readable(inspection.customer_approval_status)}</span>
                                    </div>
                                    <time>{dateTime(inspection.created_at)}</time>
                                </article>
                            ))
                        )}
                    </article>

                    <article className="tracking-panel">
                        <SectionHeading
                            icon={Camera}
                            title="Inspection photos"
                            description="Photos uploaded by the professional."
                        />
                        {tracking.photos.length === 0 ? (
                            <p className="tracking-empty">No inspection photos uploaded yet.</p>
                        ) : (
                            <div className="tracking-photo-list">
                                {tracking.photos.map((photo) => (
                                    <div className="tracking-photo-item" key={photo.id}>
                                        <Camera size={19} />
                                        <div>
                                            <strong>{photo.original_filename}</strong>
                                            <span>Uploaded {dateTime(photo.uploaded_at)}</span>
                                        </div>
                                        <span className="tracking-photo-pending">
                                            Photo file access pending
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </article>
                </section>

                {/* PARTS + VISITS + CHARGES */}
                <section className="tracking-bento-bottom">
                    <article className="tracking-panel tracking-parts-panel">
                        <SectionHeading
                            icon={Package}
                            title="Spare parts"
                            description="Parts recommended for your service."
                        />
                        {tracking.parts.length === 0 ? (
                            <p className="tracking-empty">No spare parts have been added.</p>
                        ) : (
                            <div className="tracking-table-wrap">
                                <table className="tracking-table">
                                    <thead>
                                        <tr>
                                            <th>Part</th>
                                            <th>Qty.</th>
                                            <th>Total</th>
                                            <th>Approval</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {tracking.parts.map((part) => (
                                            <tr key={part.id}>
                                                <td>
                                                    <strong>{part.part_name}</strong>
                                                    {part.description && <small>{part.description}</small>}
                                                </td>
                                                <td>{part.quantity}</td>
                                                <td>{money(part.total_cost)}</td>
                                                <td>{readable(part.approval_status)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </article>

                    <article className="tracking-panel tracking-visits-panel">
                        <SectionHeading
                            icon={CarFront}
                            title="Service visits"
                            description="Initial and additional visits."
                        />
                        {tracking.visits.length === 0 ? (
                            <p className="tracking-empty">No visit details recorded yet.</p>
                        ) : (
                            tracking.visits.map((visit) => (
                                <article className="tracking-detail-card" key={visit.id}>
                                    <div className="tracking-detail-row">
                                        <strong>Visit {visit.visit_number}</strong>
                                        <span>{readable(visit.visit_type)}</span>
                                    </div>
                                    <div className="tracking-detail-row">
                                        <strong>Status</strong>
                                        <span>{readable(visit.visit_status)}</span>
                                    </div>
                                    <div className="tracking-detail-row">
                                        <strong>Scheduled</strong>
                                        <span>{dateTime(visit.scheduled_at)}</span>
                                    </div>
                                    <div className="tracking-detail-row">
                                        <strong>Arrival</strong>
                                        <span>{dateTime(visit.arrived_at)}</span>
                                    </div>
                                    {visit.reason_for_visit && (
                                        <div className="tracking-detail-row">
                                            <strong>Reason</strong>
                                            <span>{visit.reason_for_visit}</span>
                                        </div>
                                    )}
                                </article>
                            ))
                        )}
                    </article>

                    <article className="tracking-panel tracking-charges-panel">
                        <SectionHeading
                            icon={IndianRupee}
                            title="Service charges"
                            description="Estimates and final charges."
                        />
                        {tracking.charges.length === 0 ? (
                            <p className="tracking-empty">Charges have not been added yet.</p>
                        ) : (
                            tracking.charges.map((charge) => (
                                <article className="tracking-charge-card" key={charge.id}>
                                    <div className="tracking-charge-heading">
                                        <strong>{readable(charge.charge_type)}</strong>
                                        <span>{readable(charge.approval_status)}</span>
                                    </div>
                                    {charge.description && <p>{charge.description}</p>}
                                    <div className="tracking-detail-row">
                                        <span>Service amount</span>
                                        <strong>{money(charge.service_amount)}</strong>
                                    </div>
                                    <div className="tracking-detail-row">
                                        <span>Parts amount</span>
                                        <strong>{money(charge.parts_amount)}</strong>
                                    </div>
                                    <div className="tracking-detail-row">
                                        <span>Additional amount</span>
                                        <strong>{money(charge.additional_amount)}</strong>
                                    </div>
                                    <div className="tracking-total-row">
                                        <strong>Total</strong>
                                        <strong>{money(charge.total_amount)}</strong>
                                    </div>
                                </article>
                            ))
                        )}
                        {latestCharge && (
                            <div className="tracking-final-total">
                                Latest recorded total
                                <strong>{money(latestCharge.total_amount)}</strong>
                            </div>
                        )}
                    </article>
                </section>

                {/* SUPPORT */}
                <section className="tracking-support-banner">
                    <div className="tracking-support-icon">
                        <Headphones size={27} />
                    </div>
                    <div>
                        <span>NEED A HAND?</span>
                        <h2>OneService Support</h2>
                        <p>We're here to help with your service request.</p>
                    </div>
                    <div className="tracking-support-content">
                        {tracking.support.length === 0 ? (
                            <span>No support requests recorded for this booking.</span>
                        ) : (
                            tracking.support.map((item) => (
                                <article className="tracking-support-item" key={item.id}>
                                    <strong>{item.subject}</strong>
                                    <span>{readable(item.support_status)}</span>
                                    <p>{item.description}</p>
                                    <small>Updated {dateTime(item.updated_at)}</small>
                                </article>
                            ))
                        )}
                    </div>
                </section>

                <div className="tracking-reassurance">
                    <ShieldCheck size={26} />
                    <div>
                        <strong>Your service is in good hands!</strong>
                        <span>We'll keep you updated as new information is shared.</span>
                    </div>
                </div>

                <footer className="tracking-footer">
                    <ShieldCheck size={18} />
                    Your booking information is protected by private tracking access.
                </footer>
            </div>
        </main>
    );
}
