// Login form — authenticates via request.auth.login, enforces a client-side lockout timer
// when the backend returns locked_until, and writes all user profile fields to localStorage
// on success. Accepts switchToRegister and switchToForgot props so it can be embedded inside
// AuthModal without triggering a page navigation.
import React, { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { sendMessage } from "../services/messaging";
import { clearUserSession, setUserToken } from "../services/auth";
import { Eye, EyeOff } from "lucide-react";
// localStorage key that stores the Unix timestamp (seconds) when the lockout expires.
const LOCKOUT_KEY = "canine_lockout_until";
function formatCountdown(secs) {
  const m = Math.floor(secs / 60).toString().padStart(2, "0");
  const s = (secs % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}
export default function Login({ switchToForgot }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [resendSent, setResendSent] = useState(false);
  const [resending, setResending] = useState(false);
  // Lazy initialiser reads the lockout timestamp saved from a previous failed-login response
  // and converts it to a remaining-seconds countdown so the timer resumes across page refreshes.
  const [lockoutRemaining, setLockoutRemaining] = useState(() => {
    const until = parseInt(localStorage.getItem(LOCKOUT_KEY) || "0", 10);
    const remaining = until - Math.floor(Date.now() / 1000);
    return remaining > 0 ? remaining : 0;
  });
  const navigate = useNavigate();
  const { pathname } = useLocation();
  // Detect the specific "verify your email" error so we can show the resend link inline.
  const isVerifyError = error.toLowerCase().includes("verify your email");
  const isLockedOut = lockoutRemaining > 0;
  // Ticks the countdown once per second and removes the key from localStorage when it reaches 0.
  useEffect(() => {
    if (!isLockedOut) return;
    const timer = setInterval(() => {
      setLockoutRemaining(prev => {
        if (prev <= 1) { localStorage.removeItem(LOCKOUT_KEY); return 0; }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [isLockedOut]);
  async function onSubmit(e) {
    e.preventDefault();
    if (lockoutRemaining > 0) return;
    setError("");
    if (!email || !password) {
      setError("Please fill in all fields");
      return;
    }
    setLoading(true);
    try {
      let clientIp = "unknown";
      try { clientIp = await fetch("/client-ip").then(r => r.text()); } catch { /* the backend handles "unknown" */ }
      const result = await sendMessage("request.auth.login", {
        email,
        password,
        clientIp,
      });
      if (result.success) {
        const user = result.user || {};
        // Clear any stale session data from a previous user, but keep theme preference and
        // geocache so the UI doesn't flicker and the shelter map doesn't need to re-geocode.
        clearUserSession();
        setUserToken(result.token);
        const fName = user.first_name || user.firstName || "";
        const lName = user.last_name  || user.lastName  || "";
        // A name the server does not have is left unset, so pages can fall back to the email.
        if (fName) localStorage.setItem("userFirstName", fName);
        if (lName) localStorage.setItem("userLastName", lName);
        const fullName = `${fName} ${lName}`.trim();
        if (fullName) localStorage.setItem("userFullName", fullName);
        else localStorage.removeItem("userFullName");
        localStorage.setItem("isAuthenticated", "true");
        localStorage.setItem("userEmail", email);
        localStorage.setItem("userId", user.user_id || "");
        localStorage.setItem("userRole", user.role || "adopter");
        if (user.phone)   localStorage.setItem("userPhone", user.phone);
        else              localStorage.removeItem("userPhone");
        if (user.address) localStorage.setItem("userAddress", user.address);
        else              localStorage.removeItem("userAddress");
        setLoading(false);
        // Someone who logged in from a dog's page stays on that dog.
        navigate(pathname.startsWith("/dogs/") ? pathname : "/dashboard");
        return;
      }
      setLoading(false);
      if (result.locked_until) {
        const remaining = result.locked_until - Math.floor(Date.now() / 1000);
        if (remaining > 0) {
          localStorage.setItem(LOCKOUT_KEY, result.locked_until.toString());
          setLockoutRemaining(remaining);
        }
      } else {
        setError(result.error || "Login failed. Invalid credentials.");
      }
    } catch (err) {
      setLoading(false);
      setError("Login failed. Backend or database may be offline.");
    }
  }
  const handleForgotPassword = (e) => {
    e.preventDefault();
    switchToForgot();
  };
  const handleResend = async (e) => {
    e.preventDefault();
    setResending(true);
    await sendMessage("request.auth.resendVerification", { email, app_url: window.location.origin });
    setResending(false);
    setResendSent(true);
  };
  return (
    <form onSubmit={onSubmit} style={styles.form}>
      {lockoutRemaining > 0 && (
        <div style={styles.error}>
          Locked out — {formatCountdown(lockoutRemaining)} remaining
        </div>
      )}
      {!lockoutRemaining && error && (
        <div style={styles.error}>
          {error}
          {isVerifyError && (
            <div style={{ marginTop: "8px" }}>
              {resendSent ? (
                <span style={{ color: "#166534", fontWeight: "600" }}>Verification email sent — check your inbox.</span>
              ) : (
                <a href="#" onClick={handleResend} style={{ color: "#8a5526", fontWeight: "700", textDecoration: "underline", fontSize: "13px" }}>
                  {resending ? "Sending…" : "Resend verification email"}
                </a>
              )}
            </div>
          )}
        </div>
      )}
      <div>
        <label htmlFor="login-email" style={styles.label}>Email</label>
        <input
          id="login-email"
          style={styles.input}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
        />
      </div>
      <div>
        <div style={styles.passwordHeader}>
          <label htmlFor="login-password" style={styles.label}>Password</label>
          <a href="#" onClick={handleForgotPassword} style={styles.forgotLink}>
            Forgot Password?
          </a>
        </div>
        <div style={{ position: "relative" }}>
          <input
            id="login-password"
            style={{ ...styles.input, paddingRight: "44px" }}
            type={showPassword ? "text" : "password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
          />
          <button
            type="button"
            onClick={() => setShowPassword(v => !v)}
            style={{ position: "absolute", right: "12px", top: "50%", transform: "translateY(-60%)", background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)", padding: "4px", display: "flex", alignItems: "center" }}
          >
            {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
      </div>
      <button style={{...styles.button, ...(lockoutRemaining > 0 ? {opacity: 0.5, cursor: "not-allowed"} : {})}} type="submit" disabled={loading || lockoutRemaining > 0}>
        {loading ? "Logging In..." : "Login"}
      </button>
    </form>
  );
}
const styles = {
  form: {
    display: "flex",
    flexDirection: "column",
    gap: "6px",
  },
  passwordHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  },
  label: {
    display: "block",
    marginBottom: "6px",
    fontWeight: "600",
    color: "var(--text-primary)",
  },
  forgotLink: {
    fontSize: "13px",
    color: "#a8662b",
    textDecoration: "none",
    fontWeight: "600",
    marginBottom: "6px",
  },
  input: {
    width: "100%",
    padding: "12px 14px",
    borderRadius: "12px",
    border: "1px solid #dcc8b7",
    background: "var(--card-bg)",
    color: "var(--text-primary)",
    fontSize: "15px",
    boxSizing: "border-box",
    marginBottom: "12px",
  },
  button: {
    width: "100%",
    padding: "13px 16px",
    borderRadius: "12px",
    border: "none",
    background: "#a8662b",
    color: "#fff",
    fontWeight: "700",
    fontSize: "16px",
    cursor: "pointer",
    marginTop: "6px",
    boxShadow: "0 10px 24px rgba(168, 102, 43, 0.22)",
  },
  error: {
    background: "var(--danger-soft)",
    color: "#b42318",
    border: "1px solid #fecdd3",
    borderRadius: "10px",
    padding: "10px 12px",
    margin: "0 0 10px 0",
    fontSize: "14px",
  },
};