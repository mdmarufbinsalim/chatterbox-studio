import { Download, History as HistoryIcon, Pause, Play, Search, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { HistoryItem } from '../../../shared/types'
import { forgetAudio } from '../lib/audio'
import { errorMessage, formatTime, timeAgo } from '../lib/format'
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
    <div className="page">
      <header className="page-head row">
        <div>
          <h1>History</h1>
          <p className="muted">Everything you've generated, stored on this computer.</p>
        </div>
        <div className="search">
          <Search size={15} />
          <input className="input" placeholder="Search text or voice" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      </header>

      {items.length === 0 ? (
        <div className="empty">
          <HistoryIcon size={26} />
          <h3>{history.length ? 'No matches' : 'Nothing generated yet'}</h3>
          <p className="muted">{history.length ? 'Try another search.' : 'Generated speech will show up here.'}</p>
        </div>
      ) : (
        <div className="history-list">
          {items.map((h) => {
            const active = nowPlaying?.kind === 'history' && nowPlaying.id === h.id
            return (
              <div key={h.id} className={`history-row ${active ? 'active' : ''}`}>
                <button
                  className="play-btn small"
                  aria-label={active ? 'Playing' : 'Play'}
                  onClick={() => play({ kind: 'history', id: h.id, title: h.text, subtitle: `${h.voice_name} · ${timeAgo(h.created)}` })}
                >
                  {active ? <Pause size={15} /> : <Play size={15} />}
                </button>
                <div className="history-main">
                  <div className="history-text">{h.text}</div>
                  <div className="small muted">
                    {h.voice_name} · {h.model === 'turbo' ? 'Turbo' : 'Standard'} · {formatTime(h.audio_seconds)} audio ·
                    made in {Math.round(h.generate_seconds)} s · {timeAgo(h.created)}
                  </div>
                </div>
                <button className="icon-btn" title="Save as WAV" onClick={() => save(h)}>
                  <Download size={16} />
                </button>
                <button className="icon-btn danger" title="Delete" onClick={() => remove(h)}>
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
