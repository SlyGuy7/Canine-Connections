// Multi-section adoption application form for a specific dog.
// Pre-fills fields from the user's saved profile preferences and shows a review modal before final submission.
import React, { useState, useEffect, useRef, useEffectEvent } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { sendMessage } from "../services/messaging";
import { useToast } from "../context/toast";
import confetti from "canvas-confetti";
import { Dog } from "lucide-react"
import "../logged-in.css"
import { useDialog } from "../hooks/useDialog"

// Reads the user's saved profile preferences from localStorage and maps them to application form defaults.
// This avoids making users re-answer questions they've already set in their profile.
function profileToFormDefaults() {
  const prefs = JSON.parse(localStorage.getItem("userProfile") || "{}").prefs || {};

  // Map profile home types to the terminology used in the application form.
  let residenceType = "Single Family Home";
  let yardType      = "No yard";
  if (prefs.homeType === "Apartment")              { residenceType = "Apartment";           yardType = "No yard"; }
  else if (prefs.homeType === "House with yard")   { residenceType = "Single Family Home"; yardType = "Fenced yard"; }
  else if (prefs.homeType === "Farm / Rural")      { residenceType = "Single Family Home"; yardType = "Fenced yard"; }
  else if (prefs.homeType === "House without yard") { residenceType = "Single Family Home"; yardType = "No yard"; }

  // Map profile hours-home values to the more descriptive labels used in the form dropdown.
  const hoursMap = {
    "Less than 4 hours":   "Less than 4 hours per day",
    "4–8 hours":           "4–8 hours per day",
    "8–12 hours":          "8–12 hours per day",
    "Mostly home all day": "Rarely alone — home most of the day",
  };

  const currentAnimals  = prefs.otherPets === "None" ? "None" : "";
  const hoursAlone      = hoursMap[prefs.hoursHome] || "";
  const allergies       = (prefs.allergies === "Yes — hypoallergenic only" || prefs.allergies === "Mild — prefer low-shedding") ? "Yes" : "No";
  const priorExperience = prefs.experience || "";

  return { residenceType, yardType, currentAnimals, hoursAlone, allergies, priorExperience };
}

// One titled group of questions.
function SectionCard({ title, children }) {
  return (
    <section className="app-card app-pad app-stack">
      <h2 className="app-h2">{title}</h2>
      {children}
    </section>
  );
}

