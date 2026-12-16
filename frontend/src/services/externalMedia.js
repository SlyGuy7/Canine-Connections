// Decides how an image URL from the database (dog photos, shelter logos) may be loaded.
//
// Loading an image from another server sends the visitor's IP address to it. So:
//   - our own files load as they are;
//   - the photo hosts our importers use are fetched through our own server under /media/
//     (see docker/nginx.conf and infra/nginx/canine-connections.conf), so the browser never contacts them;
//   - anything else loads only after the visitor allows external media; until then null is
//     returned and the page shows its usual "no photo" placeholder.
import { hasConsent, noteBlockedContent } from "./consent"

// Host -> path under /media/. Keep in step with the nginx configs and vite.config.js.
export const PROXIED_HOSTS = {
  "cdn.rescuegroups.org": "rescuegroups",
  "cdn2.thedogapi.com": "thedogapi",
  "images.dog.ceo": "dogceo",
}

// The static demo (GitHub Pages) has no server to proxy through.
const PROXY_AVAILABLE = import.meta.env.VITE_DEMO !== "true"

export function mediaUrl(url) {
  if (!url || typeof url !== "string") return null
  const trimmed = url.trim()
  let parsed
  try { parsed = new URL(trimmed, window.location.href) } catch { return null }

  if (parsed.protocol === "data:" || parsed.protocol === "blob:") return trimmed
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null
  if (parsed.origin === window.location.origin) return trimmed

  const alias = PROXIED_HOSTS[parsed.hostname]
  if (alias && PROXY_AVAILABLE) {
    return `${import.meta.env.BASE_URL}media/${alias}${parsed.pathname}${parsed.search}`
  }
  if (hasConsent("media")) return trimmed

  noteBlockedContent()
  return null
}
