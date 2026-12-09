import { Loader2, Play, SlidersHorizontal } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { GenerateParams, Job } from '../../../shared/types'
import { AdvancedPanel } from '../components/speech/AdvancedPanel'
import { JobQueue } from '../components/speech/JobQueue'
import { ScriptEditor } from '../components/speech/ScriptEditor'
import { btn, card, cx } from '../components/ui'
import { errorMessage, estimateSeconds } from '../lib/format'
import {
  DEFAULT_VOICE_ID,
  loadSpeechSettings,
  saveSpeechSettings,
  SPEECH_DEFAULTS,
  type SetSpeechSetting,
  type SpeechSettings
} from '../lib/speechSettings'
import { useStudio } from '../store'

const MAX_CHARS = 20000
const TAG_RE = /\[[a-z ]+\]/
const ADVANCED_KEY = 'speech-advanced-open'

export function SpeechPage() {
  const { status, voices, jobs, models, trackJob, toast } = useStudio()
  const [text, setText] = useState(() => localStorage.getItem('speech-draft') ?? '')
  const [settings, setSettings] = useState<SpeechSettings>(loadSpeechSettings)
  const [advanced, setAdvanced] = useState(() => localStorage.getItem(ADVANCED_KEY) === '1')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => localStorage.setItem('speech-draft', text), [text])
  useEffect(() => saveSpeechSettings(settings), [settings])
  useEffect(() => localStorage.setItem(ADVANCED_KEY, advanced ? '1' : '0'), [advanced])

  // A selected voice that was deleted falls back to the default voice.
  useEffect(() => {
    if (voices.length && !voices.some((v) => v.id === settings.voice_id)) {
      setSettings((s) => ({ ...s, voice_id: DEFAULT_VOICE_ID }))
    }
  }, [voices, settings.voice_id])

  const set: SetSpeechSetting = (key, value) => setSettings((s) => ({ ...s, [key]: value }))
  const isTurbo = settings.model === 'turbo'
  const standardModel = models.find((m) => m.id === 'standard')
  const standardBlocked = !isTurbo && !!standardModel && !standardModel.installed
  const voiceName = voices.find((v) => v.id === settings.voice_id)?.name ?? 'Ryan'
  const tags = status?.tags ?? []
  const chars = text.trim().length
  const estimate = estimateSeconds(chars, settings.model)
  const tagsIgnored = !isTurbo && TAG_RE.test(text)

  async function generate() {
    if (!chars || submitting || standardBlocked) return
    setSubmitting(true)
    try {
      const params: GenerateParams = { text, ...settings }
      const job = await window.studio.call<Job>('generate', params as unknown as Record<string, unknown>)
      trackJob(job)
      if (job.warning) toast(job.warning)
    } catch (e) {
      toast(errorMessage(e), 'error')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-full">
      <section className="flex min-w-0 flex-1 flex-col gap-4 px-4 pt-5 pb-10 sm:px-8 sm:pt-7">
        <header className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1>Text to Speech</h1>
            <p className="mt-1.5 text-muted">Write a script, pick a voice, and generate. Everything runs on this computer.</p>
          </div>
          <button
            className={btn(advanced ? 'selected' : 'secondary', 'md', 'max-w-[55%] shrink-0')}
            onClick={() => setAdvanced((o) => !o)}
            aria-expanded={advanced}
            title="Advanced: voice, model and generation settings"
          >
            <SlidersHorizontal size={16} />
            <span className="hidden truncate sm:inline">
              {voiceName} · {isTurbo ? 'Turbo' : 'Standard'}
            </span>
          </button>
        </header>

        <div className={cx(card, 'flex min-h-105 flex-col')}>
          <ScriptEditor
            value={text}
            onChange={setText}
            onSubmit={generate}
            maxLength={MAX_CHARS}
            tags={tags}
            tagsEnabled={isTurbo}
            onEnableTags={() => set('model', 'turbo')}
          />

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4.5 py-3">
            <div className="text-small text-muted">
              {chars.toLocaleString()} / {MAX_CHARS.toLocaleString()} characters
              {chars > 0 && <> · about {formatEstimate(estimate)} to generate</>}
              {tagsIgnored && <span className="text-warn"> · tags will be read aloud by Standard</span>}
              {!chars && isTurbo && <> · type / for expressions</>}
              {standardBlocked && <span className="text-warn"> · download Standard in Advanced first</span>}
            </div>
            <div className="ml-auto flex gap-2">
              {text && (
                <button className={btn('ghost')} onClick={() => setText('')}>
                  Clear
                </button>
              )}
              <button
                className={btn()}
                disabled={!chars || submitting || standardBlocked}
                onClick={generate}
                title="Ctrl+Enter"
              >
                {submitting ? <Loader2 className="animate-spin" size={16} /> : <Play size={16} />}
                Generate speech
              </button>
            </div>
          </div>
        </div>

        <JobQueue jobs={jobs} voices={voices} />
      </section>

      {advanced && (
        <>
          {/* Narrow windows: the panel slides over the page with a backdrop. Wide: it docks on the right. */}
          <div className="fixed inset-0 z-30 bg-black/30 lg:hidden" onClick={() => setAdvanced(false)} />
          <aside
            className={cx(
              'fixed inset-y-0 right-0 z-40 w-[min(340px,100vw)] overflow-y-auto border-l border-line bg-surface px-4.5 pt-5 pb-10 shadow-pop',
              'lg:static lg:z-auto lg:w-80 lg:flex-none lg:shadow-none'
            )}
          >
            <AdvancedPanel
              settings={settings}
              set={set}
              onReset={() => setSettings((s) => ({ ...s, ...SPEECH_DEFAULTS }))}
              onClose={() => setAdvanced(false)}
            />
          </aside>
        </>
      )}
    </div>
  )
}

function formatEstimate(seconds: number): string {
  if (seconds < 60) return `${Math.max(1, Math.round(seconds))} s`
  return `${Math.round(seconds / 60)} min`
}