export default function ApplicationForm() {
  const navigate    = useNavigate();
  const location    = useLocation();
  const { addToast } = useToast();

  const [targetDog, setTargetDog]   = useState(null);
  const [showReview, setShowReview] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const hasLoaded = useRef(false);
  const dialogRef = useDialog(showReview, () => setShowReview(false));

  const defaults = profileToFormDefaults();

  const [formData, setFormData] = useState({
    firstName:          localStorage.getItem("userFirstName") || "",
    lastName:           localStorage.getItem("userLastName")  || "",
    email:              localStorage.getItem("userEmail")     || "",
    phone:              localStorage.getItem("userPhone")   || "",
    address:            localStorage.getItem("userAddress") || "",
    householdSize:      "",
    hasChildren:        "No",
    currentAnimals:     defaults.currentAnimals,
    residenceType:      defaults.residenceType,
    yardType:           defaults.yardType,
    hoursAlone:         defaults.hoursAlone,
    handlingDestruction: "",
    adjustmentPeriod:   "",
    allergies:          defaults.allergies,
    priorExperience:    defaults.priorExperience,
    agreeToHomeVisit:   false,
    agreeToFee:         false,
  });

  // Effect event: runs once on mount with the latest navigation state and helpers.
  const onMountLoad = useEffectEvent(() => {

    const dogId   = location.state?.dogId   || localStorage.getItem("pendingApplicationDogId");
    const dogName = location.state?.dogName || localStorage.getItem("pendingApplicationDogName");

    if (!dogId) {
      addToast("No dog selected for application.", "error");
      navigate("/browse-dogs");
      return;
    }

    setTargetDog({ dog_id: dogId, name: dogName || "Selected Dog" });
    sendMessage("request.dogs.get", { dog_id: dogId })
      .then(result => { if (result?.success && result.dog) setTargetDog(result.dog); })
      .catch(() => {});
  });

  useEffect(() => {
    if (hasLoaded.current) return;
    hasLoaded.current = true;
    onMountLoad();
  }, []);

  const handleChange = e => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({ ...prev, [name]: type === "checkbox" ? checked : value }));
  };

  const handleOpenReview = e => {
    e.preventDefault();
    const { firstName, lastName, email, phone, address, householdSize, hoursAlone, handlingDestruction, adjustmentPeriod } = formData;
    if (!firstName || !lastName || !email || !phone || !address || !householdSize || !hoursAlone || !handlingDestruction || !adjustmentPeriod) {
      addToast("Please fill in all required fields before reviewing.", "error");
      return;
    }
    if (!formData.agreeToHomeVisit || !formData.agreeToFee) {
      addToast("Please agree to all terms before reviewing.", "error");
      return;
    }
    setShowReview(true);
  };

  const handleFinalSubmit = async () => {
    const userId = localStorage.getItem("userId");
    if (!userId) { addToast("You must be logged in to submit an application.", "error"); return; }

    setSubmitting(true);
    try {
      const result = await sendMessage("request.application.submit", {
        user_id:                userId,
        dog_id:                 targetDog.dog_id,
        full_name:              `${formData.firstName} ${formData.lastName}`,
        phone:                  formData.phone,
        address:                formData.address,
        housing_type:           ({ "Single Family Home": "house", "Apartment": "apartment", "Condo / Townhouse": "condo" }[formData.residenceType] || "other"),
        has_yard:               formData.yardType !== "No yard",
        has_other_pets:         formData.currentAnimals.trim().toLowerCase() !== "none" && formData.currentAnimals.trim() !== "",
        other_pets_description: formData.currentAnimals,
        has_children:           formData.hasChildren !== "No",
        prior_pet_experience:   formData.priorExperience,
        reason_for_adopting:    formData.adjustmentPeriod,
        household_size:         formData.householdSize,
        hours_alone:            formData.hoursAlone,
        handling_destruction:   formData.handlingDestruction,
        allergies:              formData.allergies,
        email:                  formData.email,
        first_name:             formData.firstName,
        dog_name:               targetDog.name,
      });

      if (result?.success) {
        localStorage.removeItem("pendingApplicationDogId");
        localStorage.removeItem("pendingApplicationDogName");
        confetti({ particleCount: 120, spread: 80, origin: { y: 0.6 }, colors: ["#a8662b", "#fde6cf", "#10b981", "#fff"] });
        addToast("Application submitted successfully!", "success");
        setTimeout(() => navigate("/applications"), 1200);
      } else {
        addToast(result?.error || "Submission failed. Please try again.", "error");
      }
    } catch {
      addToast("Network error. Could not submit application.", "error");
    } finally {
      setSubmitting(false);
      setShowReview(false);
    }
  };

  if (!targetDog) return null;

  const photos = targetDog.photos
    ? (Array.isArray(targetDog.photos)
        ? targetDog.photos.map(p => p.photo_url).filter(Boolean)
        : targetDog.photos.split(",").map(p => p.trim()).filter(Boolean))
    : [];

  const profileFilled = Object.values(profileToFormDefaults()).some(v => v && v !== "No" && v !== "Single Family Home" && v !== "No yard");

  return (
    <div className="app-page">
      <header>
        <h1 className="app-title">Adoption Application</h1>
        <p className="app-lead">Fields marked * are required.{profileFilled && " Some are filled in from your profile, so check them."}</p>
      </header>

      <div className="app-columns is-aside-last">
        <form onSubmit={handleOpenReview} className="app-stack">

          <SectionCard title="Contact information">
            <div className="app-fields">
              <label className="app-field"><span>First Name<em className="app-required" aria-hidden="true">*</em></span>
                <input required name="firstName" value={formData.firstName} onChange={handleChange} />
              </label>
              <label className="app-field"><span>Last Name<em className="app-required" aria-hidden="true">*</em></span>
                <input required name="lastName" value={formData.lastName} onChange={handleChange} />
              </label>
              <label className="app-field"><span>Email<em className="app-required" aria-hidden="true">*</em></span>
                <input required type="email" name="email" value={formData.email} onChange={handleChange} />
              </label>
              <label className="app-field"><span>Phone<em className="app-required" aria-hidden="true">*</em></span>
                <input required name="phone" value={formData.phone} onChange={handleChange} maxLength={20} placeholder="e.g. (555) 123-4567" />
              </label>
            </div>
            <label className="app-field"><span>Home Address<em className="app-required" aria-hidden="true">*</em></span>
              <input required name="address" value={formData.address} onChange={handleChange} />
            </label>
          </SectionCard>

          <SectionCard title="Your household">
            <div className="app-fields">
              <label className="app-field"><span>Number of people in the household<em className="app-required" aria-hidden="true">*</em></span>
                <select required name="householdSize" value={formData.householdSize} onChange={handleChange}>
                  <option value="">Select...</option>
                  <option>1 — just me</option>
                  <option>2</option>
                  <option>3</option>
                  <option>4</option>
                  <option>5 or more</option>
                </select>
              </label>
              <label className="app-field"><span>Are there children in the household?<em className="app-required" aria-hidden="true">*</em></span>
                <select name="hasChildren" value={formData.hasChildren} onChange={handleChange}>
                  <option value="No">No</option>
                  <option value="Yes — under 5">Yes — under 5</option>
                  <option value="Yes — ages 5 to 12">Yes — ages 5 to 12</option>
                  <option value="Yes — teenagers">Yes — teenagers (13+)</option>
                </select>
              </label>
              <label className="app-field"><span>Residence type<em className="app-required" aria-hidden="true">*</em></span>
                <select name="residenceType" value={formData.residenceType} onChange={handleChange}>
                  <option>Single Family Home</option>
                  <option>Apartment</option>
                  <option>Condo / Townhouse</option>
                </select>
              </label>
              <label className="app-field"><span>Outdoor space<em className="app-required" aria-hidden="true">*</em></span>
                <select name="yardType" value={formData.yardType} onChange={handleChange}>
                  <option>Fenced yard</option>
                  <option>Open yard</option>
                  <option>No yard</option>
                </select>
              </label>
            </div>
            <label className="app-field"><span>Current pets: species, breed, age (or None)<em className="app-required" aria-hidden="true">*</em></span>
              <textarea required name="currentAnimals" value={formData.currentAnimals} onChange={handleChange} rows="3" placeholder="e.g. Golden Retriever, 3 yrs, or None" />
            </label>
          </SectionCard>

          <SectionCard title="Care and lifestyle">
            <label className="app-field"><span>How many hours per day would the dog be alone?<em className="app-required" aria-hidden="true">*</em></span>
              <input required name="hoursAlone" value={formData.hoursAlone} onChange={handleChange} placeholder="e.g. 4 to 6 hours on weekdays" />
            </label>
            <label className="app-field"><span>How would you handle destructive behavior?<em className="app-required" aria-hidden="true">*</em></span>
              <textarea required name="handlingDestruction" value={formData.handlingDestruction} onChange={handleChange} rows="3" placeholder="Your approach to training and correction" />
            </label>
            <label className="app-field"><span>Are you prepared for an adjustment period? What does that look like for you?<em className="app-required" aria-hidden="true">*</em></span>
              <textarea required name="adjustmentPeriod" value={formData.adjustmentPeriod} onChange={handleChange} rows="3" placeholder="How you would help the dog settle in" />
            </label>
            <label className="app-field"><span>Any pet allergies in the household?<em className="app-required" aria-hidden="true">*</em></span>
              <select name="allergies" value={formData.allergies} onChange={handleChange}>
                <option value="No">No</option>
                <option value="Yes">Yes</option>
              </select>
            </label>
          </SectionCard>

          <SectionCard title="Agreements">
            {[
              { name: "agreeToHomeVisit", text: "I agree to a home visit if requested by the shelter" },
              { name: "agreeToFee",       text: "I understand that an adoption fee may apply" },
            ].map(({ name, text }) => (
              <label key={name} className="app-check">
                <input type="checkbox" name={name} checked={formData[name]} onChange={handleChange} />
                <span>{text}<em className="app-required" aria-hidden="true">*</em></span>
              </label>
            ))}
          </SectionCard>

          <button type="submit" className="btn btn-primary btn-lg">Review application</button>
        </form>

        <aside className="app-stack">
          <div className="app-card app-aside">
            {photos[0]
              ? <img className="app-photo" src={photos[0]} alt={targetDog.name} />
              : <div className="app-photo"><Dog size={48} strokeWidth={1.5} /></div>}
            <div className="app-pad">
              <h2 className="app-h2">Applying for {targetDog.name}</h2>
              <p className="app-muted">{targetDog.breed}</p>
            </div>
          </div>
          <div className="app-card app-pad app-aside">
            <h2 className="app-h2">What happens next</h2>
            <ol>
              <li>Review your answers</li>
              <li>Submit the application</li>
              <li>Shelter reviews in 3 to 5 days</li>
              <li>Schedule a meet and greet</li>
            </ol>
          </div>
        </aside>
      </div>

      {showReview && (
        <div className="app-backdrop" onClick={e => { if (e.target === e.currentTarget) setShowReview(false); }}>
          <div ref={dialogRef} className="app-card app-modal" role="dialog" aria-modal="true" aria-labelledby="review-title">
            <h2 className="app-h2" id="review-title">Confirm your application</h2>
            <p className="app-muted">Applying for {targetDog.name}. Check your answers before submitting.</p>
            <dl className="app-facts">
              {[
                ["Full name",      `${formData.firstName} ${formData.lastName}`],
                ["Email",          formData.email],
                ["Phone",          formData.phone],
                ["Address",        formData.address],
                ["Household size", formData.householdSize],
                ["Children",       formData.hasChildren],
                ["Current pets",   formData.currentAnimals],
                ["Residence",      `${formData.residenceType}, ${formData.yardType}`],
                ["Hours alone",    formData.hoursAlone],
                ["Allergies",      formData.allergies],
              ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || "Not answered"}</dd></div>)}
            </dl>
            <div className="app-actions is-fill" style={{ marginTop: "20px" }}>
              <button className="btn btn-secondary" onClick={() => setShowReview(false)}>Edit</button>
              <button className="btn btn-primary" onClick={handleFinalSubmit} disabled={submitting}>{submitting ? "Submitting..." : "Submit Application"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
