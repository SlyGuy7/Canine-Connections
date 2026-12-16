// Asks before anything is loaded from a third-party server (GDPR / ePrivacy).
// It appears when a page held back an external photo and the visitor has not chosen yet,
// or when the visitor opens "Privacy choices". Refusing is as easy as allowing.
import React, { useState } from "react"
import { closePrivacyChoices, hasConsent, setConsent, usePrivacyState } from "../services/consent"

export default function ConsentBanner() {
  const { consent, blockedSomething, choicesOpen } = usePrivacyState()
  const undecided = consent?.media === undefined
  if (!choicesOpen && !(blockedSomething && undecided)) return null
  return <ConsentPanel key={consent?.decided_at || "new"} detailed={choicesOpen} />
}

function ConsentPanel({ detailed }) {
  const [media, setMedia] = useState(hasConsent("media"))
  const [maps, setMaps] = useState(hasConsent("maps"))
  const privacyHref = `${import.meta.env.BASE_URL}privacy`

  return (
    <div className="s-consent" role="dialog" aria-modal="false" aria-labelledby="consent-title">
      <h2 id="consent-title" className="s-consent__title">Photos and maps from other websites</h2>
      <p className="s-consent__text">
        Some dog photos and shelter logos are stored by shelters and photo services outside Canine Connections,
        and the shelter map comes from OpenStreetMap. Loading them sends your IP address and browser details to
        those services. We only load them if you allow it. <a href={privacyHref}>Privacy policy</a>
      </p>
      {detailed && (
        <div className="s-consent__options">
          <label><input type="checkbox" checked={media} onChange={e => setMedia(e.target.checked)} /> Photos and logos hosted elsewhere</label>
          <label><input type="checkbox" checked={maps} onChange={e => setMaps(e.target.checked)} /> Shelter map and place search (OpenStreetMap)</label>
        </div>
      )}
      <div className="s-consent__actions">
        <button type="button" className="btn btn-secondary" onClick={() => setConsent({ media: false, maps: false })}>Keep them off</button>
        {detailed && <button type="button" className="btn btn-secondary" onClick={() => setConsent({ media, maps })}>Save choices</button>}
        <button type="button" className="btn btn-primary" onClick={() => setConsent({ media: true, maps: true })}>Allow</button>
        {detailed && <button type="button" className="s-consent__close" onClick={closePrivacyChoices} aria-label="Close">×</button>}
      </div>
    </div>
  )
}
