// User-facing application tracker. Shows all of the logged-in user's adoption applications
// with a visual progress trail (Submitted → In Review → Decision) and status details.
import React, { useState, useEffect, useRef, useEffectEvent } from "react";
import { useNavigate } from "react-router-dom";
import { sendMessage } from "../services/messaging";
import { useToast } from "../context/toast";
import { Clock, FileText, Hourglass, PawPrint } from "lucide-react"

// Maps each status string to the colors, icon, label, and descriptive message shown on the card.
const STATUS_CONFIG = {
  approved:    { bg: "#dcfce7", color: "#166534", icon: "✓",  label: "Approved",  message: "Congratulations! Next steps have been emailed to you." },
  rejected:    { bg: "#fee2e2", color: "#991b1b", icon: "✕",  label: "Rejected",  message: "Unfortunately this application was not approved." },
  "in review": { bg: "#dbeafe", color: "#1e40af", icon: <Hourglass size={20} />, label: "In Review", message: "The shelter is currently reviewing your application." },
  pending:     { bg: "#fef9c3", color: "#854d0e", icon: <Clock size={20} />, label: "Pending",   message: "Your application is awaiting shelter review." },
};

// Returns the STATUS_CONFIG entry for a raw status string, defaulting to pending.
function getStatus(raw) {
  return STATUS_CONFIG[(raw || "pending").toLowerCase()] || STATUS_CONFIG.pending;
}

// The three stages shown in the visual progress trail on each application card.
const STEPS = ["Submitted", "In Review", "Decision"];

// Maps a status string to the active step index (0, 1, or 2) for the progress trail.
function progressStep(status) {
  const s = (status || "").toLowerCase();
  if (s === "approved" || s === "rejected") return 2;
  if (s === "in review") return 1;
  return 0;
}

// Placeholder card with animated shimmer bars shown while applications are loading.
function AppSkeleton() {
  return (
    <div style={{ background: "var(--card-bg)", borderRadius: "20px", border: "1px solid var(--border)", padding: "28px", display: "flex", flexDirection: "column", gap: "14px" }}>
      {[["40%", "18px"], ["60%", "13px"], ["100%", "6px"], ["30%", "13px"]].map(([w, h], i) => (
        <div key={i} style={{ height: h, width: w, borderRadius: "8px", background: "linear-gradient(90deg, #f3e8de 25%, #faf0e8 50%, #f3e8de 75%)", backgroundSize: "200% 100%", animation: "shimmer 1.4s infinite" }} />
      ))}
    </div>
  );
}

