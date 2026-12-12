// Pet adoption journal — lets users create, edit, and delete dated log entries (vet visits,
// training sessions, milestones, etc.). Entries are stored via RabbitMQ messages and cached
// in localStorage under "journal_entries" so other parts of the app can read them without
// an extra fetch.
import React, { useState, useEffect, useEffectEvent } from "react"
import { formatEnum } from "../utils/format"
import { sendMessage } from "../services/messaging"
import { useToast } from "../context/toast"
import { NotebookPen } from "lucide-react"
import "../logged-in.css"
import { useDialog } from "../hooks/useDialog"

// Pre-written milestone prompts shown as quick-start chips when a user has fewer than 3 entries.
// Each milestone carries a hint string that pre-fills the Notes textarea placeholder.
const MILESTONES = [
  { title: "First Week Home",       type: "Milestone", hint: "How did the first week go? Any settling-in moments worth remembering?" },
  { title: "First Vet Visit",       type: "Vet Visit", hint: "Record the vet's name, clinic, vaccinations given, and any health notes." },
  { title: "First Walk",            type: "Walk",      hint: "Where did you go? How did they do on the leash?" },
  { title: "First Training Session", type: "Training", hint: "What commands did you work on? Any breakthroughs?" },
  { title: "One Month Milestone",   type: "Milestone", hint: "How have things changed since adoption day? What's your dog's personality like?" },
]

// Supported entry categories, used by the type picker and the filter.
const LOG_TYPES = ["Milestone", "Vet Visit", "Training", "Walk", "Note"]

function formatDate(dateStr) {
  if (!dateStr) return ""
  const d = new Date(dateStr.replace(" ", "T"))
  return isNaN(d) ? dateStr : d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/New_York" })
}

// Default form state — reused every time the modal is closed or opened for a new entry.
// hint is not a persisted field; it just pre-fills the textarea placeholder for milestone prompts.
const BLANK = { log_id: null, title: "", log_type: "Note", notes: "", hint: "", log_date: new Date().toISOString().split("T")[0] }

