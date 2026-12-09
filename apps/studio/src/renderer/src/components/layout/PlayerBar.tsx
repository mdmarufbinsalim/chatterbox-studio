import { Download, Pause, Play, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { audioUrl } from '../../lib/audio'
import { errorMessage, formatTime } from '../../lib/format'
import { useStudio } from '../../store'
import { iconBtn, playBtn, truncate } from '../ui'

export function PlayerBar() {
  const { nowPlaying, play, toast } = useStudio()
  const audio = useRef<HTMLAudioElement>(null)
  const [src, setSrc] = useState<string | null>(null)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)

  useEffect(() => {
    let cancelled = false
    setSrc(null)
    setTime(0)
    setDuration(0)
    if (!nowPlaying) return
    audioUrl(nowPlaying.kind, nowPlaying.id)
      .then((url) => !cancelled && setSrc(url))
      .catch((e) => toast(`Could not open audio: ${errorMessage(e)}`, 'error'))
    return () => {
      cancelled = true
    }
  }, [nowPlaying, toast])

  useEffect(() => {
    if (src && audio.current) audio.current.play().catch(() => undefined)
  }, [src])

  if (!nowPlaying) return null

  const toggle = () => {
    const el = audio.current
    if (!el) return
    if (el.paused) el.play().catch(() => undefined)
    else el.pause()
  }

  const save = async () => {
    if (nowPlaying.kind !== 'history') return
    const path = await window.studio.saveAudio(nowPlaying.id, nowPlaying.title.slice(0, 40))
    if (path) toast(`Saved to ${path}`)
  }

  return (
    <footer className="flex items-center gap-2.5 border-t border-line bg-surface px-3 py-2.5 sm:gap-3.5 sm:px-4.5 md:col-start-2">
      <audio
        ref={audio}
        src={src ?? undefined}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
      />
      <button className={playBtn()} onClick={toggle} disabled={!src} aria-label={playing ? 'Pause' : 'Play'}>
        {playing ? <Pause size={18} /> : <Play size={18} />}
      </button>
      <div className="w-28 min-w-0 shrink sm:w-65">
        <div className={`font-[550] ${truncate}`}>{nowPlaying.title}</div>
        <div className="text-xs text-muted">{nowPlaying.subtitle}</div>
      </div>
      <div className="flex flex-1 items-center gap-2.5 [&>input]:m-0">
        <span className="hidden w-8.5 text-center text-xs text-muted tabular-nums sm:inline">{formatTime(time)}</span>
        <input
          type="range"
          min={0}
          max={duration || 0}
          step={0.01}
          value={time}
          style={{ ['--pct' as string]: `${duration ? (time / duration) * 100 : 0}%` }}
          onChange={(e) => {
            if (audio.current) audio.current.currentTime = Number(e.target.value)
          }}
        />
        <span className="hidden w-8.5 text-center text-xs text-muted tabular-nums sm:inline">{formatTime(duration)}</span>
      </div>
      {nowPlaying.kind === 'history' && (
        <button className={iconBtn()} onClick={save} title="Save as WAV">
          <Download size={17} />
        </button>
      )}
      <button className={iconBtn()} onClick={() => play(null)} title="Close player">
        <X size={17} />
      </button>
    </footer>
  )
}
