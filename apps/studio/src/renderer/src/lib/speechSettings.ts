import type { ModelId } from '../../../shared/types'

/** Generation controls the user can reset; voice and model are kept on reset. */
export const SPEECH_DEFAULTS = { temperature: 0.8, top_p: 0.95, exaggeration: 0.5, cfg: 0.5, seed: 0 }

export type SpeechSettings = typeof SPEECH_DEFAULTS & { model: ModelId; voice_id: string | null }

export type SetSpeechSetting = <K extends keyof SpeechSettings>(key: K, value: SpeechSettings[K]) => void

const KEY = 'speech-settings-v1'

export function loadSpeechSettings(): SpeechSettings {
  const base: SpeechSettings = { ...SPEECH_DEFAULTS, model: 'turbo', voice_id: null }
  try {
    return { ...base, ...JSON.parse(localStorage.getItem(KEY) || '{}') }
  } catch {
    return base
  }
}

export function saveSpeechSettings(settings: SpeechSettings): void {
  localStorage.setItem(KEY, JSON.stringify(settings))
}
