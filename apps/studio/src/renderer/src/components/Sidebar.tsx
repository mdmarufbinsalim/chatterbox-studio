import { AudioLines, FolderOpen, History, Mic2 } from 'lucide-react'
import { useStudio, type Page } from '../store'
import { UpdateNotice } from './Updates'
import { ThemeSwitch } from './ThemeSwitch'

const NAV: { id: Page; label: string; icon: typeof AudioLines }[] = [
  { id: 'speech', label: 'Text to Speech', icon: AudioLines },
  { id: 'voices', label: 'Voices', icon: Mic2 },
  { id: 'history', label: 'History', icon: History }
]

export function Sidebar() {
  const { page, setPage, engine, status, jobs } = useStudio()
  const busy = jobs.length
  let dot = 'dot dot-wait'
  let label = 'Starting engine…'
  if (engine.phase === 'crashed') {
    dot = 'dot dot-err'
    label = 'Engine stopped'
  } else if (engine.phase === 'ready') {
    dot = 'dot dot-ok'
    label = status?.loading_model
      ? `Loading ${status.loading_model}…`
      : status?.loaded_model
        ? `${status.loaded_model === 'turbo' ? 'Turbo' : 'Standard'} ready · ${status.device.toUpperCase()}`
        : `Ready · ${status?.device.toUpperCase() ?? ''}`
  }

  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-mark">
          <AudioLines size={18} />
        </div>
        <div>
          <div className="brand-name">Chatterbox Studio</div>
          <div className="brand-sub">Offline voice generation</div>
        </div>
      </div>

      <nav className="nav">
        {NAV.map(({ id, label: text, icon: Icon }) => (
          <button key={id} className={`nav-item ${page === id ? 'active' : ''}`} onClick={() => setPage(id)}>
            <Icon size={17} />
            <span>{text}</span>
            {id === 'speech' && busy > 0 && <span className="nav-badge">{busy}</span>}
          </button>
        ))}
      </nav>

      <div className="sidebar-foot">
        <UpdateNotice />
        <div className="engine-status" title={status?.data_dir}>
          <span className={dot} />
          <span>{label}</span>
        </div>
        <button className="link-btn" onClick={() => window.studio.openDataFolder()}>
          <FolderOpen size={14} /> Open data folder
        </button>
        <ThemeSwitch />
      </div>
    </aside>
  )
}
