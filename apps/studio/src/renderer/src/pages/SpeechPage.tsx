import { ChevronDown, Dices, Download, Loader2, Play, RotateCcw, Sparkles, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { GenerateParams, Job, ModelId, Voice } from '../../../shared/types'
import { Slider } from '../components/Slider'
import { errorMessage, estimateSeconds, formatGB } from '../lib/format'
import { useStudio } from '../store'

const MAX_CHARS = 20000
const DEFAULTS = { temperature: 0.8, top_p: 0.95, exaggeration: 0.5, cfg: 0.5, seed: 0 }
const TAG_RE = /\[[a-z ]+\]/
const SETTINGS_KEY = 'speech-settings-v1'

type Settings = typeof DEFAULTS & { model: ModelId; voice_id: string | null }

function loadSettings(): Settings {
  try {
    return { ...DEFAULTS, model: 'turbo', voice_id: null, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') }
  } catch {
    return { ...DEFAULTS, model: 'turbo', voice_id: null }
  }
}

export function SpeechPage() {
  const { status, voices, jobs, models, trackJob, toast, refreshModels } = useStudio()
  const [text, setText] = useState(() => localStorage.getItem('speech-draft') ?? '')
  const [settings, setSettings] = useState<Settings>(loadSettings)
  const [submitting, setSubmitting] = useState(false)
  const editor = useRef<HTMLTextAreaElement>(null)

  useEffect(() => localStorage.setItem('speech-draft', text), [text])
  useEffect(() => localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)), [settings])

  // Forget a selected voice that was deleted.
  useEffect(() => {
    if (settings.voice_id && voices.length && !voices.some((v) => v.id === settings.voice_id)) {
      setSettings((s) => ({ ...s, voice_id: null }))
    }
  }, [voices, settings.voice_id])

  const set = <K extends keyof Settings>(key: K, value: Settings[K]) => setSettings((s) => ({ ...s, [key]: value }))
  const isTurbo = settings.model === 'turbo'
  const standardModel = models.find((m) => m.id === 'standard')
  const tags = status?.tags ?? []
  const chars = text.trim().length
  const estimate = estimateSeconds(chars, settings.model)
  const tagsIgnored = !isTurbo && TAG_RE.test(text)

  function insertTag(tag: string) {
    const el = editor.current
    if (!el) return
    const start = el.selectionStart
    const end = el.selectionEnd
    const before = text.slice(0, start)
    const pad = before && !before.endsWith(' ') ? ' ' : ''
    const next = `${before}${pad}${tag} ${text.slice(end)}`
    setText(next)
    requestAnimationFrame(() => {
      el.focus()
      const pos = start + pad.length + tag.length + 1
      el.setSelectionRange(pos, pos)
    })
  }

  async function generate() {
    if (!chars || submitting) return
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

  async function downloadStandard() {
    try {
      await window.studio.call('models.download', { model: 'standard' })
      await refreshModels()
    } catch (e) {
      toast(errorMessage(e), 'error')
    }
  }

  const standardBlocked = !isTurbo && standardModel && !standardModel.installed

  return (
    <div className="speech">
      <section className="editor-col">
        <header className="page-head">
          <h1>Text to Speech</h1>
          <p className="muted">Write a script, pick a voice, and generate. Everything runs on this computer.</p>
        </header>

        <div className="editor-card">
          <textarea
            ref={editor}
            className="editor"
            value={text}
            maxLength={MAX_CHARS}
            placeholder={
              'Start typing here…\n\nTry an expressive line: "Wait, you did what? [gasp] No way. [laugh] Okay, tell me everything."'
            }
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) generate()
            }}
          />

          <div className={`tag-bar ${isTurbo ? '' : 'is-disabled'}`}>
            <span className="tag-bar-label">
              <Sparkles size={14} /> {isTurbo ? 'Insert expression' : 'Expressions need Turbo'}
            </span>
            <div className="tags">
              {tags.map((t) => (
                <button key={t} className="tag" disabled={!isTurbo} onClick={() => insertTag(t)}>
                  {t.slice(1, -1)}
                </button>
              ))}
            </div>
          </div>

          <div className="editor-foot">
            <div className="muted small">
              {chars.toLocaleString()} / {MAX_CHARS.toLocaleString()} characters
              {chars > 0 && <> · about {formatEstimate(estimate)} to generate</>}
              {tagsIgnored && <span className="warn-text"> · tags will be read aloud by Standard</span>}
            </div>
            <div className="editor-actions">
              {text && (
                <button className="btn btn-ghost" onClick={() => setText('')}>
                  Clear
                </button>
              )}
              <button
                className="btn btn-primary"
                disabled={!chars || submitting || !!standardBlocked}
                onClick={generate}
                title="Ctrl+Enter"
              >
                {submitting ? <Loader2 className="spin" size={16} /> : <Play size={16} />}
                Generate speech
              </button>
            </div>
          </div>
        </div>

        <JobQueue jobs={jobs} voices={voices} />
      </section>

      <aside className="settings-col">
        <div className="panel">
          <div className="panel-title">Voice</div>
          <VoicePicker voices={voices} value={settings.voice_id} onChange={(v) => set('voice_id', v)} />
        </div>

        <div className="panel">
          <div className="panel-title">Model</div>
          <div className="segmented">
            {(['turbo', 'standard'] as ModelId[]).map((m) => (
              <button key={m} className={settings.model === m ? 'active' : ''} onClick={() => set('model', m)}>
                {m === 'turbo' ? 'Turbo' : 'Standard'}
              </button>
            ))}
          </div>
          <p className="hint">
            {isTurbo
              ? 'Faster (about 1.5 s of compute per second of audio) and understands expression tags.'
              : 'Slower (about 3.4 s per second of audio). Adds exaggeration and pace controls. No tags.'}
          </p>
          {standardBlocked && standardModel && (
            <div className="inline-download">
              {standardModel.status === 'downloading' ? (
                <>
                  <div className="progress">
                    <div
                      className="progress-fill"
                      style={{ width: `${(standardModel.bytes_done / standardModel.bytes_total) * 100}%` }}
                    />
                  </div>
                  <span className="small muted">
                    Downloading {formatGB(standardModel.bytes_done)} of {formatGB(standardModel.bytes_total)}
                  </span>
                </>
              ) : (
                <button className="btn btn-secondary btn-block" onClick={downloadStandard}>
                  <Download size={15} /> Download Standard ({formatGB(standardModel.bytes_total)})
                </button>
              )}
            </div>
          )}
        </div>

        <div className="panel">
          <div className="panel-title-row">
            <span className="panel-title">Settings</span>
            <button className="link-btn" onClick={() => setSettings((s) => ({ ...s, ...DEFAULTS }))}>
              <RotateCcw size={13} /> Reset
            </button>
          </div>

          {!isTurbo && (
            <>
              <Slider
                label="Exaggeration"
                value={settings.exaggeration}
                min={0.25}
                max={2}
                step={0.05}
                left="Calm"
                right="Dramatic"
                onChange={(v) => set('exaggeration', v)}
              />
              <Slider
                label="Pace / guidance"
                value={settings.cfg}
                min={0.2}
                max={1}
                step={0.05}
                left="Faster, looser"
                right="Slower, closer"
                onChange={(v) => set('cfg', v)}
              />
            </>
          )}
          <Slider
            label="Variability"
            value={settings.temperature}
            min={0.05}
            max={2}
            step={0.05}
            left="Consistent"
            right="Varied"
            onChange={(v) => set('temperature', v)}
          />
          {isTurbo && (
            <Slider
              label="Top-p"
              value={settings.top_p}
              min={0.5}
              max={1}
              step={0.01}
              left="Safer"
              right="Wider"
              onChange={(v) => set('top_p', v)}
            />
          )}

          <div className="field">
            <span className="slider-label">Seed</span>
            <div className="seed-row">
              <input
                className="input"
                type="number"
                min={0}
                value={settings.seed || ''}
                placeholder="Random"
                onChange={(e) => set('seed', Math.max(0, Math.floor(Number(e.target.value) || 0)))}
              />
              <button
                className="icon-btn bordered"
                title="Pick a seed"
                onClick={() => set('seed', Math.floor(Math.random() * 1_000_000) + 1)}
              >
                <Dices size={16} />
              </button>
            </div>
            <div className="hint">Use the same seed to get the same take again.</div>
          </div>
        </div>
      </aside>
    </div>
  )
}