export default function Applications() {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading]           = useState(true);
  // The application currently shown in the details modal (null = modal closed).
  const [viewApp, setViewApp]           = useState(null);
  const navigate    = useNavigate();
  const { addToast } = useToast();
  // Prevents double-fetching when React StrictMode mounts the component twice in dev.
  const hasFetched = useRef(false);

  async function loadApplications() {
    const userId = localStorage.getItem("userId");
    if (!userId) { setLoading(false); return; }
    try {
      const result = await sendMessage("request.application.list", { user_id: userId });
      if (result?.success && Array.isArray(result.applications)) {
        // Filter to only this user's applications in case the backend returns all.
        const mine = result.applications.filter(a => String(a.user_id) === String(userId));
        setApplications(mine);
        // Cache in localStorage so BadgeGallery can read application counts without another fetch.
        localStorage.setItem("myApplications", JSON.stringify(mine));
      }
    } catch {
      addToast("Could not load applications.", "error");
    } finally {
      setLoading(false);
    }
  }

  // Effect event: always calls the latest version without re-running the effect.
  const onMountLoad = useEffectEvent(() => loadApplications());
  useEffect(() => {
    if (hasFetched.current) return;
    hasFetched.current = true;
    onMountLoad();
  }, []);

  // Build a per-status count map for the summary strip at the top of the page.
  const statusCounts = applications.reduce((acc, a) => {
    const key = (a.status || "pending").toLowerCase();
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

  return (
    <div style={{ maxWidth: "860px", margin: "0 auto", padding: "0 0 60px 0" }}>

      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "28px", flexWrap: "wrap", gap: "16px" }}>
        <div>
          <h1 style={{ margin: "0 0 6px 0", fontSize: "28px", fontWeight: "800", color: "var(--text-primary)" }}>My Applications</h1>
          <p style={{ margin: 0, color: "var(--text-muted)", fontSize: "15px" }}>
            {loading ? "Loading your applications…" : `${applications.length} application${applications.length !== 1 ? "s" : ""} submitted`}
          </p>
        </div>
        <button
          onClick={() => navigate("/browse-dogs")}
          style={{ padding: "12px 22px", borderRadius: "12px", border: "none", background: "#a8662b", color: "white", fontWeight: "700", fontSize: "14px", cursor: "pointer", boxShadow: "0 4px 12px rgba(168, 102, 43,0.25)", whiteSpace: "nowrap" }}
        >
          + New Application
        </button>
      </div>

      {/* Status summary pills */}
      {!loading && applications.length > 0 && (
        <div style={{ display: "flex", gap: "10px", marginBottom: "24px", flexWrap: "wrap" }}>
          {Object.entries(statusCounts).map(([status, count]) => {
            const cfg = getStatus(status);
            return (
              <div key={status} style={{ padding: "8px 16px", borderRadius: "20px", background: cfg.bg, color: cfg.color, fontSize: "13px", fontWeight: "700", display: "flex", alignItems: "center", gap: "6px" }}>
                <span>{cfg.icon}</span>
                <span>{count} {cfg.label}</span>
              </div>
            );
          })}
        </div>
      )}

      {/* Content */}
      {loading ? (
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          {Array.from({ length: 3 }).map((_, i) => <AppSkeleton key={i} />)}
        </div>
      ) : applications.length === 0 ? (
        <div style={{ textAlign: "center", padding: "100px 40px", background: "var(--card-bg)", borderRadius: "24px", border: "1px solid var(--border)" }}>
          <div style={{ fontSize: "72px", marginBottom: "20px" }}><FileText size={58} strokeWidth={1.5} /></div>
          <h2 style={{ margin: "0 0 10px 0", fontSize: "24px", fontWeight: "800", color: "var(--text-primary)" }}>No applications yet</h2>
          <p style={{ margin: "0 0 32px 0", color: "var(--text-muted)", fontSize: "16px", maxWidth: "360px", display: "inline-block" }}>
            Find a dog you love, hit Apply, and track everything right here.
          </p>
          <br />
          <button
            onClick={() => navigate("/browse-dogs")}
            style={{ padding: "14px 36px", borderRadius: "12px", border: "none", background: "#a8662b", color: "white", fontWeight: "700", fontSize: "16px", cursor: "pointer", boxShadow: "0 4px 16px rgba(168, 102, 43,0.3)" }}
          >
            Find a Dog
          </button>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          {applications.map(app => {
            const cfg = getStatus(app.status);
            const step = progressStep(app.status);
            return (
              <div
                key={app.application_id}
                style={{ background: "var(--card-bg)", borderRadius: "20px", border: "1px solid var(--border)", padding: "28px", transition: "box-shadow 0.2s ease" }}
                onMouseEnter={e => e.currentTarget.style.boxShadow = "0 4px 20px rgba(0,0,0,0.07)"}
                onMouseLeave={e => e.currentTarget.style.boxShadow = "none"}
              >
                {/* Card header */}
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "16px", gap: "12px", flexWrap: "wrap" }}>
                  <div>
                    <h2 style={{ margin: "0 0 4px 0", fontSize: "18px", fontWeight: "700", color: "var(--text-primary)" }}>
                      Application #{applications.indexOf(app) + 1}
                    </h2>
                    <p style={{ margin: 0, fontSize: "13px", color: "var(--text-subtle)" }}>
                      {app.dog_name || `Dog #${app.dog_id}`}
                    </p>
                  </div>
                  <span style={{ padding: "6px 14px", borderRadius: "20px", background: cfg.bg, color: cfg.color, fontSize: "12px", fontWeight: "700", display: "flex", alignItems: "center", gap: "5px", whiteSpace: "nowrap" }}>
                    <span>{cfg.icon}</span>{cfg.label}
                  </span>
                </div>

                {/* Paw print progress trail */}
                <div style={{ marginBottom: "18px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "0" }}>
                    {STEPS.map((s, i) => {
                      const done = i <= step;
                      const isLast = i === STEPS.length - 1;
                      const rejected = app.status?.toLowerCase() === "rejected" && i === step;
                      return (
                        <React.Fragment key={s}>
                          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "6px" }}>
                            <div style={{ width: "36px", height: "36px", borderRadius: "50%", background: rejected ? "var(--danger-soft)" : done ? "var(--brand-soft)" : "#f5ede4", border: `2px solid ${rejected ? "#ef4444" : done ? "#a8662b" : "#e5d5c5"}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "16px", transition: "all 0.3s" }}>
                              {rejected ? "✕" : done ? <PawPrint size={20} /> : "○"}
                            </div>
                            <span style={{ fontSize: "10px", fontWeight: done ? "700" : "500", color: done ? "#a8662b" : "#c4a98e", whiteSpace: "nowrap" }}>{s}</span>
                          </div>
                          {!isLast && (
                            <div style={{ flex: 1, height: "2px", background: i < step ? "#a8662b" : "#f3e8de", margin: "0 4px", marginBottom: "20px", transition: "background 0.3s" }} />
                          )}
                        </React.Fragment>
                      );
                    })}
                  </div>
                </div>

                {/* Status message */}
                <p style={{ margin: "0 0 20px 0", fontSize: "14px", color: "var(--text-muted)", padding: "12px 16px", background: cfg.bg + "80", borderRadius: "10px" }}>
                  {cfg.message}
                </p>

                {/* Actions */}
                <div style={{ display: "flex", gap: "10px" }}>
                  <button
                    onClick={() => navigate(`/dogs/${app.dog_id}`)}
                    style={{ padding: "10px 20px", borderRadius: "10px", border: "1px solid var(--border)", background: "var(--card-bg)", color: "var(--text-primary)", fontWeight: "600", fontSize: "14px", cursor: "pointer", transition: "background 0.15s" }}
                    onMouseEnter={e => e.currentTarget.style.background = "#fdf6ef"}
                    onMouseLeave={e => e.currentTarget.style.background = "white"}
                  >
                    View Dog
                  </button>
                  <button
                    onClick={() => setViewApp(app)}
                    style={{ padding: "10px 20px", borderRadius: "10px", border: "none", background: "#a8662b", color: "white", fontWeight: "700", fontSize: "14px", cursor: "pointer", transition: "background 0.15s" }}
                    onMouseEnter={e => e.currentTarget.style.background = "#8a5526"}
                    onMouseLeave={e => e.currentTarget.style.background = "#a8662b"}
                  >
                    Details
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Details modal */}
      {viewApp && (
        <div
          onClick={() => setViewApp(null)}
          style={{ position: "fixed", inset: 0, background: "rgba(47,36,29,0.65)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: "20px", backdropFilter: "blur(4px)" }}
        >
          <div onClick={e => e.stopPropagation()} style={{ background: "var(--card-bg)", borderRadius: "24px", padding: "40px", maxWidth: "480px", width: "100%", boxShadow: "0 24px 60px rgba(0,0,0,0.25)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "24px" }}>
              <h2 style={{ margin: 0, fontSize: "20px", fontWeight: "800", color: "var(--text-primary)" }}>Application Details</h2>
              <button onClick={() => setViewApp(null)} style={{ width: "32px", height: "32px", borderRadius: "50%", border: "none", background: "#f3e8de", color: "var(--text-muted)", fontSize: "16px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>✕</button>
            </div>
            {(() => {
              const cfg = getStatus(viewApp.status);
              return (
                <div style={{ background: "var(--bg-primary)", border: "1px solid var(--border)", borderRadius: "16px", padding: "20px 24px", display: "flex", flexDirection: "column", gap: "12px" }}>
                  {[
                    ["Application ID", `#${viewApp.application_id}`],
                    ["Dog ID", `#${viewApp.dog_id}`],
                  ].map(([label, val]) => (
                    <div key={label} style={{ display: "flex", justifyContent: "space-between", fontSize: "14px" }}>
                      <span style={{ color: "var(--text-muted)" }}>{label}</span>
                      <span style={{ fontWeight: "600", color: "var(--text-primary)" }}>{val}</span>
                    </div>
                  ))}
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "14px", paddingTop: "4px", borderTop: "1px solid var(--border)", marginTop: "4px" }}>
                    <span style={{ color: "var(--text-muted)" }}>Status</span>
                    <span style={{ padding: "4px 12px", borderRadius: "20px", background: cfg.bg, color: cfg.color, fontWeight: "700", fontSize: "12px" }}>{cfg.label}</span>
                  </div>
                </div>
              );
            })()}
            <p style={{ margin: "16px 0 24px", fontSize: "14px", color: "var(--text-muted)", lineHeight: "1.6" }}>{getStatus(viewApp.status).message}</p>
            <div style={{ display: "flex", gap: "10px" }}>
              <button
                onClick={() => { setViewApp(null); navigate(`/dogs/${viewApp.dog_id}`); }}
                style={{ flex: 1, padding: "12px", borderRadius: "10px", border: "1px solid var(--border)", background: "var(--card-bg)", color: "var(--text-primary)", fontWeight: "600", fontSize: "14px", cursor: "pointer" }}
              >
                View Dog
              </button>
              <button
                onClick={() => setViewApp(null)}
                style={{ flex: 1, padding: "12px", borderRadius: "10px", border: "none", background: "#a8662b", color: "white", fontWeight: "700", fontSize: "14px", cursor: "pointer" }}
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
