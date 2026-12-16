import React, { useState } from "react"
import { Link } from "react-router-dom"
import { Dog, Heart } from "lucide-react"
import { mediaUrl } from "../services/externalMedia"

// "2 yrs", "1 yr", "Under 1 yr"
function ageLabel(years) {
  const y = Number(years)
  if (!Number.isFinite(y) || y < 1) return "Under 1 yr"
  return y === 1 ? "1 yr" : `${y} yrs`
}

// First clause of the shelter's description, without the dog's name:
// "Luna has endless energy and a big heart — perfect for…" -> "has endless energy"
function personality(dog) {
  let text = String(dog.description || "").trim()
  if (!text) return ""
  if (dog.name && text.toLowerCase().startsWith(dog.name.toLowerCase() + " ")) text = text.slice(dog.name.length + 1)
  text = text.split(/[.,;:!?]| — | - /)[0].trim()
  text = text.replace(/^is (an? )?/i, "")
  // Keep it to a few words: "cuddle champion who will follow you" -> "cuddle champion"
  const words = text.split(/\s+/)
  if (words.length > 5) {
    const cut = words.findIndex((w, i) => i >= 2 && /^(who|which|that|and|but|with)$/i.test(w))
    text = words.slice(0, cut > 0 && cut <= 6 ? cut : 5).join(" ")
  }
  return text.charAt(0).toLowerCase() + text.slice(1)
}

// Only the facts that change whether this dog suits someone's home.
function decisionFacts(dog) {
  const facts = []
  if (Number(dog.good_with_kids)) facts.push("Good with kids")
  if (Number(dog.good_with_cats)) facts.push("Good with cats")
  if (Number(dog.apartment_friendly)) facts.push("Apartment OK")
  if (dog.energy_level === "low") facts.push("Calm")
  return facts.slice(0, 3)
}

function dogPhoto(dog) {
  if (dog.image) return mediaUrl(dog.image)
  if (Array.isArray(dog.photoList) && dog.photoList.length) return mediaUrl(dog.photoList[0])
  return typeof dog.photos === "string" ? mediaUrl(dog.photos.split(",")[0].trim()) : null
}

// The card is a plain block; the dog's name is the link, stretched over the whole card,
// so the save button can sit on top as its own control.
export default function DogCard({ dog, large = false, saved, onToggleSave, matchScore }) {
  const [broken, setBroken] = useState(false)
  const photo = broken ? null : dogPhoto(dog)
  const line = personality(dog)
  const facts = decisionFacts(dog)
  return (
    <article className={`s-dog${large ? " s-dog--large" : ""}`}>
      <div className="s-dog__photo">
        {photo
          ? <img src={photo} alt={`${dog.name}, a ${dog.breed || "mixed breed"}`} loading="lazy" decoding="async" onError={() => setBroken(true)} />
          : <span className="s-dog__nophoto"><Dog size={44} strokeWidth={1.25} aria-hidden="true" /></span>}
        {matchScore != null && <span className="s-dog__match">{matchScore}% match</span>}
      </div>
      {onToggleSave && (
        <button type="button" className="s-dog__save" onClick={() => onToggleSave(dog)}
          aria-pressed={!!saved} aria-label={saved ? `Remove ${dog.name} from saved dogs` : `Save ${dog.name}`}>
          <Heart size={18} fill={saved ? "currentColor" : "none"} aria-hidden="true" />
        </button>
      )}
      <div className="s-dog__body">
        <Link to={`/dogs/${dog.dog_id}`} className="s-dog__name">{dog.name}</Link>
        <span className="s-dog__line">{ageLabel(dog.age_years)}{line ? `, ${line}` : ""}</span>
        {large && dog.description && <p className="s-dog__bio">{dog.description}</p>}
        <span className="s-dog__breed">{dog.breed || "Mixed breed"}{dog.shelter_name ? ` at ${dog.shelter_name}` : ""}</span>
        {facts.length > 0 && (
          <ul className="s-dog__facts" aria-label="Good fit for">
            {facts.map(f => <li key={f} className="s-chip">{f}</li>)}
          </ul>
        )}
      </div>
    </article>
  )
}

export function DogCardSkeleton({ large = false }) {
  return (
    <div className={`s-dog${large ? " s-dog--large" : ""}`} aria-hidden="true">
      <div className="s-dog__photo s-skeleton" />
      <div className="s-dog__body">
        <div className="s-skeleton s-skeleton--line" />
        <div className="s-skeleton s-skeleton--line s-skeleton--short" />
      </div>
    </div>
  )
}
