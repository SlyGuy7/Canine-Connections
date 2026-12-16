// Age check for sign-up (COPPA). The site is not for children under 13, so the sign-up
// form asks for a date of birth without saying what the cut-off is, and refuses under-13s.
// The date of birth is only checked; it is not stored.
export const MINIMUM_AGE = 13

const BLOCK_KEY = "signup_age_block"

// Whole years between an ISO date (YYYY-MM-DD) and today; null if the date is not valid.
export function ageFrom(dateOfBirth, today = new Date()) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateOfBirth || "")
  if (!match) return null
  const [year, month, day] = match.slice(1).map(Number)
  const birth = new Date(Date.UTC(year, month - 1, day))
  if (birth.getUTCFullYear() !== year || birth.getUTCMonth() !== month - 1 || birth.getUTCDate() !== day) return null
  let age = today.getFullYear() - year
  if (today.getMonth() + 1 < month || (today.getMonth() + 1 === month && today.getDate() < day)) age -= 1
  return age >= 0 && age < 130 ? age : null
}

// Once a visitor has been turned away, remember it in this browser so that going back and
// entering a different date does not get round the check.
export function isSignupBlocked() {
  try { return localStorage.getItem(BLOCK_KEY) === "1" } catch { return false }
}

export function blockSignup() {
  try { localStorage.setItem(BLOCK_KEY, "1") } catch { /* storage disabled: the backend still refuses */ }
}
