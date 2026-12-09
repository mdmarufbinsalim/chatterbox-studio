import { AudioLines, FolderOpen, History, Mic2 } from 'lucide-react'
import { useStudio, type Page } from '../../store'
import { ThemeSwitch } from './ThemeSwitch'
import { cx, linkBtn } from '../ui'
import { UpdateNotice } from '../updates/UpdateNotice'

const NAV: { id: Page; label: string; icon: typeof AudioLines }[] = [
  { id: 'speech', label: 'Text to Speech', icon: AudioLines },
  { id: 'voices', label: 'Voices', icon: Mic2 },
  { id: 'history', label: 'History', icon: History }
]

interface Props {
  /** Narrow windows only: whether the slide-in drawer is showing. */
  open: boolean
  onClose: () => void
}

/** App navigation. A fixed column on wide windows, a slide-in drawer on narrow ones. */
export function Sidebar({ open, onClose }: Props) {
  const { page, setPage, engine, status, jobs } = useStudio()
  const busy = jobs.length
  let dot = 'bg-warn'
  let label = 'Starting engine…'
  if (engine.phase === 'crashed') {
    dot = 'bg-danger'
    label = 'Engine stopped'
  } else if (engine.phase === 'ready') {
    dot = 'bg-ok'
    label = status?.loading_model
      ? `Loading ${status.loading_model}…`
      : status?.loaded_model
        ? `${status.loaded_model === 'turbo' ? 'Turbo' : 'Standard'} ready · ${status.device.toUpperCase()}`
        : `Ready · ${status?.device.toUpperCase() ?? ''}`
  }

  return (
    <>
      {open && <div className="fixed inset-0 z-40 bg-black/30 md:hidden" onClick={onClose} />}
      <aside
        className={cx(
          'fixed inset-y-0 left-0 z-50 flex w-62 flex-col gap-1.5 border-r border-line bg-surface px-3 py-4 transition-transform duration-200',
          'md:static md:z-auto md:row-span-2 md:w-auto md:translate-x-0 md:transition-none',
          open ? 'translate-x-0 shadow-pop md:shadow-none' : '-translate-x-full'
        )}
      >
      <div className="flex items-center gap-2.5 px-2 pt-1 pb-4.5">
        <div className="grid size-8 place-items-center rounded-[9px] bg-brand text-white">
          <AudioLines size={18} />
        </div>
        <div>
          <div className="font-[650]">Chatterbox Studio</div>
          <div className="text-fine text-muted">Offline voice generation</div>
        </div>
      </div>

      <nav className="flex flex-col gap-0.5">
        {NAV.map(({ id, label: text, icon: Icon }) => (
          <button
            key={id}
            className={cx(
              'flex items-center gap-2.5 rounded-lg px-2.5 py-2.25 text-left font-medium hover:bg-surface-2 hover:text-fg',
              page === id ? 'bg-surface-2 text-fg' : 'text-muted'
            )}
            onClick={() => {
              setPage(id)
              onClose()
            }}
          >
            <Icon size={17} />
            <span>{text}</span>
            {id === 'speech' && busy > 0 && (
              <span className="ml-auto min-w-5 rounded-[10px] bg-brand px-1.5 py-px text-center text-[11px] text-white">
                {busy}
              </span>
            )}
          </button>
        ))}
      </nav>

      <div className="mt-auto flex flex-col gap-2 border-t border-line px-2 pt-2.5">
        <UpdateNotice />
        <div className="flex items-center gap-2 text-small text-muted" title={status?.data_dir}>
          <span className={cx('size-2 flex-none rounded-full', dot)} />
          <span>{label}</span>
        </div>
        <button className={linkBtn} onClick={() => window.studio.openDataFolder()}>
          <FolderOpen size={14} /> Open data folder
        </button>
        <ThemeSwitch />
      </div>
      </aside>
    </>
  )
}
