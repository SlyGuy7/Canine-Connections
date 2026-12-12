// User lifestyle profile — a multi-section preference form (home type, household, activity level,
// allergies, bio) that is saved to localStorage under "userProfile". The Dashboard and BrowseDogs
// pages read these prefs to compute dog match scores. A React Router blocker and beforeunload
// handler both warn the user if they try to leave with unsaved changes.
import React, { useState, useEffect, useRef } from "react"
import { useBlocker } from "react-router-dom"
import { useToast } from "../context/toast"
import UnsavedDialog from "../components/UnsavedDialog"
import "../logged-in.css"

// localStorage key for persisting the user's bio and preference selections.
const PROFILE_KEY = "userProfile"

// The bio and adoption preferences saved in localStorage.
function readStoredProfile() {
  const stored = JSON.parse(localStorage.getItem(PROFILE_KEY) || "{}")
  return { bio: stored.bio || "", prefs: stored.prefs || {} }
}

const sections = [
  {
    title: "Your Home",
    fields: {
      homeType: {
        label: "Home type",
        options: ["Apartment", "House without yard", "House with yard", "Farm / Rural"],
      },
      ownership: {
        label: "Own or rent?",
        options: ["Own", "Rent", "Other"],
      },
    },
  },
  {
    title: "Your Household",
    fields: {
      household: {
        label: "Who lives with you?",
        options: ["Living alone", "With a partner", "With family (no young kids)", "With young children"],
      },
      otherPets: {
        label: "Other pets",
        options: ["None", "Cats", "Other dogs", "Both cats and dogs", "Other pets"],
      },
    },
  },
  {
    title: "Lifestyle",
    fields: {
      activityLevel: {
        label: "Activity level",
        options: ["Low — mostly indoors", "Moderate — daily walks", "High — runs, hikes, very active"],
      },
      hoursHome: {
        label: "Hours home per day",
        options: ["Less than 4 hours", "4–8 hours", "8–12 hours", "Mostly home all day"],
      },
      experience: {
        label: "Dog experience",
        options: ["First-time owner", "Some experience", "Experienced owner"],
      },
    },
  },
  {
    title: "Health",
    fields: {
      allergies: {
        label: "Pet allergies",
        options: ["No allergies", "Mild — prefer low-shedding", "Yes — hypoallergenic only"],
      },
    },
  },
]

const allFieldKeys = sections.flatMap(s => Object.keys(s.fields))

export default function Profile() {
  const { addToast } = useToast()

  const displayEmail = localStorage.getItem("userEmail") || ""
  function deriveFromEmail(email) {
    const parts = (email || '').split('@')[0].split('.')
    return {
      first: parts[0] ? parts[0].charAt(0).toUpperCase() + parts[0].slice(1) : '',
      last:  parts.slice(1).map(p => p.charAt(0).toUpperCase() + p.slice(1)).join(' '),
    }
  }
  const derived      = deriveFromEmail(displayEmail)
  const firstName    = localStorage.getItem("userFirstName") ?? derived.first
  const lastName     = localStorage.getItem("userLastName")  ?? derived.last
  const displayName  = `${firstName} ${lastName}`.trim() || displayEmail || "User"

  const phone   = localStorage.getItem("userPhone")   || ""
  const address = localStorage.getItem("userAddress") || ""

  const [initial] = useState(readStoredProfile)
  const [bio, setBio]     = useState(initial.bio)
  const [prefs, setPrefs] = useState(initial.prefs)
  // Mirror of the last-saved state used to detect unsaved changes without an extra fetch.
  const savedState = useRef(initial)
  const isDirty = () =>
    bio !== savedState.current.bio ||
    JSON.stringify(prefs) !== JSON.stringify(savedState.current.prefs)

  // Intercepts React Router navigations when there are unsaved changes; shows a confirm modal.
  const blocker = useBlocker(isDirty)


  useEffect(() => {
    const handler = e => {
      if (isDirty()) { e.preventDefault(); e.returnValue = "" }
    }
    window.addEventListener("beforeunload", handler)
    return () => window.removeEventListener("beforeunload", handler)
  })

  const handleSelect = (fieldKey, value) => {
    setPrefs(prev => ({ ...prev, [fieldKey]: value }))
  }

  const handleSave = () => {
    localStorage.setItem(PROFILE_KEY, JSON.stringify({ bio, prefs }))
    savedState.current = { bio, prefs }
    addToast("Profile saved!", "success")
  }

  // Completion percentage: each preference field counts as 1 slot, the bio counts as 1 extra.
  const completedFields = allFieldKeys.filter(k => prefs[k]).length
  const bioFilled       = bio.trim().length > 0
  const progress        = Math.round(((completedFields + (bioFilled ? 1 : 0)) / (allFieldKeys.length + 1)) * 100)
  const isReady         = progress === 100

  return (
    <div className="app-page">
      <header>
        <h1 className="app-title">My Profile</h1>
        <p className="app-lead">Help shelters get to know you before you apply.</p>
      </header>

      <div className="app-columns">
        <div className="app-stack">
          <section className="app-card app-pad">
            <h2 className="app-h2">{displayName}</h2>
            <p className="app-muted">{displayEmail}</p>
            <progress className="app-meter" max="100" value={progress} aria-label="Profile completion" />
            <p className="app-muted">{isReady ? "Your profile is complete." : `${progress}% complete`}</p>
            <dl className="app-facts">
              <div><dt>Phone</dt><dd>{phone || "Not provided"}</dd></div>
              <div><dt>Address</dt><dd>{address || "Not provided"}</dd></div>
            </dl>
          </section>
          <section className="app-card app-pad">
            <label className="app-field">About me
              <textarea value={bio} onChange={e => setBio(e.target.value)} rows={6}
                placeholder="Your lifestyle, why you want to adopt, the kind of companion you're looking for..." />
            </label>
          </section>
          <button className="btn btn-primary" onClick={handleSave}>Save Profile</button>
        </div>

        <div className="app-stack">
          {sections.map(section => (
            <SectionCard key={section.title} section={section} prefs={prefs} onSelect={handleSelect} />
          ))}
        </div>
      </div>

      {blocker.state === "blocked" && (
        <UnsavedDialog message="You have unsaved changes on your profile. Leave without saving?" onStay={() => blocker.reset()} onLeave={() => blocker.proceed()} />
      )}
    </div>
  )
}

function SectionCard({ section, prefs, onSelect }) {
  const fieldEntries = Object.entries(section.fields)
  const filledCount  = fieldEntries.filter(([k]) => prefs[k]).length

  return (
    <section className="app-card app-pad">
      <div className="app-header">
        <h2 className="app-h2">{section.title}</h2>
        <span className={`app-pill${filledCount === fieldEntries.length ? " is-success" : ""}`}>{filledCount} of {fieldEntries.length} answered</span>
      </div>
      {fieldEntries.map(([key, field]) => (
        <div key={key} role="group" aria-label={field.label}>
          <p className="app-question">{field.label}</p>
          <div className="app-chips">
            {field.options.map(option => (
              <button key={option} aria-pressed={prefs[key] === option} onClick={() => onSelect(key, option)}>{option}</button>
            ))}
          </div>
        </div>
      ))}
    </section>
  )
}
