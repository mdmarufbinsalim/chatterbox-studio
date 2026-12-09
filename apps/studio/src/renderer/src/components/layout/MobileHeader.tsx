import { AudioLines, Menu } from 'lucide-react'
import { iconBtn } from '../ui'

/** Top bar shown only on narrow windows, where the sidebar becomes a drawer. */
export function MobileHeader({ onMenu }: { onMenu: () => void }) {
  return (
    <header className="flex items-center gap-2.5 border-b border-line bg-surface px-3 py-2 md:hidden">
      <button className={iconBtn()} onClick={onMenu} aria-label="Open navigation">
        <Menu size={19} />
      </button>
      <div className="grid size-7 place-items-center rounded-lg bg-brand text-white">
        <AudioLines size={16} />
      </div>
      <span className="font-[650]">Chatterbox Studio</span>
    </header>
  )
}
