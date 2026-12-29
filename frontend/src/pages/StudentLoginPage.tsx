import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Eye,
  EyeOff,
  GraduationCap,
  LockKeyhole,
  Mail,
  ShieldCheck,
} from "lucide-react";
import "./StudentLoginPage.css";

type LoginResponse = {
  success?: boolean;
  message?: string;
  student?: Record<string, unknown>;
};

export default function StudentLoginPage() {
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");

    const cleanIdentifier = identifier.trim();

    if (!cleanIdentifier || !password) {
      setError("Please enter your registered email/mobile number and password.");
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch("/api/students/auth/login", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          identifier: cleanIdentifier,
          password,
        }),
      });

      const result = await response.json().catch(() => ({})) as LoginResponse;

      if (!response.ok || result.success === false) {
        setError(
          result.message ||
          (response.status === 401
            ? "Invalid email/mobile number or password."
            : response.status === 403
              ? "Your account is not currently permitted to sign in."
              : "Unable to sign in. Please try again.")
        );
        return;
      }

      navigate("/student-hub", { replace: true });
    } catch {
      setError("Unable to connect to the server. Please check your internet connection and try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="student-login-page">
      <div className="student-login-card">
        <div className="student-login-brand">
          <div className="student-login-logo">
            <GraduationCap size={30} />
          </div>
          <span>Need One Service</span>
        </div>

        <div className="student-login-heading">
          <span className="student-login-eyebrow">STUDENT PORTAL</span>
          <h1>Welcome back!</h1>
          <p>Sign in to continue to your student dashboard.</p>
        </div>

        <form onSubmit={handleSubmit} className="student-login-form">
          <label htmlFor="student-identifier">
            Email address or mobile number
          </label>

          <div className="student-login-input-wrap">
            <Mail size={19} />
            <input
              id="student-identifier"
              type="text"
              value={identifier}
              onChange={(event) => setIdentifier(event.target.value)}
              placeholder="Enter email or mobile number"
              autoComplete="username"
              required
              disabled={isSubmitting}
            />
          </div>

          <label htmlFor="student-password">Password</label>

          <div className="student-login-input-wrap">
            <LockKeyhole size={19} />
            <input
              id="student-password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter your password"
              autoComplete="current-password"
              required
              disabled={isSubmitting}
            />
            <button
              type="button"
              className="student-password-toggle"
              onClick={() => setShowPassword((current) => !current)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              disabled={isSubmitting}
            >
              {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
            </button>
          </div>

          {error && (
            <div className="student-login-error" role="alert">
              {error}
            </div>
          )}

          <button
            type="submit"
            className="student-login-submit"
            disabled={isSubmitting}
          >
            {isSubmitting ? "Signing in..." : "Sign In"}
            {!isSubmitting && <ArrowRight size={19} />}
          </button>
        </form>

        <div className="student-login-security">
          <ShieldCheck size={18} />
          <span>Your student account is protected by secure sign-in.</span>
        </div>

        <div className="student-login-register">
          New to the student portal?
          <Link to="/register-student">Create an account</Link>
        </div>

        <Link to="/" className="student-login-home">
          Back to Home
        </Link>
      </div>
    </div>
  );
}