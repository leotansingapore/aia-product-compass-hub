import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Transcripts are tactiq/YouTube exports shown as plain text: drop the leading "# ..." export header and decode entities (&quot;).
const ENTITIES: Record<string, string> = { '&quot;': '"', '&#39;': "'", '&#039;': "'", '&apos;': "'", '&lt;': '<', '&gt;': '>', '&nbsp;': ' ', '&amp;': '&' }
export function cleanTranscript(text: string): string {
  return text.replace(/^(?:#[^\n]*\n)+\s*/, '').replace(/&(?:quot|#0?39|apos|lt|gt|nbsp|amp);/g, (m) => ENTITIES[m])
}
