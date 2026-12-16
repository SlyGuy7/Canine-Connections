// Remembers which optional third-party content the visitor has allowed (GDPR / ePrivacy).
// Nothing here is sent to a server: the choice is kept in this browser only.
//
// Categories:
//   media — photos and logos hosted by shelters or photo services we do not proxy
//   maps  — the shelter map (OpenStreetMap tiles) and place search (OpenStreetMap Nominatim)
// A category that was never chosen counts as refused.
import { useSyncExternalStore } from "react"

const STORAGE_KEY = "privacy_consent_v1"
const listeners = new Set()

function read() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || null } catch { return null }
}

let consent = read()
let blockedSomething = false   // a third-party image was held back on this page view
let choicesOpen = false        // the visitor reopened the privacy choices

function notify() {
  listeners.forEach(fn => fn())
}

function subscribe(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function hasConsent(category) {
  return consent?.[category] === true
}

export function setConsent(changes) {
  consent = { ...(consent || {}), ...changes, decided_at: new Date().toISOString() }
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(consent)) } catch { /* storage disabled: choice lasts for this visit */ }
  choicesOpen = false
  notify()
}

// Called while rendering, so listeners are told after React finishes the current render.
export function noteBlockedContent() {
  if (blockedSomething) return
  blockedSomething = true
  queueMicrotask(notify)
}

export function openPrivacyChoices() {
  choicesOpen = true
  notify()
}

export function closePrivacyChoices() {
  choicesOpen = false
  notify()
}

// Snapshot for React. A new object is created only when something changed.
let snapshot = null
function getSnapshot() {
  const next = { consent, blockedSomething, choicesOpen }
  if (!snapshot || snapshot.consent !== next.consent || snapshot.blockedSomething !== next.blockedSomething || snapshot.choicesOpen !== next.choicesOpen) {
    snapshot = next
  }
  return snapshot
}

export function usePrivacyState() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

// For tests.
export function resetConsentForTests() {
  consent = null
  blockedSomething = false
  choicesOpen = false
  snapshot = null
  try { localStorage.removeItem(STORAGE_KEY) } catch { /* ignore */ }
}
