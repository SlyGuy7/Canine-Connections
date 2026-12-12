// Compatibility quiz — loads questions from the DB via DataCacheContext, optionally pre-fills
// answers from the user's saved Profile preferences, and submits answers to request.quiz.submit.
// On success the backend returns matched dog IDs which are cached in localStorage and the user
// is sent to QuizResults. If the user has already completed the quiz they see a "retake" screen.
import React, { useState, useEffect, useRef, useEffectEvent } from "react";
import { useNavigate, Link } from "react-router-dom";
import { sendMessage } from "../services/messaging";
import { useDataCache } from "../context/dataCache";
import { useToast } from "../context/toast";
import { PawPrint, Puzzle } from "lucide-react"
import "../logged-in.css"

// Friendlier display text for question strings returned by the database.
// Keys are lowercase versions of the original DB strings.
const QUESTION_LABELS = {
  "how active is your lifestyle?":          "What best describes your activity level?",
  "what size dog are you looking for?":     "What size of dog are you looking to adopt?",
  "do you have children at home?":          "Are there children in your household?",
  "do you live in an apartment or condo?":  "How would you describe your living situation?",
  "do you have other dogs at home?":        "Do you currently have other dogs at home?",
  "do you have cats at home?":              "Are there cats in your household?",
  "do you have a yard?":                    "Does your home have a yard or outdoor space?",
  "how much time can you dedicate to training?": "How much time are you willing to dedicate to training?",
  "do you have a preference for dog gender?":    "Do you have a gender preference for your dog?",
  "do you prefer a vaccinated dog?":             "Do you require your dog to be vaccinated and spayed/neutered?",
};

const OPTION_LABELS = {
  "very active — i run, hike, or exercise daily":       "Very active — I exercise, run, or hike regularly",
  "moderately active — daily walks and light play":     "Moderately active — daily walks and occasional outdoor activities",
  "low key — i prefer calm and relaxed days":           "Low activity — I prefer a calm, home-centered lifestyle",
  "small (under 25 lbs)":                              "Small — under 25 lbs",
  "medium (25-60 lbs)":                                "Medium — 25 to 60 lbs",
  "large (60-90 lbs)":                                 "Large — 60 to 90 lbs",
  "extra large (90+ lbs)":                             "Extra large — over 90 lbs",
  "yes, i have children at home":                      "Yes — there are children living in my home",
  "no children at home":                               "No — there are no children in my household",
  "yes, i live in an apartment or condo":              "Yes — I live in an apartment or condominium",
  "no, i have a house with space":                     "No — I have a house with adequate space for a dog",
  "yes, i already have a dog":                         "Yes — I currently have at least one other dog",
  "no, this would be my only dog":                     "No — this would be my only dog",
  "yes, i have cats":                                  "Yes — I have one or more cats at home",
  "no cats at home":                                   "No — I do not have any cats",
  "no, i don't have cats":                             "No — I do not have any cats",
  "yes, i have a yard":                                "Yes — my home has a yard or outdoor space",
  "no, i don't have a yard":                           "No — I do not have a yard",
  "i can dedicate a lot of time to training":          "I can commit significant time to training and behavior work",
  "i can dedicate some time to training":              "I can dedicate moderate time to basic training",
  "i prefer an already trained dog":                   "I prefer a dog that is already trained",
  "i prefer a male dog":                               "I prefer a male dog",
  "i prefer a female dog":                             "I prefer a female dog",
  "i have no gender preference":                       "I have no gender preference",
  "yes, i prefer a vaccinated dog":                    "Yes — I require the dog to be vaccinated and spayed/neutered",
  "no preference":                                     "No specific preference",
};

function displayQuestion(text) {
  return QUESTION_LABELS[text.toLowerCase()] ?? text;
}
function displayOption(text) {
  return OPTION_LABELS[text.toLowerCase()] ?? text;
}

