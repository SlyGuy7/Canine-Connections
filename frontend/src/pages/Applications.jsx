// User-facing application tracker. Shows all of the logged-in user's adoption applications
// with a visual progress trail (Submitted → In Review → Decision) and status details.
import React, { useState, useEffect, useRef, useEffectEvent } from "react";
import { useNavigate } from "react-router-dom";
import { sendMessage } from "../services/messaging";
import { useToast } from "../context/toast";
import { Check, Clock, FileText, Hourglass, X } from "lucide-react"
import { formatEnum } from "../utils/format"
import "../logged-in.css"
import { useDialog } from "../hooks/useDialog"

// Maps each status string to the tone, icon, label, and message shown on the card.
const STATUS_CONFIG = {
  approved:    { tone: "is-success", icon: <Check size={16} />,     label: "Approved",  message: "Congratulations! Next steps have been emailed to you." },
  rejected:    { tone: "is-danger",  icon: <X size={16} />,         label: "Rejected",  message: "Unfortunately this application was not approved." },
  "in review": { tone: "is-info",    icon: <Hourglass size={16} />, label: "In Review", message: "The shelter is currently reviewing your application." },
  pending:     { tone: "is-warning", icon: <Clock size={16} />,     label: "Pending",   message: "Your application is awaiting shelter review." },
};

// The database writes "under_review"; "finalized" is a completed adoption.
STATUS_CONFIG.under_review = STATUS_CONFIG["in review"];
STATUS_CONFIG.finalized = { ...STATUS_CONFIG.approved, label: "Finalized", message: "This adoption is complete." };
STATUS_CONFIG.withdrawn = { tone: "", icon: <X size={16} />, label: "Withdrawn", message: "This application was withdrawn." };

// Returns the entry for a raw status string. A missing status is pending; an unknown one keeps its name.
function getStatus(raw) {
  const key = (raw || "pending").toLowerCase();
  return STATUS_CONFIG[key] || { tone: "", icon: <FileText size={16} />, label: formatEnum(key), message: "Ask the shelter what this status means." };
}

// The three stages shown in the visual progress trail on each application card.
const STEPS = ["Submitted", "In Review", "Decision"];

// Maps a status string to the active step index (0, 1, or 2) for the progress trail.
function progressStep(status) {
  const s = (status || "").toLowerCase();
  if (["approved", "rejected", "finalized", "withdrawn"].includes(s)) return 2;
  if (s === "in review" || s === "under_review") return 1;
  return 0;
}

export default function Applications() {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading]           = useState(true);
  // The application currently shown in the details modal (null = modal closed).
  const [viewApp, setViewApp]           = useState(null);
  const dialogRef = useDialog(Boolean(viewApp), () => setViewApp(null));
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
    <div className="app-page is-narrow">
      <header className="app-header">
        <div>
          <h1 className="app-title">My Applications</h1>
          <p className="app-lead">
            {loading ? "Loading your applications..." : `${applications.length} application${applications.length !== 1 ? "s" : ""} submitted`}
          </p>
        </div>
        <button className="btn btn-primary" onClick={() => navigate("/browse-dogs")}>New application</button>
      </header>

      {!loading && applications.length > 0 && (
        <div className="app-actions">
          {Object.entries(statusCounts).map(([status, count]) => {
            const cfg = getStatus(status);
            return <span key={status} className={`app-pill ${cfg.tone}`}>{cfg.icon}{count} {cfg.label}</span>;
          })}
        </div>
      )}

      {loading ? (
        <div className="app-stack">{[1, 2, 3].map(i => <div key={i} className="app-skeleton" />)}</div>
      ) : applications.length === 0 ? (
        <div className="app-card app-empty">
          <FileText size={48} strokeWidth={1.5} aria-hidden="true" />
          <h2>No applications yet</h2>
          <p>Find a dog you like, apply, and follow it here.</p>
          <button className="btn btn-primary" onClick={() => navigate("/browse-dogs")}>Find a Dog</button>
        </div>
      ) : (
        <div className="app-stack">
          {applications.map((app, index) => {
            const cfg = getStatus(app.status);
            const step = progressStep(app.status);
            const rejected = app.status?.toLowerCase() === "rejected";
            return (
              <article key={app.application_id} className="app-card app-pad">
                <div className="app-header">
                  <div>
                    <h2 className="app-h2">{app.dog_name || `Dog #${app.dog_id}`}</h2>
                    <p className="app-muted">Application #{index + 1}</p>
                  </div>
                  <span className={`app-pill ${cfg.tone}`}>{cfg.icon}{cfg.label}</span>
                </div>
                <ol className="app-trail">
                  {STEPS.map((label, i) => (
                    <li key={label} aria-current={i === step ? "step" : undefined}
                      className={i > step ? undefined : rejected && i === step ? "is-rejected" : "is-done"}>
                      {label}
                    </li>
                  ))}
                </ol>
                <p className="app-muted" style={{ marginBottom: "16px" }}>{cfg.message}</p>
                <div className="app-actions">
                  <button className="btn btn-primary" onClick={() => setViewApp(app)}>Details</button>
                  <button className="btn btn-secondary" onClick={() => navigate(`/dogs/${app.dog_id}`)}>View Dog</button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {viewApp && (
        <div className="app-backdrop" onClick={() => setViewApp(null)}>
          <div ref={dialogRef} className="app-card app-modal" role="dialog" aria-modal="true" aria-labelledby="app-details" onClick={e => e.stopPropagation()}>
            <h2 className="app-h2" id="app-details">Application Details</h2>
            <dl className="app-facts">
              <div><dt>Application ID</dt><dd>#{viewApp.application_id}</dd></div>
              <div><dt>Dog ID</dt><dd>#{viewApp.dog_id}</dd></div>
              <div><dt>Status</dt><dd><span className={`app-pill ${getStatus(viewApp.status).tone}`}>{getStatus(viewApp.status).label}</span></dd></div>
            </dl>
            <p className="app-muted" style={{ margin: "16px 0 20px" }}>{getStatus(viewApp.status).message}</p>
            <div className="app-actions is-fill">
              <button className="btn btn-secondary" onClick={() => { setViewApp(null); navigate(`/dogs/${viewApp.dog_id}`); }}>View Dog</button>
              <button className="btn btn-primary" onClick={() => setViewApp(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
