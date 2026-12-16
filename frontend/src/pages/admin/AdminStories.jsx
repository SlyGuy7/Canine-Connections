// Moderation queue for user-submitted success stories. Admins can also take a story down,
// including as a copyright (DMCA) takedown, which counts a strike against the author:
// repeat infringers' accounts are closed by the database worker (see the /copyright page).
import React, { useEffect, useState } from "react"
import { sendMessage } from "../../services/messaging"
import { useToast } from "../../context/toast"
import AdminSidebar from "../../components/admin/AdminSidebar"
import { Star } from "lucide-react"

const A = {
  bg:     '#0a0a0a',
  card:   '#111111',
  border: '#1a1a1a',
  red:    '#a8662b',
  text:   '#f0f0f0',
  muted:  '#777777',
  subtle: '#444444',
}

const secondaryButton = {
  background:'transparent', border:'1px solid #333', borderRadius:'8px', padding:'8px 16px',
  color:'#ddd', fontWeight:'600', fontSize:'13px', cursor:'pointer',
}

const fmt = (d) => {
  if (!d) return '—'
  try { return new Date(d.replace(' ', 'T')).toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric', timeZone:'America/New_York' }) }
  catch { return d }
}

export default function AdminStories() {
  const { addToast } = useToast()
  const [stories, setStories]       = useState([])
  const [loading, setLoading]       = useState(true)
  const [processing, setProcessing] = useState(null)
  const [expanded, setExpanded]     = useState({})

  async function loadStories() {
    setLoading(true)
    try {
      const result = await sendMessage("request.stories.list", { limit: 50 })
      setStories(result?.stories || [])
    } catch { setStories([]) } finally { setLoading(false) }
  }

  useEffect(() => { loadStories() }, [])

  const handleApprove = async (storyId) => {
    setProcessing(storyId + 'approve')
    const adminId = parseInt(localStorage.getItem("adminUserId"))
    try {
      const result = await sendMessage("request.stories.approve", { story_id: storyId, approved_by: adminId })
      if (result?.success) {
        setStories(prev => prev.map(s => s.story_id === storyId ? { ...s, status: 'approved' } : s))
      } else {
        addToast(result?.error || "Something went wrong. Please try again.", "error")
      }
    } catch {
      addToast("Could not reach the server. Please try again.", "error")
    } finally { setProcessing(null) }
  }

  const handleRemove = async (storyId, reason) => {
    if (reason === 'copyright' && !window.confirm(
      "Remove this story because of a copyright notice?\n\nThis counts a strike against the author. Accounts with repeated strikes are closed.")) return
    setProcessing(storyId + 'remove')
    try {
      const result = await sendMessage("request.stories.remove", { story_id: storyId, reason })
      if (result?.success) {
        if (result.banned) {
          addToast("Story removed. The author has repeated copyright strikes, so their account was closed and their other stories removed.", "success")
          await loadStories()
        } else {
          setStories(prev => prev.map(s => s.story_id === storyId ? { ...s, status: 'removed', removal_reason: reason } : s))
          addToast("Story removed.", "success")
        }
      } else {
        addToast(result?.error || "Something went wrong. Please try again.", "error")
      }
    } catch {
      addToast("Could not reach the server. Please try again.", "error")
    } finally { setProcessing(null) }
  }

  // Used when a counter-notice is valid and the waiting period has passed.
  const handleRestore = async (storyId) => {
    setProcessing(storyId + 'restore')
    try {
      const result = await sendMessage("request.stories.restore", { story_id: storyId })
      if (result?.success) {
        setStories(prev => prev.map(s => s.story_id === storyId ? { ...s, status: 'approved', removal_reason: null } : s))
      } else {
        addToast(result?.error || "Something went wrong. Please try again.", "error")
      }
    } catch {
      addToast("Could not reach the server. Please try again.", "error")
    } finally { setProcessing(null) }
  }

  const toggleExpand = (id) => setExpanded(prev => ({ ...prev, [id]: !prev[id] }))

  const pending  = stories.filter(s => !['approved', 'removed'].includes(s.status || ''))
  const approved = stories.filter(s => s.status === 'approved')
  const removed  = stories.filter(s => s.status === 'removed')

  const StoryCard = ({ story, showApprove }) => {
    const isExpanded = expanded[story.story_id]
    const text = story.story || ''
    const preview = text.length > 260 ? text.slice(0, 260) + '…' : text
    return (
      <div style={{ background: A.card, borderRadius:'12px', border:`1px solid ${showApprove ? '#7f1d1d' : A.border}`, padding:'22px', display:'flex', flexDirection:'column', gap:'12px' }}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', gap:'12px' }}>
          <div style={{ minWidth:0 }}>
            <h3 style={{ margin:'0 0 4px 0', color: A.text, fontSize:'15px', fontWeight:'600', lineHeight:1.3 }}>{story.title}</h3>
            <p style={{ margin:0, color: A.subtle, fontSize:'11px' }}>
              {story.first_name || 'User'} {story.last_name || ''} &bull; {fmt(story.created_at)}
            </p>
          </div>
          <span style={{
            flexShrink: 0,
            background: story.status === 'approved' ? '#052e16' : '#1c1917',
            color:      story.status === 'approved' ? '#4ade80' : story.status === 'removed' ? A.muted : '#fbbf24',
            padding:'3px 10px', borderRadius:'20px', fontSize:'11px', fontWeight:'600',
          }}>
            {story.status === 'approved' ? 'Published' : story.status === 'removed'
              ? `Removed${story.removal_reason === 'copyright' ? ' (copyright)' : story.removal_reason === 'account_closed' ? ' (account closed)' : ''}`
              : 'Pending'}
          </span>
        </div>

        <p style={{ margin:0, color:'#bbb', fontSize:'13px', lineHeight:'1.7', background:'#0d0d0d', padding:'12px 14px', borderRadius:'8px', border:`1px solid ${A.border}` }}>
          {isExpanded ? text : preview}
          {text.length > 260 && (
            <button
              onClick={() => toggleExpand(story.story_id)}
              style={{ background:'none', border:'none', color:'#f87171', fontSize:'12px', cursor:'pointer', marginLeft:'6px', padding:0, fontWeight:'600' }}
            >
              {isExpanded ? 'Show less' : 'Read more'}
            </button>
          )}
        </p>

        <div style={{ display:'flex', flexWrap:'wrap', gap:'8px' }}>
        {showApprove && (
            <button
              disabled={!!processing}
              onClick={() => handleApprove(story.story_id)}
              style={{ background: A.red, border:'none', borderRadius:'8px', padding:'9px 20px', color:'white', fontWeight:'600', fontSize:'13px', cursor:'pointer', transition:'opacity 0.15s', opacity: processing === story.story_id + 'approve' ? 0.7 : 1 }}
            >
              {processing === story.story_id + 'approve' ? 'Publishing…' : 'Approve & Publish'}
            </button>
        )}
        {story.status === 'removed' ? (
          <button disabled={!!processing} onClick={() => handleRestore(story.story_id)} style={secondaryButton}>
            {processing === story.story_id + 'restore' ? 'Restoring…' : 'Restore'}
          </button>
        ) : (
          <>
            <button disabled={!!processing} onClick={() => handleRemove(story.story_id, 'other')} style={secondaryButton}>
              {processing === story.story_id + 'remove' ? 'Removing…' : 'Remove'}
            </button>
            <button disabled={!!processing} onClick={() => handleRemove(story.story_id, 'copyright')} style={secondaryButton}>
              Copyright takedown
            </button>
          </>
        )}
        </div>
      </div>
    )
  }

  return (
    <div style={{ display:'flex', minHeight:'100vh', background: A.bg }}>
      <AdminSidebar />
      <div style={{ flex:1, padding:'36px 40px', overflowY:'auto' }}>

        <div style={{ marginBottom:'32px' }}>
          <p style={{ margin:'0 0 4px 0', fontSize:'12px', color: A.subtle, fontWeight:'600', letterSpacing:'0.1em', textTransform:'uppercase' }}>Admin Dashboard</p>
          <h1 style={{ margin:'0 0 4px 0', color: A.text, fontSize:'26px', fontWeight:'700' }}>Success Stories</h1>
          <p style={{ margin:0, color: A.muted, fontSize:'13px' }}>
            {loading ? '—' : `${pending.length} pending approval · ${approved.length} published`}
          </p>
        </div>

        {loading ? (
          <div style={{ display:'flex', flexDirection:'column', gap:'12px' }}>
            {[1,2,3].map(i => <div key={i} style={{ background: A.card, borderRadius:'12px', padding:'24px', border:`1px solid ${A.border}`, height:'100px' }} />)}
          </div>
        ) : stories.length === 0 ? (
          <div style={{ textAlign:'center', padding:'80px', color: A.muted }}>
            <div style={{ fontSize:'36px', marginBottom:'12px', opacity:0.3 }}><Star size={16} /></div>
            <p style={{ margin:0, fontSize:'14px' }}>No stories submitted yet.</p>
          </div>
        ) : (
          <>
            {pending.length > 0 && (
              <section style={{ marginBottom:'40px' }}>
                <div style={{ display:'flex', alignItems:'center', gap:'10px', marginBottom:'16px' }}>
                  <h2 style={{ margin:0, color:'#fbbf24', fontSize:'12px', fontWeight:'700', textTransform:'uppercase', letterSpacing:'0.1em' }}>
                    Pending Approval
                  </h2>
                  <span style={{ background:'rgba(168, 102, 43,0.15)', color:'#fbbf24', padding:'2px 8px', borderRadius:'10px', fontSize:'11px', fontWeight:'700' }}>{pending.length}</span>
                </div>
                <div style={{ display:'flex', flexDirection:'column', gap:'10px' }}>
                  {pending.map(s => <StoryCard key={s.story_id} story={s} showApprove />)}
                </div>
              </section>
            )}

            {approved.length > 0 && (
              <section>
                <div style={{ display:'flex', alignItems:'center', gap:'10px', marginBottom:'16px' }}>
                  <h2 style={{ margin:0, color: A.muted, fontSize:'12px', fontWeight:'700', textTransform:'uppercase', letterSpacing:'0.1em' }}>
                    Published
                  </h2>
                  <span style={{ background:'#1a1a1a', color: A.subtle, padding:'2px 8px', borderRadius:'10px', fontSize:'11px', fontWeight:'700' }}>{approved.length}</span>
                </div>
                <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(360px, 1fr))', gap:'10px' }}>
                  {approved.map(s => <StoryCard key={s.story_id} story={s} showApprove={false} />)}
                </div>
              </section>
            )}

            {removed.length > 0 && (
              <section style={{ marginTop:'40px' }}>
                <div style={{ display:'flex', alignItems:'center', gap:'10px', marginBottom:'16px' }}>
                  <h2 style={{ margin:0, color: A.muted, fontSize:'12px', fontWeight:'700', textTransform:'uppercase', letterSpacing:'0.1em' }}>
                    Removed
                  </h2>
                  <span style={{ background:'#1a1a1a', color: A.subtle, padding:'2px 8px', borderRadius:'10px', fontSize:'11px', fontWeight:'700' }}>{removed.length}</span>
                </div>
                <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(360px, 1fr))', gap:'10px' }}>
                  {removed.map(s => <StoryCard key={s.story_id} story={s} showApprove={false} />)}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  )
}
