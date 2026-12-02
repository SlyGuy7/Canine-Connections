// Public homepage. All numbers shown (dogs available, shelters, states) are live counts
// from the backend, never hard-coded marketing figures.
import React, { useEffect, useEffectEvent, useMemo, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { Search } from "lucide-react"
import PublicLayout from "../site/PublicLayout"
import DogCard, { DogCardSkeleton } from "../site/DogCard"
import { useAuthModal } from "../site/authModal"
import { useSavedDogs } from "../site/useSavedDogs"
import { PHOTOS, STEPS } from "../site/content"
import { useDataCache } from "../context/dataCache"
import { sendMessage } from "../services/messaging"
import { hasUserSession } from "../services/auth"

const FEATURED_COUNT = 5 // one large card and four small ones fill the grid exactly

// Unsplash serves any width; let the browser pick (smaller files on phones).
const srcSet = (url) => [640, 960, 1400].map(w => `${url.replace(/([?&])w=\d+/, `$1w=${w}`)} ${w}w`).join(", ")

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`

function HomeContent() {
  const navigate = useNavigate()
  const { openAuth } = useAuthModal()
  const loggedIn = hasUserSession()
  const { getDogs, getShelters } = useDataCache()
  const { savedIds, toggleSave } = useSavedDogs()
  const [dogs, setDogs] = useState(null)
  const [shelters, setShelters] = useState([])
  const [stories, setStories] = useState([])
  const [search, setSearch] = useState({ size: "All", age: "All", good: "" })

  const load = useEffectEvent(async () => {
    // Each section degrades on its own if the backend is unreachable.
    const [d, s, st] = (await Promise.allSettled([
      getDogs(), getShelters(),
      sendMessage("request.stories.list", { limit: 3 }),
    ])).map(p => p.value)
    setDogs(d || [])
    setShelters(s || [])
    setStories(st?.stories || [])
  })
  useEffect(() => { load() }, [])

  // Lead with a dog that has a photo, so the large card is never empty.
  const featured = useMemo(() => {
    const list = dogs || []
    const lead = list.find(d => d.image || d.photos)
    return lead ? [lead, ...list.filter(d => d !== lead)].slice(0, FEATURED_COUNT) : list.slice(0, FEATURED_COUNT)
  }, [dogs])
  const states = useMemo(() => new Set(shelters.map(s => s.state).filter(Boolean)).size, [shelters])

  function submitSearch(e) {
    e.preventDefault()
    const params = new URLSearchParams()
    if (search.size !== "All") params.set("size", search.size)
    if (search.age !== "All") params.set("age", search.age)
    if (search.good) params.set("compat", search.good)
    navigate(`/browse-dogs${params.size ? `?${params}` : ""}`)
  }

  const startQuiz = () => (loggedIn ? navigate("/quiz") : openAuth("register"))
  const [leadStory, ...moreStories] = stories
  const storyName = (s) => [s.first_name, s.last_name].filter(Boolean).join(" ") || "An adopter"

  return (
    <>
      {/* ── Hero ── */}
      <section className="s-hero">
        <div className="s-container s-hero__grid">
          <div className="s-hero__text">
            <h1 className="s-h1">Every dog here is waiting at a shelter near you.</h1>
            <p className="s-lead">
              {dogs && dogs.length > 0 && shelters.length > 0
                ? `${plural(dogs.length, "dog", "dogs")} at ${plural(shelters.length, "rescue", "rescues")} in ${plural(states, "state", "states")} need homes right now. `
                : "Rescue dogs from our partner shelters, all in one place. "}
              Tell us about your home and we'll show you who fits.
            </p>

            <form className="s-search" onSubmit={submitSearch} aria-label="Search dogs">
              <div className="s-search__row">
                <div className="s-field">
                  <label htmlFor="q-size">Size</label>
                  <select id="q-size" className="s-select" value={search.size} onChange={e => setSearch(s => ({ ...s, size: e.target.value }))}>
                    <option value="All">Any size</option>
                    <option value="small">Small</option>
                    <option value="medium">Medium</option>
                    <option value="large">Large</option>
                    <option value="extra_large">Extra large</option>
                  </select>
                </div>
                <div className="s-field">
                  <label htmlFor="q-age">Age</label>
                  <select id="q-age" className="s-select" value={search.age} onChange={e => setSearch(s => ({ ...s, age: e.target.value }))}>
                    <option value="All">Any age</option>
                    <option value="Puppy">Puppy</option>
                    <option value="Young">Young</option>
                    <option value="Adult">Adult</option>
                    <option value="Senior">Senior</option>
                  </select>
                </div>
                <div className="s-field">
                  <label htmlFor="q-good">Good with</label>
                  <select id="q-good" className="s-select" value={search.good} onChange={e => setSearch(s => ({ ...s, good: e.target.value }))}>
                    <option value="">Anyone</option>
                    <option value="kids">Children</option>
                    <option value="dogs">Other dogs</option>
                    <option value="cats">Cats</option>
                    <option value="apartment">Apartment living</option>
                  </select>
                </div>
                <button type="submit" className="btn btn-primary btn-lg"><Search size={18} aria-hidden="true" /> Search dogs</button>
              </div>
            </form>

            <p className="s-hero__note">
              Browsing, messaging shelters and applying cost nothing. Shelters vet-check every dog
              they list, and adopters verify their ID once, so shelters can say yes sooner.
            </p>
          </div>

          <img className="s-hero__photo" src={PHOTOS.hero} srcSet={srcSet(PHOTOS.hero)} sizes="(max-width: 960px) 100vw, 560px" alt="A corgi and a terrier running down a trail at sunset" fetchPriority="high" />
        </div>
      </section>

      {/* ── Featured dogs: one large, four small ── */}
      <section className="s-featured">
        <div className="s-container">
          <div className="s-featured__head">
            <h2 className="s-h2">A few of the dogs waiting today</h2>
            <Link to="/browse-dogs" className="s-link">See all {dogs?.length || ""} dogs</Link>
          </div>
          <div className="s-featured__grid">
            {dogs === null
              ? Array.from({ length: FEATURED_COUNT }, (_, i) => <DogCardSkeleton key={i} large={i === 0} />)
              : featured.map((dog, i) => <DogCard key={dog.dog_id} dog={dog} large={i === 0} saved={savedIds.has(dog.dog_id)} onToggleSave={toggleSave} />)}
          </div>
          {dogs && dogs.length === 0 && (
            <p className="s-muted">We couldn't load the dogs just now. <Link to="/browse-dogs" className="s-link">Try the full list</Link></p>
          )}
        </div>
      </section>

      {/* ── Match quiz, with the four steps ── */}
      <section className="s-band">
        <div className="s-container s-band__grid">
          <img className="s-band__photo" src={PHOTOS.quiz} srcSet={srcSet(PHOTOS.quiz)} sizes="(max-width: 860px) 100vw, 45vw" alt="An Australian Shepherd looking at the camera on a beach" loading="lazy" />
          <div>
            <h2 className="s-h2">Not sure what you want yet?</h2>
            <p className="s-band__text">
              Answer five questions about your home, your schedule and who you live with. We'll compare
              your answers with every dog listed and pick out the ones that fit.
            </p>
            <button className="btn btn-primary btn-lg" onClick={startQuiz}>Take the match quiz</button>
            <ol className="s-band__steps" aria-label="How adopting works">
              {STEPS.map(step => <li key={step.title}>{step.title}</li>)}
            </ol>
            <Link to="/how-it-works" className="s-band__more">How adopting works</Link>
          </div>
        </div>
      </section>

      {/* ── Success stories: one pull quote, two short ones ── */}
      {leadStory && (
        <section className="s-stories">
          <div className="s-container s-stories__grid">
            <figure className="s-stories__lead">
              <blockquote>{leadStory.story}</blockquote>
              <figcaption>{storyName(leadStory)}</figcaption>
            </figure>
            <div className="s-stories__side">
              <h2 className="s-h3">Dogs who went home</h2>
              {moreStories.map(story => (
                <figure className="s-stories__small" key={story.story_id}>
                  <blockquote>{story.story}</blockquote>
                  <figcaption>{storyName(story)}</figcaption>
                </figure>
              ))}
              <Link to="/success-stories" className="s-link">Read more stories</Link>
            </div>
          </div>
        </section>
      )}

      {/* ── Closing ── */}
      <section className="s-closing">
        <div className="s-container"><div className="s-closing__inner">
          <h2 className="s-h2">Found someone you'd like to meet?</h2>
          <p className="s-lead">Make a free account to save the dogs you like and apply to their shelters.</p>
          <div className="s-closing__actions">
            {loggedIn ? (
              <button className="btn btn-primary btn-lg" onClick={() => navigate("/dashboard")}>Go to my dashboard</button>
            ) : (
              <button className="btn btn-primary btn-lg" onClick={() => openAuth("register")}>Create free account</button>
            )}
            <Link to="/browse-dogs" className="s-link">Or keep browsing</Link>
          </div>
        </div></div>
      </section>
    </>
  )
}

export default function Landing() {
  return (
    <PublicLayout>
      <HomeContent />
    </PublicLayout>
  )
}
