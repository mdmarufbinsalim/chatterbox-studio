import { Download, History as HistoryIcon, Pause, Play, Search, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { HistoryItem } from '../../../shared/types'
import { forgetAudio } from '../lib/audio'
import { errorMessage, formatTime, timeAgo } from '../lib/format'
import { cx, EmptyState, iconBtn, input, PageHead, playBtn, truncate } from '../components/ui'
import { useStudio } from '../store'

export function HistoryPage() {
  const { history, nowPlaying, play, refreshHistory, toast } = useStudio()
  const [query, setQuery] = useState('')

  const items = useMemo(() => {
    const q = query.trim().toLowerCase()
    return q ? history.filter((h) => h.text.toLowerCase().includes(q) || h.voice_name.toLowerCase().includes(q)) : history
  }, [history, query])

  async function remove(h: HistoryItem) {
    try {
      await window.studio.call('history.delete', { id: h.id })
      forgetAudio('history', h.id)
      if (nowPlaying?.id === h.id) play(null)
      await refreshHistory()
    } catch (e) {
      toast(errorMessage(e), 'error')
    }
  }

  async function save(h: HistoryItem) {
    const path = await window.studio.saveAudio(h.id, h.text.slice(0, 40))
    if (path) toast(`Saved to ${path}`)
  }

  return (
    <div className="max-w-275 px-4 pt-5 pb-10 sm:px-8 sm:pt-7">
      <PageHead title="History" subtitle="Everything you've generated, stored on this computer.">
        <div className="relative w-full sm:w-70">
          <Search size={15} className="absolute top-2.75 left-2.75 text-muted" />
          <input
            className={cx(input, 'pl-8.25')}
            placeholder="Search text or voice"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </PageHead>

      {items.length === 0 ? (
        <EmptyState
          icon={<HistoryIcon size={26} />}
          title={history.length ? 'No matches' : 'Nothing generated yet'}
          text={history.length ? 'Try another search.' : 'Generated speech will show up here.'}
        />
      ) : (
        <div className="flex flex-col overflow-hidden rounded-xl border border-line bg-surface">
          {items.map((h) => {
            const active = nowPlaying?.kind === 'history' && nowPlaying.id === h.id
            return (
              <div
                key={h.id}
                className={cx(
                  'flex items-center gap-3 border-t border-line px-3.5 py-3 first:border-t-0 hover:bg-surface-2',
                  active && 'bg-surface-2'
                )}
              >
                <button
                  className={playBtn(true)}
                  aria-label={active ? 'Playing' : 'Play'}
                  onClick={() => play({ kind: 'history', id: h.id, title: h.text, subtitle: `${h.voice_name} · ${timeAgo(h.created)}` })}
                >
                  {active ? <Pause size={15} /> : <Play size={15} />}
                </button>
                <div className="min-w-0 flex-1">
                  <div className={cx(truncate, 'mb-0.5')}>{h.text}</div>
                  <div className="text-small text-muted">
                    {h.voice_name} · {h.model === 'turbo' ? 'Turbo' : 'Standard'} · {formatTime(h.audio_seconds)} audio ·
                    made in {Math.round(h.generate_seconds)} s · {timeAgo(h.created)}
                  </div>
                </div>
                <button className={iconBtn()} title="Save as WAV" onClick={() => save(h)}>
                  <Download size={16} />
                </button>
                <button className={iconBtn({ danger: true })} title="Delete" onClick={() => remove(h)}>
                  <Trash2 size={16} />
                </button>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
