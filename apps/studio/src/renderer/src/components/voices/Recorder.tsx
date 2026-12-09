import { Mic, Square } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { formatTime } from '../../lib/format'
import { MIN_VOICE_SECONDS as MIN_SECONDS } from '../../lib/voice'
import { cx } from '../ui'

export function Recorder({ onDone, onError }: { onDone: (b: Blob) => void; onError: (m: string) => void }) {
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
    <div className="mt-3.5 flex items-center gap-4 rounded-xl bg-surface-2 p-4.5">
      <button
        className={cx(
          'grid size-14 flex-none place-items-center rounded-full bg-danger text-white',
          recording && 'animate-pulse-ring'
        )}
        onClick={recording ? stop : start}
      >
        {recording ? <Square size={20} /> : <Mic size={22} />}
      </button>
      <div>
        <div className="text-[22px] font-[650] tabular-nums">{formatTime(seconds)}</div>
        <div className="text-small text-muted">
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
