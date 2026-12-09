import { EngineGate } from './components/EngineGate'
import { PlayerBar } from './components/PlayerBar'
import { Sidebar } from './components/Sidebar'
import { Toasts } from './components/Toasts'
import { UpdateDialog } from './components/Updates'
import { HistoryPage } from './pages/HistoryPage'
import { SpeechPage } from './pages/SpeechPage'
import { VoicesPage } from './pages/VoicesPage'
import { useStudio } from './store'

export default function App() {
  const { page } = useStudio()
  return (
    <div className="app">
      <Sidebar />
      <main className="main">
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
