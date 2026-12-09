import { Check, Loader2, Mic, Pencil, Play, Plus, Square, Trash2, Upload, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { Voice } from '../../../shared/types'
import { forgetAudio } from '../lib/audio'
import { errorMessage, formatTime, timeAgo } from '../lib/format'
import { toWav } from '../lib/wav'
import { useStudio } from '../store'
import { Avatar } from './SpeechPage'

const MIN_SECONDS = 6 // the engine needs > 5 s after trimming silence

export function VoicesPage() {
  const { voices, play, refreshVoices, toast } = useStudio()
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<string | null>(null)
  const [name, setName] = useState('')

  async function remove(v: Voice) {
    if (!window.confirm(`Delete the voice "${v.name}"? Generated audio stays in History.`)) return
    try {
      await window.studio.call('voices.delete', { id: v.id })
      forgetAudio('voices', v.id)
      await refreshVoices()
    } catch (e) {
      toast(errorMessage(e), 'error')
    }
  }

  async function rename(v: Voice) {
    try {
      await window.studio.call('voices.update', { id: v.id, name })
      setEditing(null)
      await refreshVoices()
    } catch (e) {
      toast(errorMessage(e), 'error')
    }
  }

  return (
    <div className="page">
      <header className="page-head row">
        <div>
          <h1>Voices</h1>
          <p className="muted">Clone a voice from a 10 to 20 second clip of clean speech.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setAdding(true)}>
          <Plus size={16} /> Add voice
        </button>
      </header>

      {voices.length === 0 ? (
        <div className="empty">
          <Mic size={26} />
          <h3>No voices yet</h3>
          <p className="muted">Upload a recording or record yourself. You can always use the default voice.</p>
          <button className="btn btn-secondary" onClick={() => setAdding(true)}>
            <Plus size={16} /> Add your first voice
          </button>
        </div>
      ) : (
        <div className="voice-grid">
          {voices.map((v) => (
            <div key={v.id} className="voice-card">
              <div className="voice-card-top">
                <Avatar name={v.name} />
                {editing === v.id ? (
                  <form
                    className="rename"
                    onSubmit={(e) => {
                      e.preventDefault()
                      rename(v)
                    }}
                  >
                    <input className="input" value={name} autoFocus maxLength={60} onChange={(e) => setName(e.target.value)} />
                    <button className="icon-btn" type="submit" title="Save">
                      <Check size={16} />
                    </button>
                    <button className="icon-btn" type="button" title="Cancel" onClick={() => setEditing(null)}>
                      <X size={16} />
                    </button>
                  </form>
                ) : (
                  <div className="voice-card-text">
                    <div className="voice-name">{v.name}</div>
                    <div className="small muted">
                      {formatTime(v.duration)} reference · added {timeAgo(v.created)}
                    </div>
                  </div>
                )}
              </div>
              {v.description && <p className="small voice-desc">{v.description}</p>}
              <div className="voice-card-actions">
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => play({ kind: 'voices', id: v.id, title: v.name, subtitle: 'Reference clip' })}
                >
                  <Play size={14} /> Preview
                </button>
                <div className="spacer" />
                <button
                  className="icon-btn"
                  title="Rename"
                  onClick={() => {
                    setEditing(v.id)
                    setName(v.name)
                  }}
                >
                  <Pencil size={15} />
                </button>
                <button className="icon-btn danger" title="Delete" onClick={() => remove(v)}>
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {adding && <AddVoiceDialog onClose={() => setAdding(false)} />}
    </div>
  )
}

type Clip = { wav: ArrayBuffer; seconds: number; url: string; label: string }

function AddVoiceDialog({ onClose }: { onClose: () => void }) {
  const { refreshVoices, toast } = useStudio()
  const [tab, setTab] = useState<'upload' | 'record'>('upload')
  const [clip, setClip] = useState<Clip | null>(null)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [consent, setConsent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => () => {
    if (clip) URL.revokeObjectURL(clip.url)
  }, [clip])

  async function loadClip(blob: Blob, label: string) {
    setError(null)
    try {
      const { wav, seconds } = await toWav(blob)
      if (seconds < MIN_SECONDS) {
        setError(`That clip is ${seconds.toFixed(1)} s long. Use at least ${MIN_SECONDS} seconds of speech.`)
        return
      }
      const url = URL.createObjectURL(new Blob([wav], { type: 'audio/wav' }))
      setClip({ wav, seconds, url, label })
      if (!name) setName(label.replace(/\.[^.]+$/, '').slice(0, 60))
    } catch {
      setError('Could not read that file. Try WAV, MP3, FLAC, OGG or M4A.')
    }
  }

  async function save() {
    if (!clip) return
    setBusy(true)
    setError(null)
    try {
      await window.studio.addVoice({ wav: clip.wav, name: name.trim(), description: description.trim(), consent })
      await refreshVoices()
      toast(`Added voice "${name.trim()}"`)
      onClose()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="add-voice-title">
        <div className="modal-head">
          <h2 id="add-voice-title">Add a voice</h2>
          <button className="icon-btn" onClick={onClose} disabled={busy} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="segmented">
          <button className={tab === 'upload' ? 'active' : ''} onClick={() => setTab('upload')}>
            <Upload size={14} /> Upload file
          </button>
          <button className={tab === 'record' ? 'active' : ''} onClick={() => setTab('record')}>
            <Mic size={14} /> Record
          </button>
        </div>

        {clip ? (
          <div className="clip">
            <audio controls src={clip.url} />
            <div className="small muted">
              {clip.label} · {clip.seconds.toFixed(1)} s{' '}
              <button className="link-btn" onClick={() => setClip(null)}>
                Replace
              </button>
            </div>
          </div>
        ) : tab === 'upload' ? (
          <DropZone onFile={(f) => loadClip(f, f.name)} />
        ) : (
          <Recorder onDone={(b) => loadClip(b, 'Recording')} onError={setError} />
        )}

        <label className="field">
          <span className="slider-label">Name</span>
          <input className="input" value={name} maxLength={60} placeholder="e.g. Warm narrator" onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="field">
          <span className="slider-label">Description (optional)</span>
          <input
            className="input"
            value={description}
            maxLength={200}
            placeholder="e.g. calm, mid-pitch, British English"
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>

        <label className="consent">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span>
            This is my voice, or I have the speaker's permission to clone it. I won't use it to impersonate or deceive
            anyone.
          </span>
        </label>

        {error && <p className="error-text">{error}</p>}

        <div className="modal-foot">
          <button className="btn btn-ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button className="btn btn-primary" disabled={!clip || !name.trim() || !consent || busy} onClick={save}>
            {busy && <Loader2 className="spin" size={16} />} Save voice
          </button>
        </div>
      </div>
    </div>
  )
}

function DropZone({ onFile }: { onFile: (f: File) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  return (
    <div
      className={`dropzone ${over ? 'over' : ''}`}
      onClick={() => input.current?.click()}
      onDragOver={(e) => {
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        const f = e.dataTransfer.files[0]
        if (f) onFile(f)
      }}
    >
      <Upload size={22} />
      <div>
        <strong>Drop an audio file</strong> or click to browse
      </div>
      <div className="small muted">WAV, MP3, FLAC, OGG or M4A · 10 to 20 seconds of one person speaking</div>
      <input
        ref={input}
        type="file"
        accept="audio/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) onFile(f)
          e.target.value = ''
        }}
      />
    </div>
  )
}

function Recorder({ onDone, onError }: { onDone: (b: Blob) => void; onError: (m: string) => void }) {
  const [recording, setRecording] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const rec = useRef<MediaRecorder | null>(null)
  const timer = useRef<number | undefined>(undefined)

  useEffect(
    () => () => {
      window.clearInterval(timer.current)
      rec.current?.stream.getTracks().forEach((t) => t.stop())
    },
    []
  )

  async function start() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const chunks: Blob[] = []
      const r = new MediaRecorder(stream)
      r.ondataavailable = (e) => chunks.push(e.data)
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop())
        onDone(new Blob(chunks, { type: r.mimeType }))
      }
      r.start()
      rec.current = r
      setSeconds(0)
      setRecording(true)
      const t0 = Date.now()
      timer.current = window.setInterval(() => setSeconds((Date.now() - t0) / 1000), 200)
    } catch {
      onError('Could not use the microphone. Check that one is connected and allowed.')
    }
  }

  function stop() {
    window.clearInterval(timer.current)
    setRecording(false)
    rec.current?.stop()
  }

  return (
    <div className="recorder">
      <button className={`rec-btn ${recording ? 'on' : ''}`} onClick={recording ? stop : start}>
        {recording ? <Square size={20} /> : <Mic size={22} />}
      </button>
      <div>
        <div className="rec-time">{formatTime(seconds)}</div>
        <div className="small muted">
          {recording
            ? seconds < MIN_SECONDS
              ? `Keep going: at least ${MIN_SECONDS} s`
              : 'Good. Stop whenever you like (15 to 20 s is ideal).'
            : 'Read a few natural sentences in a quiet room.'}
        </div>
      </div>
    </div>
  )
}
