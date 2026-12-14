// Login, sign-up and forgot-password forms in one dialog, switched by `mode`.
import Login from "../pages/auth/Login"
import Register from "../pages/auth/Register"
import ForgotPassword from "../pages/auth/ForgotPassword"
import { PawPrint, X } from "lucide-react"

export default function AuthModal({ mode, close, switchMode }) {

const getHeaderContent = () => {
if (mode === "login") return { title: "Welcome Back", sub: "Log in to continue your adoption journey." }
if (mode === "register") return { title: "Join Canine Connections", sub: "Create an account to meet your future best friend." }
return { title: "Reset Password", sub: "Enter your email to receive instructions." }
}

const content = getHeaderContent()

return (
<div style={styles.overlay} className="auth-modal-overlay">
  {/* stopPropagation prevents a click inside the modal from bubbling up and closing it. */}
  <div style={styles.modal} className="auth-modal" onClick={(e) => e.stopPropagation()}>
    <button style={styles.close} onClick={close} aria-label="Close"><X size={20} /></button>

    <div style={styles.header}>
      <div className="brand-mark__icon" style={{ width: "48px", height: "48px", borderRadius: "14px", margin: "0 auto 14px" }}><PawPrint size={24} strokeWidth={2.5} /></div>
      <h2 style={styles.title}>{content.title}</h2>
      <p style={styles.subtitle}>{content.sub}</p>
    </div>

    {mode === "login" && (
      <>
        <Login switchToForgot={() => switchMode("forgot-password")} />
        <p style={styles.switchText}>
          Need an account?{" "}
          <button style={styles.switchBtn} onClick={() => switchMode("register")}>
            Register
          </button>
        </p>
      </>
    )}

    {mode === "register" && (
      <>
        <Register />
        <p style={styles.switchText}>
          Already have an account?{" "}
          <button style={styles.switchBtn} onClick={() => switchMode("login")}>
            Login
          </button>
        </p>
      </>
    )}

    {mode === "forgot-password" && (
      <>
        <ForgotPassword />
        <p style={styles.switchText}>
          Remember your password?{" "}
          <button style={styles.switchBtn} onClick={() => switchMode("login")}>
            Back to Login
          </button>
        </p>
      </>
    )}
  </div>
</div>
)
}

const styles = {
overlay: {
position: "fixed",
inset: 0,
background: "rgba(43, 30, 22, 0.45)",
display: "flex",
justifyContent: "center",
alignItems: "center",
zIndex: 1000,
padding: "20px",
},
modal: {
width: "440px",
maxWidth: "100%",
maxHeight: "90vh",
overflowY: "auto",
background: "var(--bg-primary)",
color: "var(--text-primary)",
borderRadius: "22px",
padding: "30px 26px 24px",
position: "relative",
boxShadow: "0 24px 70px rgba(60, 35, 20, 0.25)",
border: "1px solid #f1dfcf",
},
close: {
position: "absolute",
top: "14px",
right: "14px",
width: "36px",
height: "36px",
display: "grid",
placeItems: "center",
borderRadius: "10px",
border: "none",
background: "var(--bg-secondary)",
color: "var(--text-muted)",
cursor: "pointer",
},
header: {
textAlign: "center",
marginBottom: "18px",
},
paw: {
fontSize: "32px",
marginBottom: "8px",
},
title: {
margin: "0 0 8px 0",
fontSize: "28px",
},
subtitle: {
margin: 0,
color: "var(--text-muted)",
fontSize: "15px",
},
switchText: {
marginTop: "16px",
textAlign: "center",
color: "var(--text-muted)",
},
switchBtn: {
border: "none",
background: "transparent",
color: "#a8662b",
cursor: "pointer",
padding: 0,
fontWeight: "600",
},
}