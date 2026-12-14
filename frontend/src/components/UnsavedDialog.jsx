// Asks before throwing away unsaved changes. Used by Settings and My Profile.
import "../styles/account.css"
import { useDialog } from "../hooks/useDialog"

export default function UnsavedDialog({ message, onStay, onLeave }) {
  const dialogRef = useDialog(true, onStay)
  return (
    <div className="app-backdrop">
      <div ref={dialogRef} className="app-card app-modal" role="alertdialog" aria-modal="true" aria-labelledby="unsaved-title">
        <h2 className="app-h2" id="unsaved-title">Unsaved changes</h2>
        <p className="app-muted" style={{ margin: "8px 0 20px" }}>{message}</p>
        <div className="app-actions is-fill">
          <button className="btn btn-secondary" onClick={onStay}>Stay</button>
          <button className="btn app-btn-danger" onClick={onLeave}>Leave without saving</button>
        </div>
      </div>
    </div>
  )
}
