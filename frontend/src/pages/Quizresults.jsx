// Quiz results page — reads the matched dog IDs saved by Quiz.jsx in localStorage, fetches each
// dog individually via request.dogs.get in parallel, and renders the results as a card grid.
// If no IDs were matched, it shows the user's selected preferences and offers suggestions for
// broadening their criteria. Dogs can be saved/unsaved directly from this page.
import React, { useState, useEffect, useRef, useEffectEvent } from "react"
import { useNavigate } from "react-router-dom"
import { sendMessage } from "../services/messaging"
import { useToast } from "../context/toast"
import { formatEnum } from "../utils/format"
import { Heart, PawPrint } from "lucide-react"
import "../logged-in.css"

// Maps quiz answer option IDs to human-readable labels for the "no matches" preferences display.
const TRAIT_LABELS = {
  "1":  "Very active lifestyle",
  "2":  "Moderately active lifestyle",
  "3":  "Low key lifestyle",
  "4":  "Small dog (under 25 lbs)",
  "5":  "Medium dog (25–60 lbs)",
  "6":  "Large dog (60–90 lbs)",
  "7":  "Extra large dog (90+ lbs)",
  "8":  "Good with children",
  "9":  "No children at home",
  "10": "Apartment/condo friendly",
  "11": "House with space",
  "12": "Good with other dogs",
  "13": "Only dog in home",
  "14": "Good with cats",
  "15": "No cats in home",
  "16": "Has a yard",
  "17": "No yard available",
  "18": "Advanced training dedication",
  "19": "Basic training dedication",
  "20": "Prefers already trained dog",
  "21": "Vaccinated & spayed/neutered",
  "22": "No vaccination preference",
  "23": "Prefers male dog",
  "24": "Prefers female dog",
  "25": "No gender preference",
}

export default function QuizResults() {
  const [dogs, setDogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [savedIds, setSavedIds] = useState(() => {
    const stored = JSON.parse(localStorage.getItem("savedDogs") || "[]")
    return new Set(stored.map(d => d.dog_id))
  })
  const hasFetched = useRef(false)
  const navigate = useNavigate()
  const { addToast } = useToast()

  const matchedIds = JSON.parse(localStorage.getItem("quizMatchedDogIds") || "[]")
  const savedAnswers = JSON.parse(localStorage.getItem("quizAnswers") || "{}")
  const answerValues = Object.values(savedAnswers).map(String)

  async function loadMatches() {
    setLoading(true)
    setError("")

    if (matchedIds.length === 0) {
      setLoading(false)
      return
    }

    try {
      const dogResults = await Promise.all(
        matchedIds.map((dogId) =>
          sendMessage("request.dogs.get", { dog_id: dogId })
        )
      )
      const loaded = dogResults.filter((r) => r?.success && r.dog).map((r) => r.dog)
      setDogs(loaded)
    } catch (err) {
      setError("Network error. Could not load your matches.")
    } finally {
      setLoading(false)
    }
  }

  // Effect event: always calls the latest version without re-running the effect.
  const onMountLoad = useEffectEvent(() => loadMatches());
  useEffect(() => {
    if (hasFetched.current) return;
    hasFetched.current = true;
    onMountLoad();
  }, [])

  // Optimistic save/unsave: updates localStorage and the heart icon immediately, then fires
  // the backend call in the background so the change persists across devices.
  const handleToggleSave = (dog) => {
    const userId = parseInt(localStorage.getItem("userId") || "0")
    const savedDogs = JSON.parse(localStorage.getItem("savedDogs") || "[]")
    const isSaved = savedIds.has(dog.dog_id)
    let updated
    if (isSaved) {
      updated = savedDogs.filter(d => d.dog_id !== dog.dog_id)
      addToast(`${dog.name} removed from saved dogs.`, "success")
      if (userId) sendMessage("request.saved_dogs.remove", { user_id: userId, dog_id: dog.dog_id }).catch(() => {})
    } else {
      updated = [...savedDogs, dog]
      addToast(`${dog.name} saved!`, "success")
      if (userId) sendMessage("request.saved_dogs.add", { user_id: userId, dog_id: dog.dog_id }).catch(() => {})
    }
    localStorage.setItem("savedDogs", JSON.stringify(updated))
    setSavedIds(new Set(updated.map(d => d.dog_id)))
  }

  if (loading) {
    return (
      <div className="app-page">
        <header><h1 className="app-title">Your Matches</h1></header>
        <div className="app-dogs">{[1, 2, 3].map(i => <div key={i} className="app-skeleton" />)}</div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="app-page">
        <div className="app-card app-empty">
          <PawPrint size={48} strokeWidth={1.5} aria-hidden="true" />
          <h2>{error}</h2>
          <button className="btn btn-primary" onClick={() => navigate("/quiz")}>Take the quiz</button>
        </div>
      </div>
    )
  }

  return (
    <div className="app-page">
      <header className="app-header">
        <div>
          <h1 className="app-title">Your Matches</h1>
          <p className="app-lead">Dogs that fit your quiz answers.</p>
        </div>
        {matchedIds.length > 0 && <button className="btn btn-secondary" onClick={() => navigate("/quiz")}>Retake quiz</button>}
      </header>

      {matchedIds.length === 0 ? (
        <>
          <div className="app-card app-empty">
            <PawPrint size={48} strokeWidth={1.5} aria-hidden="true" />
            <h2>No exact matches</h2>
            <p>No dog fits all of your answers at once. Retake the quiz with more flexible answers, or browse every dog.</p>
            <div className="app-actions" style={{ justifyContent: "center" }}>
              <button className="btn btn-primary" onClick={() => navigate("/quiz")}>Retake quiz</button>
              <button className="btn btn-secondary" onClick={() => navigate("/browse-dogs")}>Browse all dogs</button>
            </div>
          </div>
          {answerValues.length > 0 && (
            <section className="app-card app-pad">
              <h2 className="app-h2">Your answers</h2>
              <div className="app-actions" style={{ marginTop: "12px" }}>
                {answerValues.map(val => TRAIT_LABELS[val] && <span key={val} className="app-pill">{TRAIT_LABELS[val]}</span>)}
              </div>
            </section>
          )}
        </>
      ) : (
        <div className="app-dogs">
          {dogs.map((dog) => {
            const photos = Array.isArray(dog.photos)
              ? dog.photos.map((p) => p.photo_url).filter(Boolean)
              : dog.photos ? dog.photos.split(",").map((p) => p.trim()) : []
            const saved = savedIds.has(dog.dog_id)
            return (
              <article key={dog.dog_id} className="app-card app-saved">
                {photos[0]
                  ? <img className="app-photo" src={photos[0]} alt={dog.name} />
                  : <div className="app-photo"><PawPrint size={48} strokeWidth={1.5} /></div>}
                <button className="app-icon-btn" aria-pressed={saved} onClick={() => handleToggleSave(dog)}
                  aria-label={saved ? `Remove ${dog.name} from saved` : `Save ${dog.name}`}>
                  <Heart size={18} fill={saved ? "currentColor" : "none"} aria-hidden="true" />
                </button>
                <div className="app-saved-body">
                  <h2>{dog.name}</h2>
                  <p className="app-muted">{[dog.breed, `${dog.age_years} ${dog.age_years == 1 ? "year" : "years"} old`, formatEnum(dog.size)].filter(Boolean).join(", ")}</p>
                  <div className="app-actions is-fill">
                    <button className="btn btn-primary" onClick={() => navigate(`/dogs/${dog.dog_id}`)}>View Profile</button>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
