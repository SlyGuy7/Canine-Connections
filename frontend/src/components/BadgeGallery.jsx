// Achievement badge gallery shown on the user's Dashboard and Profile pages.
// Reads localStorage to determine which of the 12 badges have been earned.
import React, { useState } from "react";
import { Award, Flame, Heart, IdCard, Library, Map as MapIcon, MessageCircle, NotebookPen, PenLine, Puzzle, Send, Star } from "lucide-react";
import "../logged-in.css";
import { useDialog } from "../hooks/useDialog";

// Works out which badges are earned from localStorage.
function computeEarnedBadges() {
  // No backend call needed — all signals are stored locally after user actions.
  const earned = [];

  const userEmail = localStorage.getItem("userEmail");
  const quizDone = localStorage.getItem("quizCompleted") === "true";
  const saved = JSON.parse(localStorage.getItem("savedDogs") || "[]");
  const apps = JSON.parse(localStorage.getItem("myApplications") || "[]");
  const entries = JSON.parse(localStorage.getItem("journal_entries") || "[]");
  const messages = JSON.parse(localStorage.getItem("messages") || "[]");
  const viewedShelters = JSON.parse(localStorage.getItem("viewedShelters") || "[]");

  // Each push corresponds to one of the 12 badge definitions in badgeSystem below.
  if (userEmail) earned.push("member");
  if (quizDone) earned.push("matching");
  if (saved.length >= 1) earned.push("seeker");
  if (saved.length >= 10) earned.push("collector");
  if (apps.length > 0) earned.push("applicant");
  if (apps.some(a => ["approved", "finalized"].includes(String(a.status).toLowerCase()))) earned.push("approved");
  if (entries.length >= 1) earned.push("writer");
  if (entries.length >= 10) earned.push("biographer");
  if (messages.length > 0) earned.push("talker");
  if (viewedShelters.length >= 5) earned.push("explorer");
  if (apps.length >= 3) earned.push("determined");
  if (entries.some(e => (e.notes || e.content || "").length > 200)) earned.push("detailed");

  return earned;
}

export default function BadgeGallery() {
  // Array of badge IDs the current user has unlocked (e.g. ["member", "seeker"]).
  const [unlockedBadges] = useState(computeEarnedBadges);
  // The badge the user clicked — drives the detail dialog.
  const [selectedBadge, setSelectedBadge] = useState(null);
  const dialogRef = useDialog(Boolean(selectedBadge), () => setSelectedBadge(null));

  const badgeSystem = [
    { id: "member", title: "Pack Member", goal: "Complete initial sign-up.", icon: IdCard },
    { id: "matching", title: "Soul Seeker", goal: "Complete the compatibility quiz.", icon: Puzzle },
    { id: "seeker", title: "Window Shopper", goal: "Save your first profile.", icon: Heart },
    { id: "explorer", title: "Shelter Scout", goal: "Connect with 5 local shelters.", icon: MapIcon },
    { id: "talker", title: "Small Talk", goal: "Send your first direct message.", icon: MessageCircle },
    { id: "applicant", title: "Hopeful Heart", goal: "Submit your first application.", icon: Send },
    { id: "collector", title: "Top Fan", goal: "Save 10 potential pets.", icon: Star },
    { id: "determined", title: "Persistent Candidate", goal: "Submit 3 total applications.", icon: Flame },
    { id: "approved", title: "Certified Parent", goal: "Get an application approved.", icon: Award },
    { id: "writer", title: "First Chapter", goal: "Start your adoption journal.", icon: PenLine },
    { id: "detailed", title: "Deep Thinker", goal: "Log a detailed journal memory. (200+ Characters)", icon: NotebookPen },
    { id: "biographer", title: "Autobiographer", goal: "Log 10 journal entries.", icon: Library },
  ];

  return (
    <section className="app-card app-pad">
      <div className="app-header">
        <h2 className="app-h2">Pack milestones</h2>
        <p className="app-muted">{unlockedBadges.length} of {badgeSystem.length} earned</p>
      </div>

      <div className="app-badges">
        {badgeSystem.map(badge => {
          const Icon = badge.icon;
          const earned = unlockedBadges.includes(badge.id);
          return (
            <button key={badge.id} className={`app-badge${earned ? " is-earned" : ""}`} onClick={() => setSelectedBadge(badge)}>
              <Icon size={22} aria-hidden="true" />
              <span><strong>{badge.title}</strong><small>{earned ? "Earned" : "Not yet"}</small></span>
            </button>
          );
        })}
      </div>

      {selectedBadge && (
        <div className="app-backdrop" onClick={() => setSelectedBadge(null)}>
          <div ref={dialogRef} className="app-card app-modal" role="dialog" aria-modal="true" aria-labelledby="badge-title" onClick={e => e.stopPropagation()}>
            <h2 className="app-h2" id="badge-title">{selectedBadge.title}</h2>
            <p style={{ margin: "8px 0" }}>{selectedBadge.goal}</p>
            <p className="app-muted" style={{ marginBottom: "20px" }}>{unlockedBadges.includes(selectedBadge.id) ? "You've earned this one." : "Not earned yet."}</p>
            <button className="btn btn-primary" onClick={() => setSelectedBadge(null)}>Close</button>
          </div>
        </div>
      )}
    </section>
  );
}
