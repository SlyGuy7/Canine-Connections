// A dog photo that falls back to an icon when there is none or it fails to load.
import React, { useState } from "react";
import { Dog } from "lucide-react";
import { mediaUrl } from "../services/externalMedia";

export default function DogPhoto({ src: rawSrc, alt, className = "app-photo" }) {
  const [failed, setFailed] = useState(null);
  const src = mediaUrl(rawSrc);
  if (!src || failed === src) return <div className={className}><Dog size={48} strokeWidth={1.5} aria-hidden="true" /></div>;
  return <img className={className} src={src} alt={alt} onError={() => setFailed(src)} />;
}
