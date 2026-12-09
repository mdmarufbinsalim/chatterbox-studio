import { Loader2, Mic, Upload } from 'lucide-react'
import { useEffect, useState } from 'react'
import { errorMessage } from '../../lib/format'
import { MIN_VOICE_SECONDS as MIN_SECONDS } from '../../lib/voice'
import { toWav } from '../../lib/wav'
import { useStudio } from '../../store'
import { btn, field, fieldLabel, input, linkBtn, Modal, ModalFoot, Segment, Segmented } from '../ui'
import { DropZone } from './DropZone'
import { Recorder } from './Recorder'

type Clip = { wav: ArrayBuffer; seconds: number; url: string; label: string }

/** Upload or record a reference clip, name it, confirm consent, and save it as a voice. */
export function AddVoiceDialog({ onClose }: { onClose: () => void }) {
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
    <Modal title="Add a voice" titleId="add-voice-title" onClose={onClose} closeDisabled={busy}>
      <Segmented>
        <Segment active={tab === 'upload'} onClick={() => setTab('upload')}>
          <Upload size={14} /> Upload file
        </Segment>
        <Segment active={tab === 'record'} onClick={() => setTab('record')}>
          <Mic size={14} /> Record
        </Segment>
      </Segmented>

      {clip ? (
        <div className="mt-3.5 flex flex-col gap-1.5 [&>audio]:w-full">
          <audio controls src={clip.url} />
          <div className="text-small text-muted">
            {clip.label} · {clip.seconds.toFixed(1)} s{' '}
            <button className={linkBtn} onClick={() => setClip(null)}>
              Replace
            </button>
          </div>
        </div>
      ) : tab === 'upload' ? (
        <DropZone onFile={(f) => loadClip(f, f.name)} />
      ) : (
        <Recorder onDone={(b) => loadClip(b, 'Recording')} onError={setError} />
      )}

      <label className={field}>
        <span className={fieldLabel}>Name</span>
        <input className={input} value={name} maxLength={60} placeholder="e.g. Warm narrator" onChange={(e) => setName(e.target.value)} />
      </label>
      <label className={field}>
        <span className={fieldLabel}>Description (optional)</span>
        <input
          className={input}
          value={description}
          maxLength={200}
          placeholder="e.g. calm, mid-pitch, British English"
          onChange={(e) => setDescription(e.target.value)}
        />
      </label>

      <label className="mt-4 flex items-start gap-2.5 rounded-[10px] bg-surface-2 p-3 text-ui leading-[1.45] [&>input]:mt-0.75">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        <span>
          This is my voice, or I have the speaker's permission to clone it. I won't use it to impersonate or deceive
          anyone.
        </span>
      </label>

      {error && <p className="my-1 text-ui text-danger">{error}</p>}

      <ModalFoot>
        <button className={btn('ghost')} onClick={onClose} disabled={busy}>
          Cancel
        </button>
        <button className={btn()} disabled={!clip || !name.trim() || !consent || busy} onClick={save}>
          {busy && <Loader2 className="animate-spin" size={16} />} Save voice
        </button>
      </ModalFoot>
    </Modal>
  )
}