// Converts the user's Profile preference selections into quiz answer rules using partial-text
// matching, so the quiz remains compatible even if the DB wording changes slightly.
function buildRules(prefs) {
  const rules = [];

  if (prefs.activityLevel === "High — runs, hikes, very active")
    rules.push({ q: "active is your lifestyle", opt: "very active" });
  else if (prefs.activityLevel === "Moderate — daily walks")
    rules.push({ q: "active is your lifestyle", opt: "moderately active" });
  else if (prefs.activityLevel === "Low — mostly indoors")
    rules.push({ q: "active is your lifestyle", opt: "low key" });

  if (prefs.homeType === "Apartment")
    rules.push({ q: "apartment or condo", opt: "yes" });
  else if (prefs.homeType)
    rules.push({ q: "apartment or condo", opt: "house with space" });

  if (prefs.homeType === "House with yard" || prefs.homeType === "Farm / Rural")
    rules.push({ q: "yard", opt: "yes" });
  else if (prefs.homeType)
    rules.push({ q: "yard", opt: "no" });

  if (prefs.household === "With young children")
    rules.push({ q: "children at home", opt: "yes" });
  else if (prefs.household)
    rules.push({ q: "children at home", opt: "no" });

  if (prefs.otherPets === "Other dogs" || prefs.otherPets === "Both cats and dogs")
    rules.push({ q: "other dogs at home", opt: "yes" });
  else if (prefs.otherPets)
    rules.push({ q: "other dogs at home", opt: "no" });

  if (prefs.otherPets === "Cats" || prefs.otherPets === "Both cats and dogs")
    rules.push({ q: "cats at home", opt: "yes" });
  else if (prefs.otherPets)
    rules.push({ q: "cats at home", opt: "no" });

  if (prefs.experience === "Experienced owner")
    rules.push({ q: "training", opt: "a lot of time" });
  else if (prefs.experience === "Some experience")
    rules.push({ q: "training", opt: "some time" });
  else if (prefs.experience === "First-time owner")
    rules.push({ q: "training", opt: "already trained" });

  if (prefs.allergies === "Yes — hypoallergenic only" || prefs.allergies === "Mild — prefer low-shedding")
    rules.push({ q: "shedding", opt: "low-shed" });
  else if (prefs.allergies === "No allergies")
    rules.push({ q: "shedding", opt: "no preference" });

  return rules;
}

function buildPreFill(questions, prefs) {
  const rules = buildRules(prefs);
  const prefilled = {};
  for (const question of questions) {
    const qText = question.question_text.toLowerCase();
    for (const rule of rules) {
      if (qText.includes(rule.q.toLowerCase())) {
        const match = (question.options || []).find(opt =>
          opt.option_text.toLowerCase().includes(rule.opt.toLowerCase())
        );
        if (match) prefilled[String(question.question_id)] = String(match.option_id);
        break;
      }
    }
  }
  return prefilled;
}

