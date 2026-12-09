import { useState } from 'react'
import { EngineGate } from './components/engine/EngineGate'
import { MobileHeader } from './components/layout/MobileHeader'
import { PlayerBar } from './components/layout/PlayerBar'
import { Sidebar } from './components/layout/Sidebar'
import { Toasts } from './components/layout/Toasts'
import { UpdateDialog } from './components/updates/UpdateDialog'
import { HistoryPage } from './pages/HistoryPage'
import { SpeechPage } from './pages/SpeechPage'
import { VoicesPage } from './pages/VoicesPage'
import { useStudio } from './store'

export default function App() {
  const { page } = useStudio()
  const [navOpen, setNavOpen] = useState(false)
  return (
    <div className="grid h-screen grid-rows-[auto_1fr_auto] overflow-hidden md:grid-cols-[232px_1fr] md:grid-rows-[1fr_auto]">
      <MobileHeader onMenu={() => setNavOpen(true)} />
      <Sidebar open={navOpen} onClose={() => setNavOpen(false)} />
      <main className="min-w-0 overflow-auto">
        <EngineGate>
          {page === 'speech' && <SpeechPage />}
          {page === 'voices' && <VoicesPage />}
          {page === 'history' && <HistoryPage />}
        </EngineGate>
      </main>
      <PlayerBar />
      <UpdateDialog />
      <Toasts />
    </div>
  )
}