function formatEstimate(seconds: number): string {
  if (seconds < 60) return `${Math.max(1, Math.round(seconds))} s`
  return `${Math.round(seconds / 60)} min`
}

function VoicePicker({
  voices,
  value,
  onChange
}: {
  voices: Voice[]
  value: string | null
  onChange: (id: string | null) => void
}) {
  const { setPage } = useStudio()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const selected = voices.find((v) => v.id === value)

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false)
    }
    window.addEventListener('mousedown', close)
    return () => window.removeEventListener('mousedown', close)
  }, [open])

  const options = useMemo(
    () => [{ id: null as string | null, name: 'Default voice', description: 'Built into the model' }, ...voices],
    [voices]
  )

  return (
    <div className="voice-picker" ref={box}>
      <button className="voice-current" onClick={() => setOpen((o) => !o)}>
        <Avatar name={selected?.name ?? 'Default'} />
        <div className="voice-current-text">
          <div className="voice-name">{selected?.name ?? 'Default voice'}</div>
          <div className="small muted">{selected ? `${selected.duration.toFixed(0)} s reference` : 'Built into the model'}</div>
        </div>
        <ChevronDown size={16} />
      </button>
      {open && (
        <div className="voice-menu">
          {options.map((v) => (
            <button
              key={v.id ?? 'default'}
              className={`voice-option ${v.id === value ? 'active' : ''}`}
              onClick={() => {
                onChange(v.id)
                setOpen(false)
              }}
            >
              <Avatar name={v.name} />
              <div className="voice-current-text">
                <div className="voice-name">{v.name}</div>
                {v.description && <div className="small muted">{v.description}</div>}
              </div>
            </button>
          ))}
          <button
            className="voice-option add"
            onClick={() => {
              setOpen(false)
              setPage('voices')
            }}
          >
            + Add or clone a voice
          </button>
        </div>
      )}
    </div>
  )
}

