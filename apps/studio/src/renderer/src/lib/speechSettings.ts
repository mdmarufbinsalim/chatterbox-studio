import type { ModelId } from '../../../shared/types'

/** Generation controls the user can reset; voice and model are kept on reset. */
export const SPEECH_DEFAULTS = { temperature: 0.8, top_p: 0.95, exaggeration: 0.5, cfg: 0.5, seed: 0 }

/** Ryan, a built-in voice. The model's own built-in voice is not offered. */
export const DEFAULT_VOICE_ID = 'builtin-ryan'

export type SpeechSettings = typeof SPEECH_DEFAULTS & { model: ModelId; voice_id: string }

export type SetSpeechSetting = <K extends keyof SpeechSettings>(key: K, value: SpeechSettings[K]) => void

const KEY = 'speech-settings-v1'

export function loadSpeechSettings(): SpeechSettings {
  const base: SpeechSettings = { ...SPEECH_DEFAULTS, model: 'turbo', voice_id: DEFAULT_VOICE_ID }
  try {
    const saved = { ...base, ...JSON.parse(localStorage.getItem(KEY) || '{}') }
    // Older versions saved null for the model's own voice, which is no longer offered.
    return { ...saved, voice_id: saved.voice_id || DEFAULT_VOICE_ID }
  } catch {
    return base
  }
}

export function saveSpeechSettings(settings: SpeechSettings): void {
  localStorage.setItem(KEY, JSON.stringify(settings))
}
