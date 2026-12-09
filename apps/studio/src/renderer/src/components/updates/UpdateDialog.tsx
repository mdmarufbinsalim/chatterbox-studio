import { ArrowUpCircle, RefreshCw } from 'lucide-react'
import { useStudio } from '../../store'
import { btn, Modal, ModalFoot } from '../ui'
import { UpdateBody } from './UpdateBody'

/** The "Available updates" dialog with "Update now". */
export function UpdateDialog() {
  const { update, updateOpen, setUpdateOpen, jobs, toast } = useStudio()
  if (!updateOpen || !update) return null

  const close = () => setUpdateOpen(false)
  const busyJobs = jobs.length

  const updateNow = async () => {
    if (busyJobs && !window.confirm(`${busyJobs} generation(s) still running will stop when the app restarts. Update anyway?`)) {
      return
    }
    try {
      await window.studio.updateNow()
    } catch (e) {
      toast(String(e), 'error')
    }
  }

  return (
    <Modal title="Updates" titleId="update-title" onClose={close}>
      <UpdateBody state={update} onCheck={() => window.studio.checkForUpdates()} />
      <ModalFoot>
        {(update.phase === 'available' || update.phase === 'ready') && (
          <>
            <button className={btn('ghost')} onClick={close}>
              Later
            </button>
            <button className={btn()} onClick={updateNow}>
              <ArrowUpCircle size={16} /> {update.phase === 'ready' ? 'Restart and update' : 'Update now'}
            </button>
          </>
        )}
        {update.phase === 'error' && (
          <>
            <button className={btn('ghost')} onClick={() => window.studio.openReleasesPage()}>
              Open download page
            </button>
            <button
              className={btn()}
              onClick={() => (update.version ? updateNow() : window.studio.checkForUpdates())}
            >
              <RefreshCw size={16} /> Try again
            </button>
          </>
        )}
        {(update.phase === 'up-to-date' || update.phase === 'idle' || update.phase === 'unsupported') && (
          <button className={btn()} onClick={close}>
            Done
          </button>
        )}
        {update.phase === 'downloading' && (
          <button className={btn('ghost')} onClick={close}>
            Hide
          </button>
        )}
      </ModalFoot>
    </Modal>
  )
}