export function Avatar({ name }: { name: string }) {
  let hash = 0
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) % 360
  return (
    <span className="avatar" style={{ background: `hsl(${hash} 65% 88%)`, color: `hsl(${hash} 45% 32%)` }}>
      {name.trim().charAt(0).toUpperCase() || '?'}
    </span>
  )
}

function JobQueue({ jobs, voices }: { jobs: Job[]; voices: Voice[] }) {
  const { toast } = useStudio()
  if (!jobs.length) return null
  const sorted = [...jobs].sort((a, b) => a.created - b.created)
  return (
    <div className="queue">
      <div className="panel-title">In progress</div>
      {sorted.map((job) => {
        const voice = voices.find((v) => v.id === job.voice_id)?.name ?? 'Default voice'
        const pct = job.total ? (job.done / job.total) * 100 : 0
        return (
          <div key={job.id} className="queue-item">
            <div className="queue-main">
              <div className="queue-text">{job.text}</div>
              <div className="small muted">
                {voice} · {job.model === 'turbo' ? 'Turbo' : 'Standard'} ·{' '}
                {job.status === 'queued'
                  ? job.ahead
                    ? `waiting (${job.ahead} ahead)`
                    : 'waiting'
                  : `part ${Math.min(job.done + 1, job.total)} of ${job.total}`}
              </div>
              {job.status === 'running' && (
                <div className="progress slim">
                  <div className={`progress-fill ${job.done === 0 ? 'indeterminate' : ''}`} style={{ width: `${Math.max(pct, 6)}%` }} />
                </div>
              )}
            </div>
            {job.status === 'running' ? (
              <Loader2 className="spin muted" size={16} />
            ) : (
              <button
                className="icon-btn"
                title="Cancel"
                onClick={() => window.studio.call('jobs.cancel', { id: job.id }).catch((e) => toast(errorMessage(e), 'error'))}
              >
                <X size={16} />
              </button>
            )}
          </div>
        )
      })}
    </div>
  )
}
