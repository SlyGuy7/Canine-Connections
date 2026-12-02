// Detailed profile page for a single dog, accessed via /dogs/:id.
// Fetches dog details and the user's applications in parallel, renders a photo gallery,
// compatibility tags, shelter info, and an Apply or Already Applied CTA.
import React, { useEffect, useState, useRef, useEffectEvent } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { sendMessage } from "../services/messaging";
import { useToast } from "../context/toast";
import { Check, ChevronLeft, ChevronRight, Dog, Heart, Mail, MapPin, Phone, Share2, X } from "lucide-react";
import { hasUserSession } from "../services/auth";
import { useAuthModal } from "../site/authModal";
import { useSavedDogs } from "../site/useSavedDogs";
import { formatEnum } from "../utils/format";

// Adds the current dog to the front of the "recently viewed" list in localStorage (capped at 10).
// Used by BrowseDogs.jsx to render the "Recently Viewed" row when no filters are active.
function trackRecentlyViewed(dog) {
  try {
    const key = "canine_recently_viewed";
    const existing = JSON.parse(localStorage.getItem(key) || "[]");
    const filtered = existing.filter(d => d.dog_id !== dog.dog_id);
    const updated = [{ dog_id: dog.dog_id, name: dog.name, breed: dog.breed, photo: dog.photos ? (typeof dog.photos === "string" ? dog.photos.split(",")[0].trim() : "") : "" }, ...filtered].slice(0, 10);
    localStorage.setItem(key, JSON.stringify(updated));
  } catch { /* storage full or disabled: skip the recently-viewed list */ }
}

