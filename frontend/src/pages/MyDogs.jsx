// "Your Vault" — displays the dogs the user has saved while browsing. Fetches the authoritative
// list from the backend (request.saved_dogs.list) on mount and syncs localStorage as a cache.
// Removing a dog does an optimistic local update first, then fires request.saved_dogs.remove
// to keep the database in sync. A shimmer skeleton is shown while the fetch is in flight.
import React, { useEffect, useRef, useState, useEffectEvent } from "react";
import { useNavigate } from "react-router-dom";
import { sendMessage } from "../services/messaging";
import { useToast } from "../context/toast";
import { PawPrint, X } from "lucide-react"
import DogPhoto from "../components/DogPhoto"
import "../logged-in.css"

const SIZE_LABELS = { small: "Small", medium: "Medium", large: "Large", extra_large: "XL" };

function getAgeLabel(ageYears) {
  const age = Number(ageYears) || 0;
  if (age <= 1) return "Puppy";
  if (age <= 3) return "Young";
  if (age <= 7) return "Adult";
  return "Senior";
}

export default function MyDogs() {
  const [savedDogs, setSavedDogs] = useState([]);
  const [loading, setLoading]     = useState(true);
  const [removingId, setRemovingId] = useState(null);
  const navigate = useNavigate();
  const { addToast } = useToast();
  const hasFetched = useRef(false);

  async function loadSavedDogs() {
    const userId = localStorage.getItem("userId");
    if (!userId) { setLoading(false); return; }
    try {
      const result = await sendMessage("request.saved_dogs.list", { user_id: parseInt(userId) });
      if (result?.success && Array.isArray(result.dogs)) {
        // Build the photo fields the card UI expects (same shape as dogs from BrowseDogs).
        const dogs = result.dogs.map(dog => ({
          ...dog,
          photoList: dog.photos ? dog.photos.split(",").map(p => p.trim()).filter(Boolean) : [],
          image: dog.photos ? dog.photos.split(",")[0].trim() : null,
        }));
        setSavedDogs(dogs);
        localStorage.setItem("savedDogs", JSON.stringify(dogs));
      } else {
        addToast("Could not load saved dogs.", "error");
      }
    } catch {
      addToast("Could not connect to server.", "error");
    } finally {
      setLoading(false);
    }
  }

  // hasFetched prevents a double-fetch when React StrictMode mounts the component twice in dev.
  // Effect event: always calls the latest version without re-running the effect.
  const onMountLoad = useEffectEvent(() => loadSavedDogs());
  useEffect(() => {
    if (hasFetched.current) return;
    hasFetched.current = true;
    onMountLoad();
  }, []);

  function handleRemoveDog(dog) {
    const userId = localStorage.getItem("userId");
    setRemovingId(dog.dog_id);
    // Optimistic update: fade out and remove locally after 250ms animation, then sync to backend.
    setTimeout(() => {
      // Start from the stored list, so a second removal during the fade does not undo the first.
      // It is written here, not in a state updater, so it still happens if the page has been left.
      const updated = JSON.parse(localStorage.getItem("savedDogs") || "[]").filter(d => d.dog_id !== dog.dog_id);
      localStorage.setItem("savedDogs", JSON.stringify(updated));
      setSavedDogs(updated);
      setRemovingId(current => (current === dog.dog_id ? null : current));
      addToast(`${dog.name} removed from your Vault`, "success");
      if (userId) sendMessage("request.saved_dogs.remove", { user_id: parseInt(userId), dog_id: dog.dog_id })
        .then(r => { if (!r?.success) addToast("Could not sync removal.", "error"); })
        .catch(() => addToast("Could not connect to server.", "error"));
    }, 250);
  }

  return (
    <div className="app-page">
      <header className="app-header">
        <div>
          <h1 className="app-title">Your Vault</h1>
          <p className="app-lead">
            {loading ? "Loading your saved dogs..."
              : savedDogs.length === 0 ? "Dogs you save while browsing will appear here."
              : `${savedDogs.length} dog${savedDogs.length !== 1 ? "s" : ""} saved for adoption`}
          </p>
        </div>
        {savedDogs.length > 0 && <button className="btn btn-secondary" onClick={() => navigate("/browse-dogs")}>Browse more dogs</button>}
      </header>

      {loading ? (
        <div className="app-dogs">
          {[1, 2, 3].map(i => <div key={i} className="app-skeleton" />)}
        </div>
      ) : savedDogs.length === 0 ? (
        <div className="app-card app-empty">
          <PawPrint size={48} strokeWidth={1.5} aria-hidden="true" />
          <h2>Your pack is empty</h2>
          <p>Browse the available dogs and tap the heart to save the ones you like.</p>
          <button className="btn btn-primary" onClick={() => navigate("/browse-dogs")}>Browse Dogs</button>
        </div>
      ) : (
        <div className="app-dogs">
          {savedDogs.map(dog => {
            const sizeKey = (dog.size || "").toLowerCase().replace(" ", "_");
            const sizeLabel = SIZE_LABELS[sizeKey] || dog.size;
            const age = Number(dog.age_years) || 0;
            return (
              <article key={dog.dog_id} className={`app-card app-saved${removingId === dog.dog_id ? " is-leaving" : ""}`}>
                <DogPhoto src={dog.image} alt={dog.name} />
                <button className="app-icon-btn" onClick={() => handleRemoveDog(dog)} title="Remove from Vault" aria-label={`Remove ${dog.name} from Vault`}>
                  <X size={18} aria-hidden="true" />
                </button>
                <div className="app-saved-body">
                  <h2>{dog.name || "Unknown"}</h2>
                  <p className="app-muted">
                    {dog.breed || "Mixed breed"}, {age < 1 ? "under 1 year" : `${age} ${age === 1 ? "year" : "years"}`} old
                  </p>
                  <div className="app-actions">
                    <span className="app-pill">{getAgeLabel(dog.age_years)}</span>
                    {sizeLabel && <span className="app-pill">{sizeLabel}</span>}
                  </div>
                  {dog.shelter_name && <p className="app-muted">{dog.shelter_name}</p>}
                  <div className="app-actions is-fill">
                    <button className="btn btn-primary" onClick={() => navigate(`/dogs/${dog.dog_id}`)}>View Profile</button>
                    <button className="btn btn-secondary" onClick={() => navigate("/apply", { state: { dogId: dog.dog_id, dogName: dog.name } })}>Apply</button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
