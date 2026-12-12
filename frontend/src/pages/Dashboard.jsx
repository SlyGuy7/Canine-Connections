// Main authenticated home screen. Greets the user by name and shows stats, quick actions,
// a featured dog, quiz matches, the badge gallery, and a post-adoption journal panel.
import React, { useEffect, useMemo, useRef, useState, useEffectEvent } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { sendMessage } from "../services/messaging"
import { useDataCache } from "../context/dataCache"
import { Circle, CircleCheck, Dog } from "lucide-react"
import { ageText, formatEnum } from "../utils/format"
import BadgeGallery from "../components/BadgeGallery"
import "../logged-in.css"

// Calculates a rough compatibility score (60–99) between a dog and the user's quiz preferences.
// Used to rank the "Your Top Matches" section without making an additional backend request.
function calcMatchScore(dog, prefs) {
  let score = 60
  const size = (dog.size || "").toLowerCase()
  if (prefs.homeType === "Apartment" && (size === "small" || size === "medium")) score += 10
  if (prefs.activityLevel === "High — runs, hikes, very active" && dog.energy_level === "high") score += 10
  if (prefs.activityLevel === "Low — mostly indoors"            && dog.energy_level === "low")  score += 10
  if (prefs.otherPets && prefs.otherPets !== "None" && dog.good_with_dogs == "1") score += 8
  if (prefs.household?.includes("children") && dog.good_with_kids == "1") score += 8
  if (prefs.allergies === "Yes — hypoallergenic only" && (dog.breed || "").toLowerCase().includes("poodle")) score += 4
  const age = Number(dog.age_years) || 0
  if (prefs.experience === "First-time owner" && age >= 2 && age <= 5) score += 4
  return Math.min(score, 99)
}

