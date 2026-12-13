
import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import {
  GraduationCap, Search, UserCheck, Clock, ShieldCheck, Users,
  Eye, CheckCircle, XCircle, Ban, RefreshCw, ChevronLeft,
  ChevronRight, X, AlertCircle, Loader2, Mail, Phone,
  CalendarDays, BriefcaseBusiness, Plus, Pencil, Trash2,
  Building2, IndianRupee, Globe, BookOpen, ExternalLink,
  Save, Send,
} from "lucide-react";
import "./Students.css";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000/api"
).replace(/\/$/, "");

type StudentStatus =
  | "Pending Review"
  | "Approved"
  | "Rejected"
  | "Suspended";

type InternshipStatus = "Draft" | "Published" | "Closed";
type AdminTab = "students" | "internships";

interface Student {
  id: number;
  full_name: string;
  mobile: string;
  email: string;
  status: StudentStatus;
  application_data?: Record<string, unknown>;
  legal_acceptance?: Record<string, unknown>;
  profile_photo_name?: string | null;
  education_proof_name?: string | null;
  submitted_at?: string;
  created_at?: string;
  updated_at?: string;
}

interface StudentStats {
  total: number;
  pending: number;
  approved: number;
  rejected: number;
  suspended: number;
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface Internship {
  id: number | string;
  title: string;
  company_name: string;
  domain: string;
  target_domains: string[];
  description: string;
  responsibilities: string;
  required_skills: string[];
  eligibility: string;
  qualification: string;
  location: string;
  work_mode: string;
  duration: string;
  stipend_type: string;
  stipend_amount: number | null;
  vacancies: number;
  deadline: string;
  application_method: string;
  application_url: string;
  status: InternshipStatus;
  created_at?: string;
  updated_at?: string;
}

interface InternshipForm {
  title: string;
  company_name: string;
  domain: string;
  target_domains: string[];
  description: string;
  responsibilities: string;
  required_skills: string;
  eligibility: string;
  qualification: string;
  location: string;
  work_mode: string;
  duration: string;
  stipend_type: string;
  stipend_amount: string;
  vacancies: string;
  deadline: string;
  application_method: string;
  application_url: string;
  status: InternshipStatus;
}

const EMPTY_STATS: StudentStats = {
  total: 0,
  pending: 0,
  approved: 0,
  rejected: 0,
  suspended: 0,
};

const STUDENT_STATUSES = [
  "All",
  "Pending Review",
  "Approved",
  "Rejected",
  "Suspended",
];

const DOMAINS = [
  "Computer Science",
  "Information Technology",
  "Software Development",
  "Web Development",
  "Data Science",
  "Artificial Intelligence",
  "Machine Learning",
  "Cyber Security",
  "Business Management",
  "Finance",
  "Marketing",
  "Human Resources",
  "Digital Marketing",
  "Graphic Design",
  "UI/UX Design",
  "Mechanical Engineering",
  "Civil Engineering",
  "Electrical Engineering",
  "Electronics",
  "Education",
  "Healthcare",
  "AC & Cooling",
  "Electrical",
  "Plumbing",
  "Carpentry",
  "Home Appliances",
  "Other",
];

const EMPTY_FORM: InternshipForm = {
  title: "",
  company_name: "",
  domain: "",
  target_domains: [],
  description: "",
  responsibilities: "",
  required_skills: "",
  eligibility: "",
  qualification: "",
  location: "",
  work_mode: "Remote",
  duration: "",
  stipend_type: "Unpaid",
  stipend_amount: "",
  vacancies: "1",
  deadline: "",
  application_method: "External Link",
  application_url: "",
  status: "Draft",
};

const formatDate = (value?: string) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatValue = (value: unknown): string => {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  if (typeof value === "object") {
    return JSON.stringify(value, null, 2);
  }

  return String(value);
};

const statusClass = (status: string) => {
  if (status === "Approved" || status === "Published") {
    return "approved";
  }
  if (status === "Rejected" || status === "Closed") {
    return "rejected";
  }
  if (status === "Suspended") return "suspended";
  return "pending";
};

const getString = (
  data: Record<string, unknown>,
  keys: string[]
): string => {
  for (const key of keys) {
    const value = data[key];
    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
  }
  return "";
};

const getArray = (
  data: Record<string, unknown>,
  keys: string[]
): string[] => {
  for (const key of keys) {
    const value = data[key];

    if (Array.isArray(value)) {
      return value.filter(
        (item): item is string =>
          typeof item === "string" && Boolean(item.trim())
      );
    }

    if (typeof value === "string" && value.trim()) {
      return value.split(",").map((item) => item.trim()).filter(Boolean);
    }
  }

  return [];
};

// Uses the actual StudentRegisterPage.tsx fields.
const getStudentEducation = (student: Student) => {
  const data = student.application_data || {};

  return {
    educationLevel: getString(data, ["educationLevel", "education_level"]),
    course: getString(data, ["course", "courseName", "course_name"]),
    institution: getString(data, ["institution", "college", "school"]),
    specialization: getString(data, [
      "specialization",
      "department",
      "stream",
    ]),
    graduationYear: getString(data, [
      "graduationYear",
      "graduation_year",
    ]),
    skills: getString(data, ["skills", "currentSkills"]),
    experienceLevel: getString(data, [
      "experienceLevel",
      "experience_level",
    ]),
    interestedAreas: getArray(data, [
      "interestedAreas",
      "interested_areas",
    ]),
  };
};

// Creates searchable student domain terms from registration data.

const getStudentDomains = (student: Student): string[] => {
  const education = getStudentEducation(student);

  return [
    education.educationLevel,
    education.course,
    education.specialization,
    education.skills,
    ...education.interestedAreas,
  ]
    .flatMap((item) => item.split(","))
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
};


// Normalize words to allow reasonable domain matching.
const normalize = (value: string) =>
  value
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();


const domainMatches = (
  student: Student,
  internship: Internship
): boolean => {
  // No selected target domains means all student domains.
  if (!internship.target_domains?.length) return true;

  const studentTerms = getStudentDomains(student).map(normalize);

  // Only explicitly selected target domains control matching.
  const targets = internship.target_domains.map(normalize);

  return targets.some((target) =>
    studentTerms.some(
      (term) =>
        term === target ||
        term.includes(target) ||
        target.includes(term)
    )
  );
};


const normalizeInternship = (item: Internship): Internship => ({
  ...item,
  target_domains: Array.isArray(item.target_domains)
    ? item.target_domains
    : [],
  required_skills: Array.isArray(item.required_skills)
    ? item.required_skills
    : [],
});

const toDateInput = (value?: string) => {
  if (!value) return "";
  return value.slice(0, 10);
};

export default function StudentsPage() {
  // ============================================
  // MAIN TABS
  // ============================================

  const [activeTab, setActiveTab] =
    useState<AdminTab>("students");

  // ============================================
  // STUDENT MANAGEMENT
  // ============================================

  const [students, setStudents] = useState<Student[]>([]);
  const [stats, setStats] = useState<StudentStats>(EMPTY_STATS);

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [studentDomainFilter, setStudentDomainFilter] =
    useState("All");

  const [page, setPage] = useState(1);

  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  });

  const [loading, setLoading] = useState(true);
  const [statsLoading, setStatsLoading] = useState(true);
  const [actionLoading, setActionLoading] =
    useState<number | null>(null);

  const [selectedStudent, setSelectedStudent] =
    useState<Student | null>(null);

  // ============================================
  // INTERNSHIP MANAGEMENT
  // ============================================

  const [internships, setInternships] = useState<Internship[]>([]);
  const [internshipLoading, setInternshipLoading] = useState(false);

  const [internshipSearch, setInternshipSearch] = useState("");
  const [internshipStatusFilter, setInternshipStatusFilter] =
    useState("All");
  const [internshipDomainFilter, setInternshipDomainFilter] =
    useState("All");

  const [showInternshipModal, setShowInternshipModal] =
    useState(false);
  const [editingInternship, setEditingInternship] =
    useState<Internship | null>(null);

  const [internshipForm, setInternshipForm] =
    useState<InternshipForm>(EMPTY_FORM);

  const [savingInternship, setSavingInternship] = useState(false);
  const [internshipActionId, setInternshipActionId] =
    useState<number | string | null>(null);

  const [internshipError, setInternshipError] = useState("");

  // ============================================
  // MESSAGES
  // ============================================

  const [error, setError] = useState("");
  const [actionMessage, setActionMessage] = useState("");

  // ============================================
  // API RESPONSE HANDLER
  // ============================================

  const readResponse = async (response: Response) => {
    const data = await response.json().catch(() => ({}));

    if (!response.ok || data.success === false) {
      throw new Error(
        data.message || `Request failed (${response.status}).`
      );
    }

    return data;
  };

  // ============================================
  // STUDENT STATISTICS
  // ============================================

  const fetchStats = useCallback(async () => {
    try {
      setStatsLoading(true);

      const response = await fetch(
        `${API_URL}/admin/students/stats`,
        { credentials: "include" }
      );

      const data = await readResponse(response);
      const result = data.stats || data;

      setStats({
        total: Number(result.total) || 0,
        pending: Number(result.pending) || 0,
        approved: Number(result.approved) || 0,
        rejected: Number(result.rejected) || 0,
        suspended: Number(result.suspended) || 0,
      });
    } catch (err) {
      console.error("Student statistics:", err);
    } finally {
      setStatsLoading(false);
    }
  }, []);

  // ============================================
  // STUDENT RECORDS
  // ============================================

  const fetchStudents = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const params = new URLSearchParams({
        search: search.trim(),
        status: status === "All" ? "" : status,
        page: String(page),
        limit: "20",
      });

      const response = await fetch(
        `${API_URL}/admin/students?${params}`,
        { credentials: "include" }
      );

      const data = await readResponse(response);

      setStudents(data.students || []);

      setPagination(
        data.pagination || {
          page,
          limit: 20,
          total: (data.students || []).length,
          totalPages: 1,
        }
      );
    } catch (err) {
      console.error("Student records:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load student records."
      );
      setStudents([]);
    } finally {
      setLoading(false);
    }
  }, [search, status, page]);

  // ============================================
  // INTERNSHIP RECORDS
  // ============================================

  const fetchInternships = useCallback(async () => {
    try {
      setInternshipLoading(true);
      setInternshipError("");

      const response = await fetch(
        `${API_URL}/admin/internships`,
        { credentials: "include" }
      );

      const data = await readResponse(response);

      setInternships(
        (data.internships || []).map(normalizeInternship)
      );
    } catch (err) {
      console.error("Internship records:", err);
      setInternshipError(
        err instanceof Error
          ? err.message
          : "Unable to load internships."
      );
      setInternships([]);
    } finally {
      setInternshipLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  useEffect(() => {
    fetchStudents();
  }, [fetchStudents]);

  useEffect(() => {
    fetchInternships();
  }, [fetchInternships]);

  // ============================================
  // STUDENT DOMAIN OPTIONS
  // ============================================

  const studentDomains = useMemo(() => {
    const values = students.flatMap(getStudentDomains);

    return Array.from(
      new Set(values.map((item) => item.trim()).filter(Boolean))
    ).sort();
  }, [students]);

  const filteredStudents = useMemo(() => {
    if (studentDomainFilter === "All") return students;

    return students.filter((student) =>
      getStudentDomains(student).some(
        (item) =>
          normalize(item) === normalize(studentDomainFilter)
      )
    );
  }, [students, studentDomainFilter]);

  // ============================================
  // UPDATE STUDENT STATUS
  // ============================================

  const updateStudentStatus = async (
    student: Student,
    newStatus: StudentStatus
  ) => {
    if (
      !window.confirm(
        `Change ${student.full_name}'s status to ${newStatus}?`
      )
    ) return;

    try {
      setActionLoading(student.id);
      setError("");
      setActionMessage("");

      const response = await fetch(
        `${API_URL}/admin/students/${student.id}/status`,
        {
          method: "PATCH",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: newStatus }),
        }
      );

      const data = await readResponse(response);

      setActionMessage(
        `${student.full_name}'s status was updated to ${newStatus}.`
      );

      if (selectedStudent?.id === student.id && data.student) {
        setSelectedStudent(data.student);
      }

      await Promise.all([fetchStudents(), fetchStats()]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to update student status."
      );
    } finally {
      setActionLoading(null);
    }
  };

  // ============================================
  // STUDENT PROFILE
  // ============================================

  const viewStudent = async (student: Student) => {
    try {
      setError("");

      const response = await fetch(
        `${API_URL}/admin/students/${student.id}`,
        { credentials: "include" }
      );

      const data = await readResponse(response);
      setSelectedStudent(data.student);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to open student profile."
      );
    }
  };

  // ============================================
  // INTERNSHIP STATISTICS
  // ============================================

  const internshipStats = useMemo(
    () => ({
      total: internships.length,
      published: internships.filter(
        (item) => item.status === "Published"
      ).length,
      draft: internships.filter(
        (item) => item.status === "Draft"
      ).length,
      closed: internships.filter(
        (item) => item.status === "Closed"
      ).length,
    }),
    [internships]
  );

  const internshipDomains = useMemo(
    () =>
      Array.from(
        new Set(
          internships.flatMap((item) => [
            item.domain,
            ...item.target_domains,
          ]).filter(Boolean)
        )
      ).sort(),
    [internships]
  );

  const filteredInternships = useMemo(() => {
    return internships.filter((item) => {
      const query = internshipSearch.toLowerCase().trim();

      const matchesSearch =
        !query ||
        item.title.toLowerCase().includes(query) ||
        item.company_name.toLowerCase().includes(query) ||
        item.domain.toLowerCase().includes(query);

      const matchesStatus =
        internshipStatusFilter === "All" ||
        item.status === internshipStatusFilter;

      const matchesDomain =
        internshipDomainFilter === "All" ||
        item.domain === internshipDomainFilter ||
        item.target_domains.includes(internshipDomainFilter);

      return matchesSearch && matchesStatus && matchesDomain;
    });
  }, [
    internships,
    internshipSearch,
    internshipStatusFilter,
    internshipDomainFilter,
  ]);

  // ============================================
  // CREATE INTERNSHIP
  // ============================================

  const openCreateInternship = () => {
    setEditingInternship(null);
    setInternshipForm(EMPTY_FORM);
    setInternshipError("");
    setShowInternshipModal(true);
  };

  // ============================================
  // EDIT INTERNSHIP
  // ============================================

  const openEditInternship = (item: Internship) => {
    setEditingInternship(item);

    setInternshipForm({
      title: item.title || "",
      company_name: item.company_name || "",
      domain: item.domain || "",
      target_domains: item.target_domains || [],
      description: item.description || "",
      responsibilities: item.responsibilities || "",
      required_skills: (item.required_skills || []).join(", "),
      eligibility: item.eligibility || "",
      qualification: item.qualification || "",
      location: item.location || "",
      work_mode: item.work_mode || "Remote",
      duration: item.duration || "",
      stipend_type: item.stipend_type || "Unpaid",
      stipend_amount:
        item.stipend_amount == null
          ? ""
          : String(item.stipend_amount),
      vacancies: String(item.vacancies || 1),
      deadline: toDateInput(item.deadline),
      application_method:
        item.application_method || "External Link",
      application_url: item.application_url || "",
      status: item.status || "Draft",
    });

    setInternshipError("");
    setShowInternshipModal(true);
  };

  const updateField = <K extends keyof InternshipForm>(
    field: K,
    value: InternshipForm[K]
  ) => {
    setInternshipForm((current) => ({
      ...current,
      [field]: value,
    }));
  };

  const toggleDomain = (domain: string) => {
    setInternshipForm((current) => {
      const selected = current.target_domains.includes(domain);

      return {
        ...current,
        target_domains: selected
          ? current.target_domains.filter((item) => item !== domain)
          : [...current.target_domains, domain],
      };
    });
  };

  // ============================================
  // SAVE INTERNSHIP
  // ============================================


  const saveInternship = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    setInternshipError("");

    // Identify which footer button submitted the form.
    const nativeEvent = event.nativeEvent as SubmitEvent;
    const submitter = nativeEvent.submitter as HTMLButtonElement | null;

    const requestedStatus =
      (submitter?.value as InternshipStatus) ||
      internshipForm.status ||
      "Draft";

    const isPublishing = requestedStatus === "Published";

    // Drafts can be incomplete. Publishing requires these fields.
    if (isPublishing) {
      if (
        !internshipForm.title.trim() ||
        !internshipForm.company_name.trim() ||
        !internshipForm.domain ||
        !internshipForm.description.trim()
      ) {
        setInternshipError(
          "To publish, complete the internship title, company, domain and description."
        );
        return;
      }

      if (
        internshipForm.application_method === "External Link" &&
        !internshipForm.application_url.trim()
      ) {
        setInternshipError(
          "An application URL is required before publishing."
        );
        return;
      }

      if (
        internshipForm.deadline &&
        new Date(`${internshipForm.deadline}T23:59:59`) < new Date()
      ) {
        setInternshipError(
          "The application deadline cannot be in the past."
        );
        return;
      }
    }

    if (
      internshipForm.application_url.trim() &&
      !/^https?:\/\//i.test(internshipForm.application_url.trim())
    ) {
      setInternshipError(
        "Enter a valid URL starting with https:// or http://."
      );
      return;
    }

    if (
      internshipForm.stipend_type === "Paid" &&
      internshipForm.stipend_amount !== "" &&
      (
        !Number.isFinite(Number(internshipForm.stipend_amount)) ||
        Number(internshipForm.stipend_amount) < 0
      )
    ) {
      setInternshipError("Enter a valid non-negative stipend amount.");
      return;
    }

    const payload = {
      ...internshipForm,
      status: requestedStatus,
      title: internshipForm.title.trim(),
      company_name: internshipForm.company_name.trim(),
      domain: internshipForm.domain,
      description: internshipForm.description.trim(),
      responsibilities: internshipForm.responsibilities.trim(),
      required_skills: internshipForm.required_skills
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
      target_domains: internshipForm.target_domains,
      eligibility: internshipForm.eligibility.trim(),
      qualification: internshipForm.qualification.trim(),
      location: internshipForm.location.trim(),
      stipend_amount:
        internshipForm.stipend_type === "Paid" &&
          internshipForm.stipend_amount !== ""
          ? Number(internshipForm.stipend_amount)
          : null,
      vacancies: Math.max(
        1,
        Number(internshipForm.vacancies) || 1
      ),
      deadline: internshipForm.deadline || null,
      application_url: internshipForm.application_url.trim(),
    };

    try {
      setSavingInternship(true);

      const editing = Boolean(editingInternship);

      const url = editing
        ? `${API_URL}/admin/internships/${editingInternship!.id}`
        : `${API_URL}/admin/internships`;

      const response = await fetch(url, {
        method: editingInternship ? "PATCH" : "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      await readResponse(response);

      // const data = await readResponse(response);

      setShowInternshipModal(false);
      setEditingInternship(null);
      setInternshipForm(EMPTY_FORM);

      setActionMessage(
        requestedStatus === "Draft"
          ? editing
            ? "Internship draft updated successfully."
            : "Internship saved as draft successfully."
          : requestedStatus === "Published"
            ? editing
              ? "Internship updated and published successfully."
              : "Internship published successfully."
            : "Internship saved successfully."
      );

      await fetchInternships();
    } catch (err) {
      setInternshipError(
        err instanceof Error
          ? err.message
          : "Unable to save internship."
      );
    } finally {
      setSavingInternship(false);
    }
  };

  // ============================================
  // UPDATE INTERNSHIP STATUS
  // ============================================

  const updateInternshipStatus = async (
    item: Internship,
    newStatus: InternshipStatus
  ) => {
    if (
      newStatus === "Published" &&
      item.application_method === "External Link" &&
      !item.application_url
    ) {
      setInternshipError(
        "Edit this internship and add an application URL before publishing."
      );
      return;
    }

    if (
      !window.confirm(
        `Change "${item.title}" to ${newStatus}?`
      )
    ) return;

    try {
      setInternshipActionId(item.id);
      setInternshipError("");

      const response = await fetch(
        `${API_URL}/admin/internships/${item.id}`,
        {
          method: "PATCH",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: newStatus }),
        }
      );

      await readResponse(response);

      setActionMessage(
        `${item.title} is now ${newStatus}.`
      );

      await fetchInternships();
    } catch (err) {
      setInternshipError(
        err instanceof Error
          ? err.message
          : "Unable to update internship."
      );
    } finally {
      setInternshipActionId(null);
    }
  };

  // ============================================
  // DELETE INTERNSHIP
  // ============================================

  const deleteInternship = async (item: Internship) => {
    if (
      !window.confirm(
        `Permanently delete "${item.title}"?`
      )
    ) return;

    try {
      setInternshipActionId(item.id);

      const response = await fetch(
        `${API_URL}/admin/internships/${item.id}`,
        {
          method: "DELETE",
          credentials: "include",
        }
      );

      await readResponse(response);

      setActionMessage("Internship deleted successfully.");
      await fetchInternships();
    } catch (err) {
      setInternshipError(
        err instanceof Error
          ? err.message
          : "Unable to delete internship."
      );
    } finally {
      setInternshipActionId(null);
    }
  };

  // ============================================
  // STUDENT PROFILE DETAILS
  // ============================================

  const education = selectedStudent
    ? getStudentEducation(selectedStudent)
    : null;

  // ============================================
  // RENDER
  // ============================================

  return (
    <div className="admin-module-page">

      <div className="admin-module-header">
        <div>
          <span className="admin-module-eyebrow">
            STUDENT MANAGEMENT
          </span>
          <h1>Students</h1>
          <p>
            Manage student profiles, registrations and internship
            opportunities.
          </p>
        </div>

        <button
          type="button"
          className="admin-students-refresh"
          onClick={() => {
            if (activeTab === "students") {
              fetchStudents();
              fetchStats();
            } else {
              fetchInternships();
            }
          }}
          disabled={loading || internshipLoading}
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="admin-students-alert error">
          <AlertCircle size={18} />
          <span>{error}</span>
          <button type="button" onClick={() => setError("")}>
            <X size={16} />
          </button>
        </div>
      )}

      {actionMessage && (
        <div className="admin-students-alert success">
          <CheckCircle size={18} />
          <span>{actionMessage}</span>
          <button
            type="button"
            onClick={() => setActionMessage("")}
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* MAIN TABS */}

      <div className="admin-students-tabs">
        <button
          type="button"
          className={activeTab === "students" ? "active" : ""}
          onClick={() => setActiveTab("students")}
        >
          <Users size={18} />
          Student Management
          <span>{stats.total}</span>
        </button>

        <button
          type="button"
          className={activeTab === "internships" ? "active" : ""}
          onClick={() => setActiveTab("internships")}
        >
          <BriefcaseBusiness size={18} />
          Internship Vacancies
          <span>{internshipStats.total}</span>
        </button>
      </div>

      {/* ========================================
          STUDENT MANAGEMENT
      ======================================== */}

      {activeTab === "students" && (
        <>
          <div className="admin-module-stats">
            <div className="admin-module-stat">
              <GraduationCap />
              <span>Total Students</span>
              <strong>{statsLoading ? "—" : stats.total}</strong>
            </div>

            <div className="admin-module-stat">
              <Clock />
              <span>Pending Reviews</span>
              <strong>{statsLoading ? "—" : stats.pending}</strong>
            </div>

            <div className="admin-module-stat">
              <UserCheck />
              <span>Approved Students</span>
              <strong>{statsLoading ? "—" : stats.approved}</strong>
            </div>

            <div className="admin-module-stat">
              <ShieldCheck />
              <span>Rejected / Suspended</span>
              <strong>
                {statsLoading
                  ? "—"
                  : stats.rejected + stats.suspended}
              </strong>
            </div>
          </div>

          <section className="admin-module-card">
            <div className="admin-module-card-header">
              <div>
                <h2>Student Registrations</h2>
                <p>
                  Complete student details from the registration form.
                </p>
              </div>

              <div className="admin-students-total">
                <Users size={16} />
                {pagination.total} Records
              </div>
            </div>

            <div className="admin-module-toolbar">
              <div className="admin-module-search">
                <Search size={17} />
                <input
                  type="text"
                  placeholder="Search name, mobile or email..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                />
              </div>

              <select
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(1);
                }}
              >
                {STUDENT_STATUSES.map((item) => (
                  <option key={item} value={item}>
                    {item === "All" ? "All Statuses" : item}
                  </option>
                ))}
              </select>

              <select
                value={studentDomainFilter}
                onChange={(e) =>
                  setStudentDomainFilter(e.target.value)
                }
              >
                <option value="All">All Student Domains</option>
                {studentDomains.map((domain) => (
                  <option key={domain} value={domain}>
                    {domain}
                  </option>
                ))}
              </select>
            </div>

            <div className="admin-students-table-wrapper">
              <table className="admin-students-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Contact</th>
                    <th>Course / Specialization</th>
                    <th>Interested Areas</th>
                    <th>Registered</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={7}>
                        <div className="admin-students-loading">
                          <Loader2 className="admin-students-spinner" />
                          Loading students...
                        </div>
                      </td>
                    </tr>
                  ) : filteredStudents.length === 0 ? (
                    <tr>
                      <td colSpan={7}>
                        <div className="admin-module-empty">
                          <GraduationCap size={38} />
                          <h3>No students found</h3>
                          <p>
                            Change your search or domain filter.
                          </p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredStudents.map((student) => {
                      const details = getStudentEducation(student);

                      return (
                        <tr key={student.id}>
                          <td>
                            <div className="admin-student-name">
                              <div className="admin-student-avatar">
                                {student.full_name
                                  ?.charAt(0)
                                  .toUpperCase() || "S"}
                              </div>
                              <div>
                                <strong>{student.full_name}</strong>
                                <span>Student ID: #{student.id}</span>
                              </div>
                            </div>
                          </td>

                          <td>
                            <div className="admin-student-contact">
                              <span>
                                <Mail size={13} />
                                {student.email}
                              </span>
                              <span>
                                <Phone size={13} />
                                {student.mobile}
                              </span>
                            </div>
                          </td>

                          <td>
                            <div className="admin-student-contact">
                              <strong>
                                {details.course || "Not specified"}
                              </strong>
                              <span>
                                {details.specialization || "No specialization"}
                              </span>
                            </div>
                          </td>

                          <td>
                            <span>
                              {details.interestedAreas.length
                                ? details.interestedAreas.join(", ")
                                : "Not specified"}
                            </span>
                          </td>

                          <td>
                            <span className="admin-student-date">
                              <CalendarDays size={14} />
                              {formatDate(
                                student.submitted_at || student.created_at
                              )}
                            </span>
                          </td>

                          <td>
                            <span
                              className={`admin-student-status ${statusClass(
                                student.status
                              )}`}
                            >
                              {student.status}
                            </span>
                          </td>

                          <td>
                            <div className="admin-student-actions">
                              <button
                                type="button"
                                className="admin-student-action view"
                                title="View complete profile"
                                onClick={() => viewStudent(student)}
                              >
                                <Eye size={16} />
                              </button>

                              {student.status !== "Approved" && (
                                <button
                                  type="button"
                                  className="admin-student-action approve"
                                  title="Approve"
                                  disabled={actionLoading === student.id}
                                  onClick={() =>
                                    updateStudentStatus(student, "Approved")
                                  }
                                >
                                  <CheckCircle size={16} />
                                </button>
                              )}

                              {student.status !== "Rejected" && (
                                <button
                                  type="button"
                                  className="admin-student-action reject"
                                  title="Reject"
                                  disabled={actionLoading === student.id}
                                  onClick={() =>
                                    updateStudentStatus(student, "Rejected")
                                  }
                                >
                                  <XCircle size={16} />
                                </button>
                              )}

                              {student.status !== "Suspended" && (
                                <button
                                  type="button"
                                  className="admin-student-action suspend"
                                  title="Suspend"
                                  disabled={actionLoading === student.id}
                                  onClick={() =>
                                    updateStudentStatus(student, "Suspended")
                                  }
                                >
                                  <Ban size={16} />
                                </button>
                              )}

                              {(student.status === "Rejected" ||
                                student.status === "Suspended") && (
                                  <button
                                    type="button"
                                    className="admin-student-action restore"
                                    title="Restore"
                                    disabled={actionLoading === student.id}
                                    onClick={() =>
                                      updateStudentStatus(
                                        student,
                                        "Pending Review"
                                      )
                                    }
                                  >
                                    <RefreshCw size={16} />
                                  </button>
                                )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {!loading && pagination.totalPages > 0 && (
              <div className="admin-students-pagination">
                <span>
                  Showing {(page - 1) * pagination.limit + 1}–
                  {Math.min(
                    page * pagination.limit,
                    pagination.total
                  )}{" "}
                  of {pagination.total} students
                </span>

                <div>
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((value) => value - 1)}
                  >
                    <ChevronLeft size={17} />
                    Previous
                  </button>

                  <span>
                    Page {page} of {pagination.totalPages}
                  </span>

                  <button
                    type="button"
                    disabled={page >= pagination.totalPages}
                    onClick={() => setPage((value) => value + 1)}
                  >
                    Next
                    <ChevronRight size={17} />
                  </button>
                </div>
              </div>
            )}
          </section>
        </>
      )}

      {/* ========================================
          INTERNSHIP MANAGEMENT
      ======================================== */}

      {activeTab === "internships" && (
        <>
          <div className="admin-module-stats">
            <div className="admin-module-stat">
              <BriefcaseBusiness />
              <span>Total Vacancies</span>
              <strong>{internshipStats.total}</strong>
            </div>

            <div className="admin-module-stat">
              <CheckCircle />
              <span>Published</span>
              <strong>{internshipStats.published}</strong>
            </div>

            <div className="admin-module-stat">
              <Clock />
              <span>Drafts</span>
              <strong>{internshipStats.draft}</strong>
            </div>

            <div className="admin-module-stat">
              <XCircle />
              <span>Closed</span>
              <strong>{internshipStats.closed}</strong>
            </div>
          </div>

          <section className="admin-module-card">
            <div className="admin-module-card-header">
              <div>
                <h2>Internship Vacancies</h2>
                <p>
                  Create internship opportunities and assign them
                  to the relevant student domains.
                </p>
              </div>

              <button
                type="button"
                className="admin-students-refresh"
                onClick={openCreateInternship}
              >
                <Plus size={17} />
                Add Internship
              </button>
            </div>

            {internshipError && (
              <div className="admin-students-alert error">
                <AlertCircle size={18} />
                <span>{internshipError}</span>
                <button
                  type="button"
                  onClick={() => setInternshipError("")}
                >
                  <X size={16} />
                </button>
              </div>
            )}

            <div className="admin-module-toolbar">
              <div className="admin-module-search">
                <Search size={17} />
                <input
                  value={internshipSearch}
                  onChange={(e) => setInternshipSearch(e.target.value)}
                  placeholder="Search title or company..."
                />
              </div>

              <select
                value={internshipStatusFilter}
                onChange={(e) =>
                  setInternshipStatusFilter(e.target.value)
                }
              >
                <option value="All">All Statuses</option>
                <option value="Draft">Draft</option>
                <option value="Published">Published</option>
                <option value="Closed">Closed</option>
              </select>

              <select
                value={internshipDomainFilter}
                onChange={(e) =>
                  setInternshipDomainFilter(e.target.value)
                }
              >
                <option value="All">All Domains</option>
                {internshipDomains.map((domain) => (
                  <option key={domain} value={domain}>
                    {domain}
                  </option>
                ))}
              </select>
            </div>

            <div className="admin-students-table-wrapper">
              <table className="admin-students-table">
                <thead>
                  <tr>
                    <th>Internship</th>
                    <th>Company</th>
                    <th>Domain</th>
                    <th>Work Mode</th>
                    <th>Vacancies</th>
                    <th>Deadline</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {internshipLoading ? (
                    <tr>
                      <td colSpan={8}>
                        <div className="admin-students-loading">
                          <Loader2 className="admin-students-spinner" />
                          Loading internships...
                        </div>
                      </td>
                    </tr>
                  ) : filteredInternships.length === 0 ? (
                    <tr>
                      <td colSpan={8}>
                        <div className="admin-module-empty">
                          <BriefcaseBusiness size={38} />
                          <h3>No internship vacancies found</h3>
                          <p>
                            Create a new internship vacancy to display
                            it in the Student Hub.
                          </p>
                          <button
                            type="button"
                            className="admin-students-refresh"
                            onClick={openCreateInternship}
                          >
                            <Plus size={16} />
                            Create Internship
                          </button>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredInternships.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <div className="admin-student-name">
                            <div className="admin-student-avatar">
                              <BriefcaseBusiness size={17} />
                            </div>
                            <div>
                              <strong>{item.title}</strong>
                              <span>{item.duration || "Duration not specified"}</span>
                            </div>
                          </div>
                        </td>

                        <td>{item.company_name}</td>
                        <td>{item.domain}</td>
                        <td>{item.work_mode}</td>
                        <td>{item.vacancies}</td>
                        <td>
                          <span className="admin-student-date">
                            <CalendarDays size={14} />
                            {formatDate(item.deadline)}
                          </span>
                        </td>

                        <td>
                          <span
                            className={`admin-student-status ${statusClass(
                              item.status
                            )}`}
                          >
                            {item.status}
                          </span>
                        </td>

                        <td>
                          <div className="admin-student-actions">
                            <button
                              type="button"
                              className="admin-student-action view"
                              title="Edit"
                              onClick={() => openEditInternship(item)}
                            >
                              <Pencil size={16} />
                            </button>

                            {item.status !== "Published" && (
                              <button
                                type="button"
                                className="admin-student-action approve"
                                title="Publish"
                                disabled={internshipActionId === item.id}
                                onClick={() =>
                                  updateInternshipStatus(item, "Published")
                                }
                              >
                                <Send size={16} />
                              </button>
                            )}

                            {item.status === "Published" && (
                              <button
                                type="button"
                                className="admin-student-action suspend"
                                title="Close vacancy"
                                disabled={internshipActionId === item.id}
                                onClick={() =>
                                  updateInternshipStatus(item, "Closed")
                                }
                              >
                                <Ban size={16} />
                              </button>
                            )}

                            {item.status === "Closed" && (
                              <button
                                type="button"
                                className="admin-student-action restore"
                                title="Reopen vacancy"
                                disabled={internshipActionId === item.id}
                                onClick={() =>
                                  updateInternshipStatus(item, "Published")
                                }
                              >
                                <RefreshCw size={16} />
                              </button>
                            )}

                            <button
                              type="button"
                              className="admin-student-action reject"
                              title="Delete"
                              disabled={internshipActionId === item.id}
                              onClick={() => deleteInternship(item)}
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="admin-student-detail-section admin-internship-rules">
              <h3>
                <Globe size={17} />
                Student Visibility
              </h3>

              <p>
                Published internships are made available to eligible
                students through the Student Hub.
              </p>

              <ul>
                <li>
                  <strong>All domains:</strong> Leave target domains
                  unselected to allow all eligible students to see
                  the vacancy.
                </li>
                <li>
                  <strong>Specific domains:</strong> Select one or
                  more domains to restrict the vacancy to matching
                  student profiles.
                </li>
                <li>
                  <strong>Draft:</strong> Only admins can see drafts.
                </li>
                <li>
                  <strong>Closed:</strong> Students cannot apply to
                  closed vacancies.
                </li>
              </ul>
            </div>
          </section>
        </>
      )}

      {/* ========================================
          CREATE / EDIT INTERNSHIP MODAL
      ======================================== */}

      {showInternshipModal && (
        <div
          className="admin-student-modal-overlay"
          onMouseDown={(e) => {
            if (
              e.target === e.currentTarget &&
              !savingInternship
            ) {
              setShowInternshipModal(false);
            }
          }}
        >
          <div
            className="admin-student-modal admin-internship-modal"
            role="dialog"
            aria-modal="true"
          >
            <div className="admin-student-modal-header">
              <div>
                <span className="admin-module-eyebrow">
                  INTERNSHIP MANAGEMENT
                </span>
                <h2>
                  {editingInternship
                    ? "Edit Internship"
                    : "Create Internship"}
                </h2>
                <span>
                  Enter vacancy details and select eligible
                  student domains.
                </span>
              </div>

              <button
                type="button"
                onClick={() => setShowInternshipModal(false)}
                disabled={savingInternship}
              >
                <X size={21} />
              </button>
            </div>

            <form onSubmit={saveInternship}>
              <div className="admin-student-modal-body">

                {internshipError && (
                  <div className="admin-students-alert error">
                    <AlertCircle size={17} />
                    <span>{internshipError}</span>
                  </div>
                )}

                {/* BASIC INFORMATION */}

                <section className="admin-student-detail-section">
                  <h3>
                    <Building2 size={17} />
                    Basic Information
                  </h3>

                  <div className="admin-internship-form-grid">
                    <label>
                      Internship Title *
                      <input
                        value={internshipForm.title}
                        onChange={(e) =>
                          updateField("title", e.target.value)
                        }
                        placeholder="e.g. Frontend Developer Intern"
                      />
                    </label>

                    <label>
                      Company Name *
                      <input
                        required
                        value={internshipForm.company_name}
                        onChange={(e) =>
                          updateField("company_name", e.target.value)
                        }
                        placeholder="Company name"
                      />
                    </label>

                    <label>
                      Main Domain *
                      <select
                        required
                        value={internshipForm.domain}
                        onChange={(e) =>
                          updateField("domain", e.target.value)
                        }
                      >
                        <option value="">Select domain</option>
                        {DOMAINS.map((domain) => (
                          <option key={domain} value={domain}>
                            {domain}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label>
                      Work Mode
                      <select
                        value={internshipForm.work_mode}
                        onChange={(e) =>
                          updateField("work_mode", e.target.value)
                        }
                      >
                        <option>Remote</option>
                        <option>Hybrid</option>
                        <option>On-site</option>
                      </select>
                    </label>

                    <label>
                      Location
                      <input
                        value={internshipForm.location}
                        onChange={(e) =>
                          updateField("location", e.target.value)
                        }
                        placeholder="City / State / Remote"
                      />
                    </label>

                    <label>
                      Duration
                      <input
                        value={internshipForm.duration}
                        onChange={(e) =>
                          updateField("duration", e.target.value)
                        }
                        placeholder="e.g. 3 Months"
                      />
                    </label>
                  </div>
                </section>

                {/* DESCRIPTION */}

                <section className="admin-student-detail-section">
                  <h3>
                    <BookOpen size={17} />
                    Internship Description
                  </h3>

                  <label className="admin-internship-full-field">
                    Description *
                    <textarea
                      required
                      rows={5}
                      value={internshipForm.description}
                      onChange={(e) =>
                        updateField("description", e.target.value)
                      }
                      placeholder="Describe the opportunity and what students will learn..."
                    />
                  </label>

                  <label className="admin-internship-full-field">
                    Responsibilities
                    <textarea
                      rows={4}
                      value={internshipForm.responsibilities}
                      onChange={(e) =>
                        updateField("responsibilities", e.target.value)
                      }
                      placeholder="List the intern's responsibilities..."
                    />
                  </label>

                  <label className="admin-internship-full-field">
                    Required Skills
                    <input
                      value={internshipForm.required_skills}
                      onChange={(e) =>
                        updateField("required_skills", e.target.value)
                      }
                      placeholder="React, JavaScript, HTML, CSS"
                    />
                    <small>Separate skills with commas.</small>
                  </label>
                </section>

                {/* ELIGIBILITY */}

                <section className="admin-student-detail-section">
                  <h3>
                    <GraduationCap size={17} />
                    Eligibility
                  </h3>

                  <div className="admin-internship-form-grid">
                    <label>
                      Qualification
                      <input
                        value={internshipForm.qualification}
                        onChange={(e) =>
                          updateField("qualification", e.target.value)
                        }
                        placeholder="B.Tech, BBA, MBA, Diploma..."
                      />
                    </label>

                    <label>
                      Number of Vacancies
                      <input
                        type="number"
                        min="1"
                        value={internshipForm.vacancies}
                        onChange={(e) =>
                          updateField("vacancies", e.target.value)
                        }
                      />
                    </label>
                  </div>

                  <label className="admin-internship-full-field">
                    Eligibility Criteria
                    <textarea
                      rows={4}
                      value={internshipForm.eligibility}
                      onChange={(e) =>
                        updateField("eligibility", e.target.value)
                      }
                      placeholder="Year of study, minimum marks, experience requirements..."
                    />
                  </label>
                </section>

                {/* STIPEND */}

                <section className="admin-student-detail-section">
                  <h3>
                    <IndianRupee size={17} />
                    Stipend
                  </h3>

                  <div className="admin-internship-form-grid">
                    <label>
                      Stipend Type
                      <select
                        value={internshipForm.stipend_type}
                        onChange={(e) =>
                          updateField("stipend_type", e.target.value)
                        }
                      >
                        <option value="Paid">Paid</option>
                        <option value="Unpaid">Unpaid</option>
                        <option value="Performance Based">
                          Performance Based
                        </option>
                      </select>
                    </label>

                    {internshipForm.stipend_type === "Paid" && (
                      <label>
                        Monthly Stipend (₹)
                        <input
                          type="number"
                          min="0"
                          value={internshipForm.stipend_amount}
                          onChange={(e) =>
                            updateField("stipend_amount", e.target.value)
                          }
                          placeholder="e.g. 10000"
                        />
                      </label>
                    )}
                  </div>
                </section>

                {/* DOMAIN TARGETING */}

                <section className="admin-student-detail-section">
                  <h3>
                    <Users size={17} />
                    Target Student Domains
                  </h3>

                  <p>
                    Select the domains of students who should receive
                    this opportunity.
                  </p>

                  <label className="admin-internship-domain-option">
                    <input
                      type="checkbox"
                      checked={
                        internshipForm.target_domains.length === 0
                      }
                      onChange={() =>
                        updateField("target_domains", [])
                      }
                    />
                    <span>
                      <Globe size={17} />
                      All Domains
                    </span>
                  </label>

                  <div className="admin-internship-domain-options">
                    {DOMAINS.map((domain) => (
                      <label
                        key={domain}
                        className="admin-internship-domain-option"
                      >
                        <input
                          type="checkbox"
                          checked={internshipForm.target_domains.includes(
                            domain
                          )}
                          onChange={() => toggleDomain(domain)}
                        />
                        <span>{domain}</span>
                      </label>
                    ))}
                  </div>

                  <small>
                    If no target domains are selected, the vacancy
                    is available to all domains. Selecting domains
                    restricts its visibility.
                  </small>
                </section>

                {/* APPLICATION DETAILS */}

                <section className="admin-student-detail-section">
                  <h3>
                    <ExternalLink size={17} />
                    Application Details
                  </h3>

                  <div className="admin-internship-form-grid">
                    <label>
                      Application Method
                      <select
                        value={internshipForm.application_method}
                        onChange={(e) =>
                          updateField(
                            "application_method",
                            e.target.value
                          )
                        }
                      >
                        <option value="External Link">
                          External Link
                        </option>
                        <option value="Internal Application">
                          Internal Application
                        </option>
                      </select>
                    </label>

                    <label>
                      Application Deadline
                      <input
                        type="date"
                        value={internshipForm.deadline}
                        onChange={(e) =>
                          updateField("deadline", e.target.value)
                        }
                      />
                    </label>
                  </div>

                  {internshipForm.application_method ===
                    "External Link" && (
                      <label className="admin-internship-full-field">
                        Application URL
                        <input
                          type="url"
                          value={internshipForm.application_url}
                          onChange={(e) =>
                            updateField("application_url", e.target.value)
                          }
                          placeholder="https://company.com/apply"
                        />
                      </label>
                    )}
                </section>

                {/* PUBLICATION */}

                <section className="admin-student-detail-section">
                  <h3>
                    <Send size={17} />
                    Publication Settings
                  </h3>

                  <label className="admin-internship-full-field">
                    Status
                    <select
                      value={internshipForm.status}
                      onChange={(e) =>
                        updateField(
                          "status",
                          e.target.value as InternshipStatus
                        )
                      }
                    >
                      <option value="Draft">Save as Draft</option>
                      <option value="Published">Publish</option>
                      <option value="Closed">Closed</option>
                    </select>
                  </label>

                  <p>
                    Only published and currently valid vacancies
                    should appear in the Student Hub.
                  </p>
                </section>
              </div>


              <div className="admin-student-modal-footer internship-form-footer">
                <button
                  type="button"
                  className="admin-student-modal-button close"
                  disabled={savingInternship}
                  onClick={() => setShowInternshipModal(false)}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  name="internshipAction"
                  value="Draft"
                  className="admin-student-modal-button draft"
                  disabled={savingInternship}
                >
                  {savingInternship ? (
                    <Loader2 size={16} />
                  ) : (
                    <Save size={16} />
                  )}
                  Save Draft
                </button>

                <button
                  type="submit"
                  name="internshipAction"
                  value="Published"
                  className="admin-student-modal-button publish"
                  disabled={savingInternship}
                >
                  {savingInternship ? (
                    <Loader2 size={16} />
                  ) : (
                    <Send size={16} />
                  )}
                  {editingInternship ? "Update & Publish" : "Publish Internship"}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* ========================================
          COMPLETE STUDENT PROFILE
      ======================================== */}

      {selectedStudent && education && (
        <div
          className="admin-student-modal-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setSelectedStudent(null);
            }
          }}
        >
          <div
            className="admin-student-modal"
            role="dialog"
            aria-modal="true"
          >
            <div className="admin-student-modal-header">
              <div>
                <span className="admin-module-eyebrow">
                  COMPLETE STUDENT PROFILE
                </span>
                <h2>{selectedStudent.full_name}</h2>
                <span>Student ID: #{selectedStudent.id}</span>
              </div>

              <button
                type="button"
                onClick={() => setSelectedStudent(null)}
              >
                <X size={21} />
              </button>
            </div>

            <div className="admin-student-modal-body">

              <section className="admin-student-detail-section">
                <h3>Personal Information</h3>

                <div className="admin-student-detail-grid">
                  {[
                    ["Full Name", selectedStudent.full_name],
                    ["Mobile", selectedStudent.mobile],
                    ["Email", selectedStudent.email],
                    ["Date of Birth", getString(
                      selectedStudent.application_data || {},
                      ["dob", "dateOfBirth"]
                    )],
                    ["Gender", getString(
                      selectedStudent.application_data || {},
                      ["gender"]
                    )],
                    ["WhatsApp", getString(
                      selectedStudent.application_data || {},
                      ["whatsapp"]
                    )],
                    ["Address", getString(
                      selectedStudent.application_data || {},
                      ["address"]
                    )],
                    ["City", getString(
                      selectedStudent.application_data || {},
                      ["city"]
                    )],
                    ["State", getString(
                      selectedStudent.application_data || {},
                      ["state"]
                    )],
                    ["PIN Code", getString(
                      selectedStudent.application_data || {},
                      ["pincode"]
                    )],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <span>{label}</span>
                      <strong>{value || "—"}</strong>
                    </div>
                  ))}
                </div>
              </section>

              <section className="admin-student-detail-section">
                <h3>
                  <GraduationCap size={17} />
                  Education Details
                </h3>

                <div className="admin-student-detail-grid">
                  {[
                    ["Education Level", education.educationLevel],
                    ["Course", education.course],
                    ["Institution", education.institution],
                    ["Specialization", education.specialization],
                    ["Graduation Year", education.graduationYear],
                    ["Experience Level", education.experienceLevel],
                    ["Skills", education.skills],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <span>{label}</span>
                      <strong>{value || "—"}</strong>
                    </div>
                  ))}
                </div>
              </section>

              <section className="admin-student-detail-section">
                <h3>Skills & Interested Areas</h3>

                <div className="admin-student-detail-grid">
                  <div>
                    <span>Interested Areas</span>
                    <strong>
                      {education.interestedAreas.join(", ") || "—"}
                    </strong>
                  </div>

                  <div>
                    <span>Learning Format</span>
                    <strong>
                      {getString(
                        selectedStudent.application_data || {},
                        ["learningFormat"]
                      ) || "—"}
                    </strong>
                  </div>

                  <div>
                    <span>Preferred Mode</span>
                    <strong>
                      {getString(
                        selectedStudent.application_data || {},
                        ["preferredMode"]
                      ) || "—"}
                    </strong>
                  </div>

                  <div>
                    <span>Preferred Days</span>
                    <strong>
                      {getArray(
                        selectedStudent.application_data || {},
                        ["preferredDays"]
                      ).join(", ") || "—"}
                    </strong>
                  </div>

                  <div>
                    <span>Preferred Time</span>
                    <strong>
                      {getString(
                        selectedStudent.application_data || {},
                        ["preferredTime"]
                      ) || "—"}
                    </strong>
                  </div>

                  <div>
                    <span>Availability</span>
                    <strong>
                      {getString(
                        selectedStudent.application_data || {},
                        ["availability"]
                      ) || "—"}
                    </strong>
                  </div>

                  <div>
                    <span>Career Goal</span>
                    <strong>
                      {getString(
                        selectedStudent.application_data || {},
                        ["careerGoal"]
                      ) || "—"}
                    </strong>
                  </div>

                  <div>
                    <span>Learning Goals</span>
                    <strong>
                      {getArray(
                        selectedStudent.application_data || {},
                        ["learningGoals"]
                      ).join(", ") || "—"}
                    </strong>
                  </div>
                </div>
              </section>

              <section className="admin-student-detail-section">
                <h3>Uploaded Documents</h3>

                <div className="admin-student-detail-grid">
                  <div>
                    <span>Profile Photo</span>
                    <strong>
                      {selectedStudent.profile_photo_name || "Not uploaded"}
                    </strong>
                  </div>
                  <div>
                    <span>Education Proof</span>
                    <strong>
                      {selectedStudent.education_proof_name || "Not uploaded"}
                    </strong>
                  </div>
                </div>
              </section>

              <section className="admin-student-detail-section">
                <h3>Legal Acceptance</h3>

                <div className="admin-student-detail-grid">
                  {Object.entries(
                    selectedStudent.legal_acceptance || {}
                  ).map(([key, value]) => (
                    <div key={key}>
                      <span>{key.replace(/_/g, " ")}</span>
                      <strong>{formatValue(value)}</strong>
                    </div>
                  ))}

                  {!Object.keys(
                    selectedStudent.legal_acceptance || {}
                  ).length && (
                      <p className="admin-student-no-data">
                        No legal acceptance information available.
                      </p>
                    )}
                </div>
              </section>

              {/* MATCHING INTERNSHIPS */}

              <section className="admin-student-detail-section">
                <h3>
                  <BriefcaseBusiness size={17} />
                  Matching Internship Opportunities
                </h3>

                <p>
                  Published opportunities matched against this
                  student's registered education and interests.
                </p>

                {internships.filter(
                  (item) =>
                    item.status === "Published" &&
                    (!item.deadline ||
                      new Date(item.deadline) >= new Date(
                        new Date().toDateString()
                      )) &&
                    domainMatches(selectedStudent, item)
                ).length ? (
                  <div className="admin-student-matched-internships">
                    {internships
                      .filter(
                        (item) =>
                          item.status === "Published" &&
                          (!item.deadline ||
                            new Date(item.deadline) >= new Date(
                              new Date().toDateString()
                            )) &&
                          domainMatches(selectedStudent, item)
                      )
                      .map((item) => (
                        <div key={item.id}>
                          <strong>{item.title}</strong>
                          <span>{item.company_name}</span>
                          <small>
                            {item.domain} · {item.work_mode}
                          </small>
                        </div>
                      ))}
                  </div>
                ) : (
                  <p className="admin-student-no-data">
                    No matching published internships currently available.
                  </p>
                )}
              </section>
            </div>

            <div className="admin-student-modal-footer">
              {selectedStudent.status !== "Approved" && (
                <button
                  type="button"
                  className="admin-student-modal-button approve"
                  disabled={actionLoading === selectedStudent.id}
                  onClick={() =>
                    updateStudentStatus(selectedStudent, "Approved")
                  }
                >
                  <CheckCircle size={16} />
                  Approve Student
                </button>
              )}

              {selectedStudent.status !== "Rejected" && (
                <button
                  type="button"
                  className="admin-student-modal-button reject"
                  disabled={actionLoading === selectedStudent.id}
                  onClick={() =>
                    updateStudentStatus(selectedStudent, "Rejected")
                  }
                >
                  <XCircle size={16} />
                  Reject
                </button>
              )}

              <button
                type="button"
                className="admin-student-modal-button close"
                onClick={() => setSelectedStudent(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