export default function DogProfile() {
  const { openAuth } = useAuthModal();
  const { id }       = useParams();      // Dog ID from the URL (e.g. /dogs/42 → id = "42")
  const navigate     = useNavigate();
  const { addToast } = useToast();
  const { savedIds, toggleSave } = useSavedDogs();

  const [dog, setDog]               = useState(null);
  const [shelter, setShelter]       = useState(null);
  const [loading, setLoading]       = useState(true);
  const [hasApplied, setHasApplied] = useState(false);  // Drives the Apply vs. Already Applied CTA.
  const [activePhoto, setActivePhoto] = useState(0);    // Index of the currently displayed photo.
  // hasFetched prevents duplicate calls when React StrictMode double-mounts the component.
  const hasFetched = useRef(false);

  // Reset the fetch guard whenever the dog ID in the URL changes.
  useEffect(() => { hasFetched.current = false; }, [id]);

  // Fires both the dog fetch and the application list fetch concurrently.
  // The shelter info is fetched as a non-blocking follow-up after the dog loads.
  async function load() {
    setLoading(true);
    try {
      const [dogResult, appResult] = await Promise.all([
        sendMessage("request.dogs.get",         { dog_id: parseInt(id, 10) }),
        // Only logged-in visitors have applications to check.
        hasUserSession() ? sendMessage("request.application.list", {}) : Promise.resolve(null),
      ]);
      if (dogResult?.success && dogResult.dog) {
        setDog(dogResult.dog);
        trackRecentlyViewed(dogResult.dog);
        // Check if any of the user's applications target this dog.
        const apps = appResult?.applications || [];
        setHasApplied(apps.some(a => String(a.dog_id) === String(id)));
        // Fetch shelter details in the background — page is already usable without it.
        if (dogResult.dog.shelter_id) {
          sendMessage("request.shelters.get", { shelter_id: dogResult.dog.shelter_id })
            .then(r => { if (r?.success && r.shelter) setShelter(r.shelter); })
            .catch(() => {});
        }
      } else {
        addToast("Could not load dog details.", "error");
      }
    } catch {
      addToast("Failed to connect to the server.", "error");
    } finally {
      setLoading(false);
    }
  }

  // Effect event: always calls the latest version without re-running the effect.
  const onDogChange = useEffectEvent(() => load());
  useEffect(() => {
    if (hasFetched.current) return;
    hasFetched.current = true;
    onDogChange();
  }, [id]);

  if (loading) {
    return (
      <div className="s-profile" aria-busy="true">
        <div className="s-profile__grid">
          <div className="s-profile__photo s-skeleton" />
          <div className="s-profile__info">
            <div className="s-skeleton s-skeleton--line s-skeleton--title" />
            <div className="s-skeleton s-skeleton--line s-skeleton--short" />
            <div className="s-skeleton s-skeleton--line" />
          </div>
        </div>
      </div>
    );
  }

  if (!dog) {
    return (
      <div className="s-profile s-empty">
        <h1 className="s-h2">We couldn't find that dog</h1>
        <p>They may have been adopted, or the link may be wrong.</p>
        <button type="button" className="btn btn-primary" onClick={() => navigate("/browse-dogs")}>See dogs who are available</button>
      </div>
    );
  }

  const photos = Array.isArray(dog.photos)
    ? dog.photos.map(p => p.photo_url).filter(Boolean)
    : dog.photos ? dog.photos.split(",").map(p => p.trim()).filter(Boolean) : [];
  const currentPhoto = photos[activePhoto] || null;
  const saved = savedIds.has(dog.dog_id);

  const yesNo = (v) => (v === null || v === undefined ? null : String(v) === "1");
  const fit = [
    { yes: "Good with kids",        no: "Better without kids",       ok: yesNo(dog.good_with_kids) },
    { yes: "Good with other dogs",  no: "Better as the only dog",    ok: yesNo(dog.good_with_dogs) },
    { yes: "Good with cats",        no: "Not with cats",             ok: yesNo(dog.good_with_cats) },
    { yes: "Fine in an apartment",  no: "Needs more space than an apartment", ok: yesNo(dog.apartment_friendly) },
  ].filter(f => f.ok !== null);
  const age = Number(dog.age_years);
  const facts = [
    ["Age", !Number.isFinite(age) || age < 1 ? "Under a year" : `${age} ${age === 1 ? "year" : "years"}`],
    ["Size", formatEnum(dog.size)],
    ["Sex", formatEnum(dog.gender)],
    ["Energy", formatEnum(dog.energy_level)],
  ].filter(([, v]) => v);

  const share = () => {
    if (navigator.share) {
      navigator.share({ title: `Meet ${dog.name}`, text: `${dog.name} is a ${dog.breed} looking for a home.`, url: window.location.href }).catch(() => {});
    } else {
      navigator.clipboard?.writeText(window.location.href);
      addToast("Link copied.", "success");
    }
  };

  return (
    <div className="s-profile">
      <div className="s-profile__grid">
        <div className="s-profile__media">
          <div className="s-profile__photo">
            {currentPhoto
              ? <img src={currentPhoto} alt={`${dog.name}, a ${dog.breed || "mixed breed"}`} fetchPriority="high" onError={e => { e.currentTarget.style.visibility = "hidden"; }} />
              : <span className="s-dog__nophoto"><Dog size={56} strokeWidth={1.25} aria-hidden="true" /></span>}
            {photos.length > 1 && (
              <>
                <button type="button" className="s-profile__nav s-profile__nav--prev" aria-label="Previous photo"
                  onClick={() => setActivePhoto(i => (i - 1 + photos.length) % photos.length)}><ChevronLeft size={20} aria-hidden="true" /></button>
                <button type="button" className="s-profile__nav s-profile__nav--next" aria-label="Next photo"
                  onClick={() => setActivePhoto(i => (i + 1) % photos.length)}><ChevronRight size={20} aria-hidden="true" /></button>
              </>
            )}
          </div>
          {photos.length > 1 && (
            <div className="s-profile__thumbs">
              {photos.map((photo, i) => (
                <button type="button" key={photo} aria-label={`Show photo ${i + 1}`} aria-current={i === activePhoto ? "true" : undefined}
                  onClick={() => setActivePhoto(i)}><img src={photo} alt="" loading="lazy" /></button>
              ))}
            </div>
          )}
        </div>

        <div className="s-profile__info">
          <h1 className="s-profile__name">{dog.name}</h1>
          <p className="s-profile__breed">
            {dog.breed || "Mixed breed"}
            {dog.status && dog.status !== "available" && <span className="s-chip">{formatEnum(dog.status)}</span>}
          </p>

          <p className="s-profile__bio">{dog.description || `${dog.name}'s shelter hasn't written about them yet. Send them a message and ask.`}</p>

          <dl className="s-profile__facts">
            {facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
          </dl>

          {fit.length > 0 && (
            <section className="s-profile__fit" aria-labelledby="fit-h">
              <h2 id="fit-h" className="s-h3">Home and family</h2>
              <ul>
                {fit.map(f => (
                  <li key={f.yes} className={f.ok ? "is-yes" : "is-no"}>
                    {f.ok ? <Check size={16} aria-hidden="true" /> : <X size={16} aria-hidden="true" />}
                    <span>{f.ok ? f.yes : f.no}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <div className="s-profile__actions">
            {hasApplied ? (
              <p className="s-profile__applied">
                You've applied for {dog.name}. <Link to="/applications">Check your application</Link>
              </p>
            ) : (
              <button type="button" className="btn btn-primary btn-lg"
                onClick={() => (hasUserSession() ? navigate("/apply", { state: { dogId: dog.dog_id, dogName: dog.name } }) : openAuth("register"))}>
                Apply to adopt {dog.name}
              </button>
            )}
            <button type="button" className="btn btn-secondary btn-lg" aria-pressed={saved} onClick={() => toggleSave(dog)}>
              <Heart size={18} fill={saved ? "currentColor" : "none"} aria-hidden="true" /> {saved ? "Saved" : "Save"}
            </button>
            <button type="button" className="s-profile__share" onClick={share}><Share2 size={16} aria-hidden="true" /> Share</button>
          </div>

          {shelter && (
            <section className="s-profile__shelter" aria-labelledby="shelter-h">
              <h2 id="shelter-h" className="s-h3">{dog.name} is at {shelter.name}</h2>
              <ul>
                {(shelter.city || shelter.state) && <li><MapPin size={15} aria-hidden="true" /> {[shelter.city, shelter.state].filter(Boolean).join(", ")}</li>}
                {shelter.phone && <li><Phone size={15} aria-hidden="true" /> <a href={`tel:${shelter.phone}`}>{shelter.phone}</a></li>}
                {shelter.email && <li><Mail size={15} aria-hidden="true" /> <a href={`mailto:${shelter.email}`}>{shelter.email}</a></li>}
              </ul>
              <Link to={`/shelters/${shelter.shelter_id}`} className="s-link">About this shelter</Link>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
