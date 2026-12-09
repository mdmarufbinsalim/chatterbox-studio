export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) seconds = 0
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}

export function formatGB(bytes: number): string {
  return `${(bytes / 1e9).toFixed(2)} GB`
}

export function timeAgo(unixSeconds: number): string {
  const diff = Date.now() / 1000 - unixSeconds
  if (diff < 60) return 'just now'
  if (diff < 3600) return `${Math.floor(diff / 60)} min ago`
  if (diff < 86400) return `${Math.floor(diff / 3600)} h ago`
  return new Date(unixSeconds * 1000).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

// Rough planning numbers from the CPU benchmark (i5-12400): seconds of compute per second of audio.
const SPEED = { turbo: 1.5, standard: 3.4 }
const CHARS_PER_AUDIO_SECOND = 15

export function estimateSeconds(chars: number, model: 'turbo' | 'standard'): number {
  return (chars / CHARS_PER_AUDIO_SECOND) * SPEED[model]
}

export function errorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err)
  // Electron prefixes IPC errors with "Error invoking remote method '...': Error: "
  return raw.replace(/^Error invoking remote method '[^']+': (Error: )?/, '')
}