export default function Dashboard() {
  const navigate = useNavigate()
  const location = useLocation()
  const { getDogs } = useDataCache()

  const [user, setUser]           = useState("Friend")         // Display name shown in the greeting.
  const [featuredDog, setFeaturedDog] = useState(null)         // A randomly selected available dog to highlight.
  const [loadingDog, setLoadingDog]   = useState(true)
  const [adoptedDogs, setAdoptedDogs] = useState([])           // Dogs with finalized adoption applications.
  const [selectedDogId, setSelectedDogId] = useState(null)     // Which adopted dog's journal is being viewed.
  const [logs, setLogs]           = useState([])               // Journal entries for the selected adopted dog.
  const [loadingLogs, setLoadingLogs] = useState(false)
  const latestLogDog = useRef(null)
  async function loadLogs(dogId) {
    const userId = localStorage.getItem("userId")
    if (!userId || !dogId) return
    latestLogDog.current = dogId
    // A slower reply for a previously selected dog must not replace this one's entries.
    const isCurrent = () => latestLogDog.current === dogId
    setLoadingLogs(true)
    try {
      const result = await sendMessage("request.adoption.log.list", { user_id: parseInt(userId), dog_id: dogId })
      if (isCurrent()) setLogs(result?.success && result.logs ? result.logs : [])
    } catch { if (isCurrent()) setLogs([]) }
    finally  { if (isCurrent()) setLoadingLogs(false) }
  }

  const [stats, setStats]         = useState({ saved: 0, applications: 0, journalCount: 0 })
  // Resolves the user's first name from localStorage in order of preference.
  // Falls back through full name, email prefix, and finally "Friend".
  function loadUser() {
    const firstName = localStorage.getItem("userFirstName")
    const fullName  = localStorage.getItem("userFullName")
    const email     = localStorage.getItem("userEmail")
    if (firstName) { setUser(firstName); return }
    if (fullName)  { setUser(fullName.split(' ')[0]); return }
    if (email) {
      const part = email.split('@')[0].split('.')[0]
      if (part) { setUser(part.charAt(0).toUpperCase() + part.slice(1)); return }
    }
    setUser("Friend")
  }

  async function loadStats() {
    const saved          = JSON.parse(localStorage.getItem("savedDogs")        || "[]")
    const journalEntries = JSON.parse(localStorage.getItem("journal_entries")  || "[]")
    let applicationCount = JSON.parse(localStorage.getItem("myApplications")   || "[]").length
    try {
      const userId = localStorage.getItem("userId")
      if (userId) {
        const result = await sendMessage("request.application.list", { user_id: parseInt(userId) })
        if (result?.success) applicationCount = (result.applications || []).length
      }
    } catch { /* fall back to the locally cached count */ }
    setStats({ saved: saved.length, applications: applicationCount, journalCount: journalEntries.length })
  }

  async function loadFeaturedDog() {
    setLoadingDog(true)
    try {
      const dogs = await getDogs()
      if (dogs.length > 0) setFeaturedDog(dogs[Math.floor(Math.random() * Math.min(dogs.length, 20))])
    } catch { setFeaturedDog(null) }
    finally  { setLoadingDog(false) }
  }

  async function loadAdoptions() {
    const userId = localStorage.getItem("userId")
    if (!userId) return
    try {
      const result = await sendMessage("request.adoptions.list", { user_id: parseInt(userId) })
      if (result?.success && result.adoptions?.length > 0) {
        setAdoptedDogs(result.adoptions)
        setSelectedDogId(result.adoptions[0].dog_id)
        loadLogs(result.adoptions[0].dog_id)
      }
    } catch { setAdoptedDogs([]) }
  }

  // Scores all cached dogs against the user's profile prefs and picks the top 3.
  // Skipped entirely if the user has not set any preferences.
  async function loadMatchedDogs() {
    try {
      const profile = JSON.parse(localStorage.getItem("userProfile") || "{}")
      const prefs = profile.prefs || {}
      if (!Object.keys(prefs).length) return
      const dogs = await getDogs()
      const scored = dogs
        .map(d => ({ ...d, _score: calcMatchScore(d, prefs) }))
        .sort((a, b) => b._score - a._score)
        .slice(0, 3)
      setMatchedDogs(scored)
    } catch { /* recommendations are optional; the section just stays hidden */ }
  }

  const [matchedDogs, setMatchedDogs] = useState([])           // Top 3 quiz-scored dogs.

  async function loadAll() {
    loadUser()
    loadStats()
    await Promise.all([loadFeaturedDog(), loadAdoptions(), loadMatchedDogs()])
  }

  // Reload everything on each navigation so stats stay fresh when returning from other pages.
  // Effect event: always calls the latest version without re-running the effect.
  const onNavigate = useEffectEvent(() => loadAll());
  useEffect(() => { onNavigate() }, [location])

  const handleDogSelect = (dogId) => { setSelectedDogId(dogId); loadLogs(dogId) }

  // Listed in the order an adopter would do them.
  const nextSteps = useMemo(() => [
    { label: "Complete your profile",         note: "Shelters read this first",      done: (() => { try { const p = JSON.parse(localStorage.getItem("userProfile") || "{}"); const keys = ["homeType","ownership","household","otherPets","activityLevel","hoursHome","experience","allergies"]; return keys.every(k => p.prefs?.[k]) && (p.bio?.trim()?.length ?? 0) > 0; } catch { return false; } })(), path: "/profile" },
    { label: "Take the compatibility quiz",   note: "Find breeds that suit you",     done: !!localStorage.getItem("quizMatchedDogIds"), path: "/quiz" },
    { label: "Save a dog you like",           note: "Keep your favorites together",  done: stats.saved > 0,        path: "/browse-dogs" },
    { label: "Send your first application",   note: "Pick a dog and apply",          done: stats.applications > 0, path: "/browse-dogs" },
  ], [stats])

  const formatDate = (dateStr) => {
    if (!dateStr) return ""
    try { return new Date(dateStr.replace(" ", "T")).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/New_York" }) }
    catch { return dateStr }
  }

  const featuredPhoto = featuredDog?.photos
    ? (Array.isArray(featuredDog.photos) ? featuredDog.photos[0] : featuredDog.photos.split(",")[0])
    : null

  const doneCount = nextSteps.filter(s => s.done).length
  const nextStep = nextSteps.find(s => !s.done)
  const left = nextSteps.length - doneCount

  const activity = [
    { count: stats.saved,        one: "saved dog",     many: "saved dogs",      path: "/my-dogs" },
    { count: stats.applications, one: "application",   many: "applications",    path: "/applications" },
    { count: adoptedDogs.length, one: "adopted dog",   many: "adopted dogs",    path: "/my-dogs" },
    { count: stats.journalCount, one: "journal entry", many: "journal entries", path: "/journal" },
  ]

  return (
    <div className="app-page">

        <header>
          <h1 className="app-title">Good to see you, {user}</h1>
          <p className="app-lead">
            {left ? `${left} ${left === 1 ? "step" : "steps"} left to get ready to adopt.` : "You're ready to adopt. Find your dog."}
          </p>
        </header>

        <div className="app-split">
          <section className="app-card app-feature" aria-label="Featured dog">
            {loadingDog ? (
              <div className="app-feature-photo" role="status">Finding a dog for you...</div>
            ) : featuredDog ? (
              <>
                {featuredPhoto
                  ? <img className="app-feature-photo" src={featuredPhoto} alt={featuredDog.name} />
                  : <div className="app-feature-photo"><Dog size={58} strokeWidth={1.5} /></div>}
                <div className="app-feature-body">
                  <h2 className="app-h2">Meet {featuredDog.name}</h2>
                  <p>
                    {[featuredDog.breed, ageText(featuredDog.age_years) && `${ageText(featuredDog.age_years)} old`, String(formatEnum(featuredDog.size) || "").toLowerCase()].filter(Boolean).join(", ")}.{" "}
                    {featuredDog.description || `${featuredDog.name} is looking for a loving forever home.`}
                  </p>
                  <button className="btn btn-primary" onClick={() => navigate(`/dogs/${featuredDog.dog_id}`)}>
                    View {featuredDog.name}'s profile
                  </button>
                </div>
              </>
            ) : (
              <div className="app-feature-body">
                <p>Browse our available dogs to find your companion.</p>
                <button className="btn btn-primary" onClick={() => navigate("/browse-dogs")}>Browse dogs</button>
              </div>
            )}
          </section>

          <section className="app-card app-steps" aria-labelledby="next-steps">
            <h2 className="app-h2" id="next-steps">Your next steps</h2>
            <p>{doneCount} of {nextSteps.length} done</p>
            <ol>
              {nextSteps.map(step => (
                <li key={step.label}>
                  {step.done ? (
                    <div className="app-step is-done">
                      <CircleCheck size={22} aria-hidden="true" />
                      <span><strong>{step.label}</strong><small>Done</small></span>
                    </div>
                  ) : (
                    <Link className="app-step" to={step.path} aria-current={step === nextStep ? "step" : undefined}>
                      <Circle size={22} aria-hidden="true" />
                      <span><strong>{step.label}</strong><small>{step.note}</small></span>
                    </Link>
                  )}
                </li>
              ))}
            </ol>
          </section>
        </div>

        <ul className="app-card app-counts" aria-label="Your activity">
          {activity.map(a => (
            <li key={a.many}>
              <Link to={a.path}><b>{a.count}</b> {a.count === 1 ? a.one : a.many}</Link>
            </li>
          ))}
        </ul>

        {matchedDogs.length > 0 && (
          <section aria-labelledby="matches">
            <div className="app-section-head">
              <h2 className="app-h2" id="matches">Dogs that fit your home</h2>
              <Link className="app-more" to="/browse-dogs">See all dogs</Link>
            </div>
            <div className="app-dogs">
              {matchedDogs.map(dog => {
                const photo = dog.photos ? (Array.isArray(dog.photos) ? dog.photos[0] : dog.photos.split(",")[0].trim()) : null
                return (
                  <Link key={dog.dog_id} className="app-card app-dog" to={`/dogs/${dog.dog_id}`}>
                    {photo ? <img src={photo} alt="" /> : <span><Dog size={42} strokeWidth={1.5} /></span>}
                    <div>
                      <h3>{dog.name}</h3>
                      <p>{dog.breed}, {String(formatEnum(dog.size) || "").toLowerCase()}</p>
                      <p className="app-match">{dog._score}% match</p>
                    </div>
                  </Link>
                )
              })}
            </div>
          </section>
        )}

        {/* ── Pack Milestones ── */}
        <BadgeGallery />

        {/* ── Post-Adoption Journal ── */}
        <section className="app-card app-pad">
          <div className="app-header">
            <div>
              <h2 className="app-h2">Post-adoption journal</h2>
              <p className="app-muted">{adoptedDogs.length > 0 ? "Vet visits, feeding, training and milestones." : "It fills up once an adoption is finalized."}</p>
            </div>
            <Link className="app-more" to="/journal">Go to journal</Link>
          </div>

          {adoptedDogs.length > 1 && (
            <div className="app-chips" style={{ marginTop: "16px" }}>
              {adoptedDogs.map(dog => (
                <button key={dog.dog_id} aria-pressed={selectedDogId === dog.dog_id} onClick={() => handleDogSelect(dog.dog_id)}>
                  {dog.dog_name || `Dog #${dog.dog_id}`}
                </button>
              ))}
            </div>
          )}

          {adoptedDogs.length > 0 && (loadingLogs ? (
            <p className="app-muted" style={{ marginTop: "16px" }}>Loading entries...</p>
          ) : logs.length === 0 ? (
            <p className="app-muted" style={{ marginTop: "16px" }}>No journal entries yet.</p>
          ) : (
            <dl className="app-facts" style={{ marginTop: "12px" }}>
              {logs.map((log, i) => (
                <div key={log.log_id || i}>
                  <dt><strong>{log.title}</strong>{log.notes && <p className="app-muted">{log.notes}</p>}</dt>
                  <dd>{formatDate(log.log_date)}</dd>
                </div>
              ))}
            </dl>
          ))}
        </section>

    </div>
  )
}
