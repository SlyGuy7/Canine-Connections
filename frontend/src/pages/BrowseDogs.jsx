// Main dog discovery and search page.
// Loads up to 500 dogs from the cache and lets users search, filter, and paginate through them.
import React, { useState, useEffect, useRef, useEffectEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { sendMessage } from "../services/messaging";
import { useDataCache } from "../context/dataCache";
import { useToast } from "../context/toast";
import { Dog, Search } from "lucide-react";
import DogCard, { DogCardSkeleton } from "../site/DogCard";
import { useSavedDogs } from "../site/useSavedDogs";

// Dogs shown per page in the paginated grid.
const PAGE_SIZE = 24;

// Converts a numeric age to a human-readable category used in filter chips and badges.
function getAgeCategory(ageYears) {
  const age = Number(ageYears) || 0;
  if (age <= 1) return "Puppy";
  if (age <= 3) return "Young";
  if (age <= 7) return "Adult";
  return "Senior";
}

// Calculates a rough compatibility score (60–99) between a dog and the user's quiz preferences.
// Returns null when no preferences have been saved so the badge is hidden for first-time visitors.
function calcMatchScore(dog, prefs) {
  if (!prefs || !Object.keys(prefs).length) return null;
  let score = 60;
  const size = (dog.size || "").toLowerCase();
  if (prefs.homeType === "Apartment" && (size === "small" || size === "medium")) score += 10;
  if (prefs.activityLevel === "High — runs, hikes, very active" && dog.energy_level === "high") score += 10;
  if (prefs.activityLevel === "Low — mostly indoors"            && dog.energy_level === "low")  score += 10;
  if (prefs.otherPets && prefs.otherPets !== "None" && dog.good_with_dogs == "1") score += 8;
  if (prefs.household?.includes("children") && dog.good_with_kids == "1") score += 8;
  const age = Number(dog.age_years) || 0;
  if (prefs.experience === "First-time owner" && age >= 2 && age <= 5) score += 4;
  return Math.min(score, 99);
}


export default function BrowseDogs() {
  const [allDogs, setAllDogs] = useState([]);
  const [searchParams] = useSearchParams();
  const [searchTerm, setSearchTerm] = useState(() => searchParams.get("q") || "");
  // Initial filters can come from the URL, e.g. /browse-dogs?size=small&age=Puppy&compat=good_with_kids
  const [filters, setFilters] = useState(() => ({
    breed: "All",
    size: searchParams.get("size") || "All",
    age: searchParams.get("age") || "All",
    compat: (searchParams.get("compat") || "").split(",").filter(Boolean),
  }));
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const { savedIds, toggleSave } = useSavedDogs();
  const { getDogs } = useDataCache();
  const userPrefs = (() => { try { return JSON.parse(localStorage.getItem("userProfile") || "{}").prefs || {}; } catch { return {}; } })();
  const shelterIdParam = searchParams.get("shelter_id");

  const navigate = useNavigate();
  const { addToast } = useToast();
  const searchInputRef = useRef(null);
  const [recentlyViewed] = useState(() => {
    try { return JSON.parse(localStorage.getItem("canine_recently_viewed") || "[]"); } catch { return []; }
  });

  useEffect(() => {
    const handler = (e) => {
      if (e.key === "/" && document.activeElement.tagName !== "INPUT" && document.activeElement.tagName !== "TEXTAREA") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  async function loadDogs() {
    try {
      if (!shelterIdParam) {
        const cached = await getDogs();
        setAllDogs(cached);
      } else {
        const result = await sendMessage("request.dogs.list", { limit: 500, offset: 0, shelter_id: parseInt(shelterIdParam) });
        if (result?.success && Array.isArray(result.dogs)) {
          setAllDogs(result.dogs.map(dog => ({
            ...dog,
            photoList: dog.photos ? dog.photos.split(",").map(p => p.trim()).filter(Boolean) : [],
            image: dog.photos ? dog.photos.split(",")[0].trim() : null,
          })));
        } else {
          setAllDogs([]);
        }
      }
    } catch {
      setAllDogs([]);
      addToast("Failed to connect to the database.", "error");
    } finally {
      setLoading(false);
    }
  }

  // Effect event: always calls the latest version without re-running the effect.
  const onShelterFilterChange = useEffectEvent(() => loadDogs());
  useEffect(() => {
    onShelterFilterChange();
  }, [shelterIdParam]);

  useEffect(() => { setPage(1); }, [searchTerm, filters]);

  const filteredDogs = allDogs.filter(dog => {
    const term = searchTerm.toLowerCase();
    const matchesSearch = (dog.name || "").toLowerCase().includes(term) || (dog.breed || "").toLowerCase().includes(term);
    const matchesBreed = filters.breed === "All" || dog.breed === filters.breed;
    const matchesSize = filters.size === "All" || (dog.size || "").toLowerCase() === filters.size.toLowerCase();
    const matchesAge = filters.age === "All" || getAgeCategory(dog.age_years) === filters.age;
    const matchesCompat = filters.compat.every(c => {
      if (c === "kids")      return String(dog.good_with_kids)      === "1";
      if (c === "dogs")      return String(dog.good_with_dogs)      === "1";
      if (c === "cats")      return String(dog.good_with_cats)      === "1";
      if (c === "apartment") return String(dog.apartment_friendly)  === "1";
      return true;
    });
    return matchesSearch && matchesBreed && matchesSize && matchesAge && matchesCompat;
  });

  const totalPages = Math.ceil(filteredDogs.length / PAGE_SIZE);
  const paginatedDogs = filteredDogs.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const uniqueBreeds = ["All", ...new Set(allDogs.map(d => d.breed).filter(Boolean)).values()].sort();

  const hasFilters = searchTerm || filters.breed !== "All" || filters.size !== "All" || filters.age !== "All" || filters.compat.length > 0;
  const clearFilters = () => { setSearchTerm(""); setFilters({ breed: "All", size: "All", age: "All", compat: [] }); };
  const goToPage = (p) => { setPage(p); window.scrollTo(0, 0); };
  const hasPrefs = Object.keys(userPrefs).length > 0;

  return (
    <div className="s-browse">
      <div className="s-browse__head">
        <h1 className="s-h1">Dogs looking for a home</h1>
        <p className="s-browse__count" aria-live="polite">
          {loading ? "Loading dogs…" : hasFilters
            ? `${filteredDogs.length} of ${allDogs.length} dogs match`
            : `${allDogs.length} dog${allDogs.length !== 1 ? "s" : ""} available`}
        </p>
      </div>

      <form className="s-filters" role="search" aria-label="Filter dogs" onSubmit={e => e.preventDefault()}>
        <div className="s-field s-filters__q">
          <label htmlFor="f-q">Name or breed</label>
          <div className="s-filters__search">
            <Search size={16} aria-hidden="true" />
            <input id="f-q" ref={searchInputRef} className="s-input" value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)} placeholder="Try “beagle” or “Luna”" />
          </div>
        </div>
        <div className="s-field">
          <label htmlFor="f-breed">Breed</label>
          <select id="f-breed" className="s-select" value={filters.breed} onChange={e => setFilters(f => ({ ...f, breed: e.target.value }))}>
            {uniqueBreeds.map(b => <option key={b} value={b}>{b === "All" ? "Any breed" : b}</option>)}
          </select>
        </div>
        <div className="s-field">
          <label htmlFor="f-size">Size</label>
          <select id="f-size" className="s-select" value={filters.size} onChange={e => setFilters(f => ({ ...f, size: e.target.value }))}>
            <option value="All">Any size</option>
            <option value="small">Small</option>
            <option value="medium">Medium</option>
            <option value="large">Large</option>
            <option value="extra_large">Extra large</option>
          </select>
        </div>
        <div className="s-field">
          <label htmlFor="f-age">Age</label>
          <select id="f-age" className="s-select" value={filters.age} onChange={e => setFilters(f => ({ ...f, age: e.target.value }))}>
            <option value="All">Any age</option>
            <option value="Puppy">Puppy (up to 1 yr)</option>
            <option value="Young">Young (2–3 yrs)</option>
            <option value="Adult">Adult (4–7 yrs)</option>
            <option value="Senior">Senior (8+ yrs)</option>
          </select>
        </div>
        <div className="s-filters__compat">
          <span className="s-filters__label" id="f-compat">Gets along with</span>
          {[
            { key: "kids",      label: "Kids" },
            { key: "dogs",      label: "Other dogs" },
            { key: "cats",      label: "Cats" },
            { key: "apartment", label: "Apartment living" },
          ].map(({ key, label }) => {
            const active = filters.compat.includes(key);
            return (
              <button type="button" key={key} className="s-toggle" aria-pressed={active} aria-describedby="f-compat"
                onClick={() => setFilters(f => ({ ...f, compat: active ? f.compat.filter(c => c !== key) : [...f.compat, key] }))}>
                {label}
              </button>
            );
          })}
          {hasFilters && <button type="button" className="s-filters__clear" onClick={clearFilters}>Clear filters</button>}
        </div>
      </form>

      {recentlyViewed.length > 0 && !hasFilters && (
        <section className="s-recent" aria-labelledby="recent-h">
          <h2 id="recent-h">You looked at</h2>
          <ul className="s-recent__list">
            {recentlyViewed.slice(0, 6).map(d => (
              <li key={d.dog_id}>
                <a href={`/dogs/${d.dog_id}`} onClick={e => { e.preventDefault(); navigate(`/dogs/${d.dog_id}`); }}>
                  {d.photo
                    ? <img src={d.photo} alt="" loading="lazy" onError={e => { e.currentTarget.style.visibility = "hidden"; }} />
                    : <span className="s-recent__ph"><Dog size={22} strokeWidth={1.5} aria-hidden="true" /></span>}
                  <span>{d.name}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {loading ? (
        <div className="s-browse__grid">
          {Array.from({ length: 8 }).map((_, i) => <DogCardSkeleton key={i} />)}
        </div>
      ) : paginatedDogs.length === 0 ? (
        <div className="s-empty">
          <h2>No dogs match all of those</h2>
          <p>Try removing a filter. New dogs are listed most weeks, so it's worth checking back too.</p>
          <button type="button" className="btn btn-primary" onClick={clearFilters}>Clear all filters</button>
        </div>
      ) : (
        <div className="s-browse__grid">
          {paginatedDogs.map(dog => (
            <DogCard key={dog.dog_id} dog={dog} saved={savedIds.has(dog.dog_id)} onToggleSave={toggleSave}
              matchScore={hasPrefs ? calcMatchScore(dog, userPrefs) : null} />
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <nav className="s-pager" aria-label="Pages">
          <button type="button" onClick={() => goToPage(Math.max(1, page - 1))} disabled={page === 1}>Previous</button>
          {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
            const p = totalPages <= 7 ? i + 1 : page <= 4 ? i + 1 : page >= totalPages - 3 ? totalPages - 6 + i : page - 3 + i;
            return (
              <button type="button" key={p} onClick={() => goToPage(p)} aria-current={p === page ? "page" : undefined}
                aria-label={`Page ${p}`}>{p}</button>
            );
          })}
          <button type="button" onClick={() => goToPage(Math.min(totalPages, page + 1))} disabled={page === totalPages}>Next</button>
        </nav>
      )}
    </div>
  );
}