// ─── Component ───────────────────────────────────────────────────────────────
export default function Quiz() {
  const [questions, setQuestions]         = useState([]);
  const [answers, setAnswers]             = useState({});
  const [prefilledKeys, setPrefilledKeys] = useState(new Set());
  const [loading, setLoading]             = useState(true);
  const [submitting, setSubmitting]       = useState(false);
  const [error, setError]                 = useState("");
  const [alreadyCompleted, setAlreadyCompleted] = useState(
    () => localStorage.getItem("quizCompleted") === "true"
  );

  // Stores the original profile-derived answers so we can restore the "from profile" badge
  // if the user picks a different option and then switches back.
  const originalPrefilled = useRef({});

  const hasFetched = useRef(false);
  const { getQuizQuestions } = useDataCache();
  const navigate   = useNavigate();
  const { addToast } = useToast();

  const profilePrefs = JSON.parse(localStorage.getItem("userProfile") || "{}").prefs || {};
  const hasProfile   = Object.keys(profilePrefs).length > 0;

  // Effect event: always calls the latest version without re-running the effect.
  const onMountLoad = useEffectEvent(() => loadQuestions());
  useEffect(() => {
    if (hasFetched.current) return;
    hasFetched.current = true;
    onMountLoad();
  }, []);

  async function loadQuestions() {
    hasFetched.current = true;
    setLoading(true);
    setError("");
    try {
      const qs = await getQuizQuestions();
      if (Array.isArray(qs) && qs.length > 0) {
        setQuestions(qs);
        if (hasProfile) {
          const prefilled = buildPreFill(qs, profilePrefs);
          originalPrefilled.current = prefilled;
          setAnswers(prefilled);
          setPrefilledKeys(new Set(Object.keys(prefilled)));
        }
      } else {
        setError("No quiz questions found. Please contact an administrator.");
      }
    } catch {
      setError("Could not load quiz. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  const handleAnswer = (questionId, optionId) => {
    const key     = String(questionId);
    const optStr  = String(optionId);
    setAnswers(prev => ({ ...prev, [key]: optStr }));

    // Restore "from profile" badge if user goes back to the original pre-filled option;
    // remove it only if they picked something different.
    setPrefilledKeys(prev => {
      const s = new Set(prev);
      if (optStr === originalPrefilled.current[key]) {
        s.add(key);
      } else {
        s.delete(key);
      }
      return s;
    });
  };

  const answered       = questions.filter(q => answers[String(q.question_id)] !== undefined).length;
  const allAnswered    = questions.length > 0 && answered === questions.length;
  const progress       = questions.length > 0 ? Math.round((answered / questions.length) * 100) : 0;
  const prefilledCount = prefilledKeys.size;

  const handleSubmit = async () => {
    if (!allAnswered) { addToast("Please answer all questions before submitting.", "error"); return; }
    const userId = localStorage.getItem("userId");
    if (!userId)  { addToast("You must be logged in to take the quiz.", "error"); return; }
    setSubmitting(true);
    try {
      const result = await sendMessage("request.quiz.submit", {
        user_id: userId,
        answers: Object.values(answers).map(Number),
      });
      if (result?.success) {
        localStorage.setItem("quizMatchedDogIds", JSON.stringify(result.matched_dog_ids || []));
        localStorage.setItem("quizAnswers", JSON.stringify(answers));
        localStorage.setItem("quizCompleted", "true");
        addToast("Quiz submitted! Here are your matches.", "success");
        navigate("/quiz-results");
      } else {
        addToast(result?.error || "Quiz submission failed.", "error");
      }
    } catch {
      addToast("Network error. Could not submit quiz.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRetake = () => {
    localStorage.removeItem("quizCompleted");
    localStorage.removeItem("quizAnswers");
    localStorage.removeItem("quizMatchedDogIds");
    hasFetched.current = false;
    setAlreadyCompleted(false);
    loadQuestions();
  };

  if (alreadyCompleted) {
    return (
      <div className="app-page is-narrow">
        <header><h1 className="app-title">Compatibility Quiz</h1></header>
        <div className="app-card app-empty">
          <PawPrint size={48} strokeWidth={1.5} aria-hidden="true" />
          <h2>You've already taken the quiz</h2>
          <p>Your matches are saved. View them, or start again.</p>
          <div className="app-actions" style={{ justifyContent: "center" }}>
            <button className="btn btn-primary" onClick={() => navigate("/quiz-results")}>View my matches</button>
            <button className="btn btn-secondary" onClick={handleRetake}>Take it again</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="app-page is-narrow app-quiz">
      <header>
        <h1 className="app-title">Compatibility Quiz</h1>
        <p className="app-lead">{loading ? "Loading questions..." : `Answer all ${questions.length} questions to find your match.`}</p>
      </header>

      {!loading && !error && (
        <p className="app-muted">
          {hasProfile && prefilledCount > 0
            ? <>{prefilledCount} answer{prefilledCount !== 1 ? "s" : ""} filled in from your profile. Check them, or <Link to="/profile">edit your profile</Link>.</>
            : !hasProfile && <><Link to="/profile">Complete your profile</Link> to have answers filled in next time.</>}
        </p>
      )}

      {!loading && !error && questions.length > 0 && (
        <div className="app-card app-quiz-progress">
          <p className="app-muted">{answered} of {questions.length} answered</p>
          <progress className="app-meter" max="100" value={progress} aria-label="Quiz progress" />
        </div>
      )}

      {loading && <div className="app-stack">{[1, 2, 3].map(i => <div key={i} className="app-skeleton" />)}</div>}

      {!loading && error && (
        <div className="app-card app-empty">
          <Puzzle size={48} strokeWidth={1.5} aria-hidden="true" />
          <h2>Quiz unavailable</h2>
          <p>{error}</p>
          <button className="btn btn-primary" onClick={() => { hasFetched.current = false; loadQuestions(); }}>Try again</button>
        </div>
      )}

      {!loading && !error && (
        <>
          <div className="app-stack">
            {questions.map((question, index) => {
              const qKey = String(question.question_id);
              return (
                <fieldset key={question.question_id}>
                  <legend>{index + 1}. {displayQuestion(question.question_text)}</legend>
                  <div>
                    {prefilledKeys.has(qKey) && <span className="app-muted">From your profile</span>}
                    {(question.options || []).map(option => (
                      <label key={option.option_id} className="app-check">
                        <input type="radio" name={`q${qKey}`} checked={answers[qKey] === String(option.option_id)}
                          onChange={() => handleAnswer(question.question_id, option.option_id)} />
                        {displayOption(option.option_text)}
                      </label>
                    ))}
                  </div>
                </fieldset>
              );
            })}
          </div>

          <button className="btn btn-primary btn-lg" onClick={handleSubmit} disabled={!allAnswered || submitting}>
            {submitting ? "Finding your matches..." : allAnswered ? "Find my matches" : `Answer all questions to continue (${answered}/${questions.length})`}
          </button>
        </>
      )}
    </div>
  );
}