export default function Journal() {
  const [entries, setEntries]     = useState([])
  const [loading, setLoading]     = useState(true)
  const [saving, setSaving]       = useState(false)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm]           = useState(BLANK)
  const [deleteId, setDeleteId]   = useState(null)
  const [filterType, setFilterType] = useState("All")
  const { addToast } = useToast()
  const dialogRef = useDialog(isModalOpen, () => closeModal())

  const userId = parseInt(localStorage.getItem("userId") || "0")

  // Effect event: always calls the latest version without re-running the effect.
  const onMountLoad = useEffectEvent(() => loadEntries());
  useEffect(() => { onMountLoad() }, [])

  async function loadEntries() {
    if (!userId) { setLoading(false); return }
    setLoading(true)
    try {
      const result = await sendMessage("request.adoption.log.list", { user_id: userId, dog_id: 0 })
      if (result?.success) {
        const logs = result.logs || []
        setEntries(logs)
        localStorage.setItem("journal_entries", JSON.stringify(logs))
      } else {
        setEntries([])
      }
    } catch {
      setEntries([])
    } finally {
      setLoading(false)
    }
  }

  async function handleSave(e) {
    e.preventDefault()
    setSaving(true)
    try {
      // The API has no "update" endpoint, so edits are implemented as delete-then-recreate.
      // The old entry is deleted first, then a new one is created with the updated fields.
      if (editingId) {
        await sendMessage("request.adoption.log.delete", { log_id: editingId, user_id: userId })
      }
      const result = await sendMessage("request.adoption.log.create", {
        user_id: userId,
        dog_id:  0,
        log_type: form.log_type,
        title:    form.title,
        notes:    form.notes,
        log_date: form.log_date,
      })
      if (result?.success) {
        addToast(editingId ? "Entry updated" : "Entry saved", "success")
        closeModal()
        loadEntries()
      } else {
        addToast("Failed to save entry", "error")
      }
    } catch {
      addToast("Connection error", "error")
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(logId) {
    try {
      const result = await sendMessage("request.adoption.log.delete", { log_id: logId, user_id: userId })
      if (result?.success) {
        setEntries(prev => prev.filter(e => e.log_id !== logId))
        addToast("Entry deleted", "success")
      } else {
        addToast("Failed to delete entry", "error")
      }
    } catch {
      addToast("Connection error", "error")
    } finally {
      setDeleteId(null)
    }
  }

  function startEdit(entry) {
    setForm({ log_id: entry.log_id, title: entry.title, log_type: entry.log_type, notes: entry.notes, log_date: entry.log_date?.split("T")[0] || entry.log_date })
    setEditingId(entry.log_id)
    setIsModalOpen(true)
  }

  function closeModal() {
    setForm(BLANK)
    setEditingId(null)
    setIsModalOpen(false)
  }

  const filtered = filterType === "All" ? entries : entries.filter(e => e.log_type === filterType)

  return (
    <div className="app-page is-narrow">
      <header className="app-header">
        <div>
          <h1 className="app-title">Pet Journal</h1>
          <p className="app-lead">
            {loading ? "Loading..." : entries.length === 0 ? "Your memories will appear here." : `${entries.length} entr${entries.length !== 1 ? "ies" : "y"} recorded`}
          </p>
        </div>
        <button className="btn btn-primary" onClick={() => setIsModalOpen(true)}>Add entry</button>
      </header>

      {!loading && entries.length < 3 && (
        <section className="app-card app-pad">
          <h2 className="app-h2">Start with a milestone</h2>
          <div className="app-chips" style={{ marginTop: "12px" }}>
            {MILESTONES.filter(m => !entries.some(e => e.title === m.title)).map(m => (
              <button key={m.title} onClick={() => { setForm({ ...BLANK, title: m.title, log_type: m.type, hint: m.hint }); setIsModalOpen(true); }}>
                {m.title}
              </button>
            ))}
          </div>
        </section>
      )}

      {entries.length > 0 && (
        <div className="app-chips">
          {["All", ...LOG_TYPES].map(type => (
            <button key={type} aria-pressed={filterType === type} onClick={() => setFilterType(type)}>{type}</button>
          ))}
        </div>
      )}

      {loading && <div className="app-stack">{[1, 2, 3].map(i => <div key={i} className="app-skeleton" />)}</div>}

      {!loading && entries.length === 0 && (
        <div className="app-card app-empty">
          <NotebookPen size={48} strokeWidth={1.5} aria-hidden="true" />
          <h2>No memories yet</h2>
          <p>Record vet visits, training wins, milestones, or a great walk.</p>
        </div>
      )}

      {!loading && entries.length > 0 && filtered.length === 0 && (
        <div className="app-card app-empty">No {filterType} entries yet.</div>
      )}

      <div className="app-stack">
        {filtered.map(entry => (
          <article key={entry.log_id} className="app-card app-pad">
            <div className="app-header">
              <h2 className="app-h2">{entry.title}</h2>
              <span className="app-pill">{formatEnum(entry.log_type || "note")}</span>
            </div>
            <p className="app-muted">{formatDate(entry.log_date)}</p>
            <p style={{ margin: "12px 0 16px", lineHeight: 1.7, whiteSpace: "pre-wrap", maxWidth: "70ch" }}>{entry.notes}</p>
            {deleteId === entry.log_id ? (
              <div className="app-actions" style={{ alignItems: "center" }}>
                <strong>Delete this entry?</strong>
                <button className="btn app-btn-danger" onClick={() => handleDelete(entry.log_id)}>Delete</button>
                <button className="btn btn-secondary" onClick={() => setDeleteId(null)}>Cancel</button>
              </div>
            ) : (
              <div className="app-actions">
                <button className="btn btn-secondary" onClick={() => startEdit(entry)}>Edit</button>
                <button className="btn btn-secondary" onClick={() => setDeleteId(entry.log_id)}>Delete</button>
              </div>
            )}
          </article>
        ))}
      </div>

      {isModalOpen && (
        <div className="app-backdrop" onClick={closeModal}>
          <div ref={dialogRef} className="app-card app-modal" role="dialog" aria-modal="true" aria-labelledby="entry-title" onClick={e => e.stopPropagation()}>
            <h2 className="app-h2" id="entry-title">{editingId ? "Edit Entry" : "New Journal Entry"}</h2>
            <form onSubmit={handleSave} className="app-stack" style={{ marginTop: "16px" }}>
              <div className="app-chips" role="group" aria-label="Entry type">
                {LOG_TYPES.map(type => (
                  <button type="button" key={type} aria-pressed={form.log_type === type} onClick={() => setForm({ ...form, log_type: type })}>{type}</button>
                ))}
              </div>
              <label className="app-field">Title
                <input type="text" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="e.g. First vet visit" required />
              </label>
              <label className="app-field">Notes
                <textarea rows="4" value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} placeholder={form.hint || "Write your memory here..."} required />
              </label>
              <label className="app-field">Date
                <input type="date" value={form.log_date} onChange={e => setForm({ ...form, log_date: e.target.value })} required />
              </label>
              <div className="app-actions is-fill">
                <button type="button" className="btn btn-secondary" onClick={closeModal}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? "Saving..." : editingId ? "Update Entry" : "Save Entry"}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
