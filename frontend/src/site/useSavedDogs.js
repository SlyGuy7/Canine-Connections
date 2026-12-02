// Saved-dog state shared by every dog card (homepage, browse).
// Same behaviour the browse page always had: update localStorage and the heart at once,
// then tell the backend in the background so the change follows the user to other devices.
import { useCallback, useState } from "react"
import { sendMessage } from "../services/messaging"
import { hasUserSession } from "../services/auth"
import { useToast } from "../context/toast"
import { useAuthModal } from "./authModal"

function readSaved() {
  try { return JSON.parse(localStorage.getItem("savedDogs") || "[]") } catch { return [] }
}

export function useSavedDogs() {
  const { openAuth } = useAuthModal()
  const { addToast } = useToast()
  const [savedIds, setSavedIds] = useState(() => new Set(readSaved().map(d => d.dog_id)))

  const toggleSave = useCallback((dog) => {
    if (!hasUserSession()) { openAuth("register"); return }
    const userId = parseInt(localStorage.getItem("userId") || "0")
    const saved = readSaved()
    const isSaved = saved.some(d => d.dog_id === dog.dog_id)
    const updated = isSaved ? saved.filter(d => d.dog_id !== dog.dog_id) : [...saved, dog]
    if (isSaved) {
      addToast(`${dog.name} removed from saved dogs.`, "success")
      if (userId) sendMessage("request.saved_dogs.remove", { user_id: userId, dog_id: dog.dog_id }).catch(() => {})
    } else {
      addToast(`${dog.name} saved.`, "success")
      if (userId) sendMessage("request.saved_dogs.add", { user_id: userId, dog_id: dog.dog_id }).catch(() => {})
    }
    localStorage.setItem("savedDogs", JSON.stringify(updated))
    setSavedIds(new Set(updated.map(d => d.dog_id)))
  }, [openAuth, addToast])

  return { savedIds, toggleSave }
}
