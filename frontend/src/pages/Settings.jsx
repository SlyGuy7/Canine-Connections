// Settings page — three-tab panel (Account Details, Notifications, Privacy & Security).
// Account info changes are persisted to both localStorage and the backend via request.profile.update.
// Notification and privacy toggles are stored client-side only (except loginAlerts which also
// calls request.profile.update). Both a tab-switch guard and a React Router blocker warn the
// user before they lose unsaved changes.
import React, { useState } from 'react'
import { useNavigate, useBlocker } from 'react-router-dom'
import { sendMessage } from '../services/messaging'
import { useToast } from '../context/toast'
import { Bell, Lock, UserRound } from "lucide-react"
import UnsavedDialog from '../components/UnsavedDialog'
import '../logged-in.css'

function ToggleRow({ label, description, checked, onChange }) {
  return (
    <div className="app-row">
      <div><strong>{label}</strong><small>{description}</small></div>
      <button type="button" role="switch" aria-checked={checked} aria-label={label} className="app-switch" onClick={() => onChange(!checked)} />
    </div>
  )
}

const STORED_DATA = [
  ['Email address',          'Login, notifications and password reset'],
  ['Name and contact info',  'Your experience and applications'],
  ['Adoption applications',  'Shared with shelters you apply to'],
  ['Saved dogs and quiz',    'Your recommendations'],
  ['Messages',               'Conversations with shelter staff'],
  ['Password',               'Stored encrypted, never visible'],
]

const TABS = [
  { id: 'account',       label: 'Account Details',   icon: <UserRound size={20} /> },
  { id: 'notifications', label: 'Notifications',      icon: <Bell size={20} /> },
  { id: 'privacy',       label: 'Privacy & Security', icon: <Lock size={20} /> },
]

// Switches saved on this device, on top of the defaults.
// Choices saved under the earlier, unscoped key move to the new one the first time they are read.
function readPrefs(key, oldKey, defaults) {
  const old = localStorage.getItem(oldKey)
  if (old !== null) {
    if (localStorage.getItem(key) === null) localStorage.setItem(key, old)
    localStorage.removeItem(oldKey)
  }
  try { return { ...defaults, ...JSON.parse(localStorage.getItem(key) || '{}') } }
  catch { return defaults }
}

export default function Settings() {
  const navigate     = useNavigate()
  const { addToast } = useToast()
  const [activeTab, setActiveTab] = useState('account')

  const displayEmail = localStorage.getItem('userEmail') || ''
  const userRole     = localStorage.getItem('userRole') || 'adopter'

  function deriveFromEmail(email) {
    const parts = (email || '').split('@')[0].split('.')
    return {
      first: parts[0] ? parts[0].charAt(0).toUpperCase() + parts[0].slice(1) : '',
      last:  parts.slice(1).map(p => p.charAt(0).toUpperCase() + p.slice(1)).join(' '),
    }
  }
  const derived = deriveFromEmail(displayEmail)

  const [firstName, setFirstName] = useState(localStorage.getItem('userFirstName') ?? derived.first)
  const [lastName,  setLastName]  = useState(localStorage.getItem('userLastName')  ?? derived.last)
  const [phone,     setPhone]     = useState(localStorage.getItem('userPhone')     || '')
  const [address,   setAddress]   = useState(localStorage.getItem('userAddress')   || '')
  const [savingInfo, setSavingInfo] = useState(false)


  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [deleting, setDeleting]   = useState(false)

  async function handleSaveInfo() {
    setSavingInfo(true)
    try {
      const userId = localStorage.getItem('userId')
      if (userId) {
        const result = await sendMessage('request.profile.update', {
          user_id:    parseInt(userId),
          first_name: firstName,
          last_name:  lastName,
          phone,
          address,
        })
        if (!result?.success) throw new Error(result?.error)
      }
      localStorage.setItem('userFirstName', firstName)
      localStorage.setItem('userLastName',  lastName)
      const fullName = `${firstName} ${lastName}`.trim()
      if (fullName) localStorage.setItem('userFullName', fullName)
      else          localStorage.removeItem('userFullName')
      localStorage.setItem('userPhone',   phone)
      localStorage.setItem('userAddress', address)
      setSavedInfo({ firstName, lastName, phone, address })
      addToast('Account info saved!', 'success')
    } catch {
      addToast('Could not save. Try again.', 'error')
    } finally {
      setSavingInfo(false)
    }
  }

  const notifsKey  = `devicePrefs:notifications:${localStorage.getItem('userId')}`
  const privacyKey = `devicePrefs:privacy:${localStorage.getItem('userId')}`
  const [notifs, setNotifs] = useState(() => readPrefs(notifsKey, 'notificationPrefs', { applicationUpdates: true, newMatches: true, meetGreetReminders: false, newsletter: false }))
  const [privacy, setPrivacy] = useState(() => ({
    ...readPrefs(privacyKey, 'privacyPrefs', { shareProfile: true, usageData: false }),
    loginAlerts: localStorage.getItem('loginAlerts') === 'true',
  }))
  // Last-saved values; the unsaved-changes guards compare against these.
  const [savedNotifs, setSavedNotifs]   = useState(notifs)
  const [savedPrivacy, setSavedPrivacy] = useState(privacy)
  const [savedInfo, setSavedInfo]       = useState({ firstName, lastName, phone, address })
  const [pendingTab, setPendingTab] = useState(null)

  // Track dirty state per-section so the tab-switch guard only fires for the currently active tab,
  // while the React Router blocker fires if any section has unsaved changes.
  const isNotifsDirty  = JSON.stringify(notifs)   !== JSON.stringify(savedNotifs)
  const isPrivacyDirty = JSON.stringify(privacy)  !== JSON.stringify(savedPrivacy)
  const isInfoDirty    = firstName !== savedInfo.firstName || lastName !== savedInfo.lastName || phone !== savedInfo.phone || address !== savedInfo.address
  const isCurrentTabDirty = (activeTab === 'notifications' && isNotifsDirty) || (activeTab === 'privacy' && isPrivacyDirty) || (activeTab === 'account' && isInfoDirty)

  const blocker = useBlocker(isNotifsDirty || isPrivacyDirty || isInfoDirty)

  function handleTabClick(tabId) {
    if (tabId === activeTab) return
    if (isCurrentTabDirty) { setPendingTab(tabId); return }
    setActiveTab(tabId)
  }

  function confirmTabSwitch() {
    if (activeTab === 'notifications') setNotifs(savedNotifs)
    if (activeTab === 'privacy') setPrivacy(savedPrivacy)
    if (activeTab === 'account') {
      setFirstName(savedInfo.firstName)
      setLastName(savedInfo.lastName)
      setPhone(savedInfo.phone)
      setAddress(savedInfo.address)
    }
    setActiveTab(pendingTab)
    setPendingTab(null)
  }

  const handleLoginAlertsToggle = async (val) => {
    setPrivacy(p => ({ ...p, loginAlerts: val }))
    localStorage.setItem('loginAlerts', val ? 'true' : 'false')
    const userId = localStorage.getItem('userId')
    if (!userId) return
    try {
      const result = await sendMessage('request.profile.update', { user_id: parseInt(userId), login_notifications: val })
      if (!result?.success) throw new Error(result?.error)
      // Saved immediately, so it is not an unsaved change.
      setSavedPrivacy(p => ({ ...p, loginAlerts: val }))
    } catch {
      // Put the switch back so it reflects what is actually saved.
      setPrivacy(p => ({ ...p, loginAlerts: !val }))
      localStorage.setItem('loginAlerts', val ? 'false' : 'true')
      addToast('Could not update login alerts. Please try again.', 'error')
    }
  }

  const handleDeleteAccount = async () => {
    const userId = localStorage.getItem('userId')
    if (!userId) { addToast('Could not identify account. Please log in again.', 'error'); return }
    setDeleting(true)
    try {
      const result = await sendMessage('request.account.delete', { user_id: parseInt(userId) })
      if (result?.success) {
        localStorage.clear(); sessionStorage.clear()
        addToast('Account deleted. Redirecting…', 'success')
        setTimeout(() => navigate('/'), 2000)
      } else {
        addToast(result?.error || 'Failed to delete account. Please try again.', 'error')
        setShowDeleteConfirm(false)
      }
    } catch {
      addToast('Could not connect. Please try again.', 'error')
      setShowDeleteConfirm(false)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="app-page is-narrow">
      <header>
        <h1 className="app-title">Settings</h1>
        <p className="app-lead">Manage your account, notifications and privacy.</p>
      </header>

      <div className="app-tabs">
        {TABS.map(tab => (
          <button key={tab.id} aria-pressed={activeTab === tab.id} onClick={() => handleTabClick(tab.id)}>
            {tab.icon}{tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'account' && (
        <>
          <section className="app-card app-pad">
            <h2 className="app-h2">Account information</h2>
            <p className="app-muted">{displayEmail} ({userRole} account)</p>
            <div className="app-fields" style={{ margin: '20px 0' }}>
              <label className="app-field">First name
                <input value={firstName} onChange={e => setFirstName(e.target.value)} />
              </label>
              <label className="app-field">Last name
                <input value={lastName} onChange={e => setLastName(e.target.value)} />
              </label>
              <label className="app-field">Phone number
                <input value={phone} onChange={e => setPhone(e.target.value)} placeholder="e.g. (555) 123-4567" />
              </label>
              <label className="app-field">Home address
                <input value={address} onChange={e => setAddress(e.target.value)} placeholder="Street, City, State" />
              </label>
            </div>
            <div className="app-actions">
              <button className="btn btn-primary" onClick={handleSaveInfo} disabled={savingInfo}>{savingInfo ? 'Saving...' : 'Save changes'}</button>
              <button className="btn btn-secondary" onClick={() => navigate('/profile')}>Edit adoption profile</button>
            </div>
          </section>

          <section className="app-card app-pad app-danger">
            <h2 className="app-h2">Delete account</h2>
            <p className="app-muted" style={{ margin: '6px 0 16px' }}>Permanently removes your account and all its data. This cannot be undone.</p>
            {!showDeleteConfirm ? (
              <button className="btn btn-secondary" onClick={() => setShowDeleteConfirm(true)}>Delete Account</button>
            ) : (
              <>
                <p className="app-question">Are you sure? Your applications, messages and journal entries will be removed.</p>
                <div className="app-actions">
                  <button className="btn app-btn-danger" onClick={handleDeleteAccount} disabled={deleting}>{deleting ? 'Deleting...' : 'Yes, delete my account'}</button>
                  <button className="btn btn-secondary" onClick={() => setShowDeleteConfirm(false)}>Cancel</button>
                </div>
              </>
            )}
          </section>
        </>
      )}

      {activeTab === 'notifications' && (
        <section className="app-card app-pad">
          <h2 className="app-h2">Email notifications</h2>
          <p className="app-muted">Choose which updates you receive at {displayEmail || 'your email'}.</p>
          <ToggleRow label="Adoption application updates" description="Status changes on your applications" checked={notifs.applicationUpdates} onChange={v => setNotifs(n => ({ ...n, applicationUpdates: v }))} />
          <ToggleRow label="New dog matches" description="Dogs that fit your quiz and profile answers" checked={notifs.newMatches} onChange={v => setNotifs(n => ({ ...n, newMatches: v }))} />
          <ToggleRow label="Meet and greet reminders" description="Before scheduled shelter visits" checked={notifs.meetGreetReminders} onChange={v => setNotifs(n => ({ ...n, meetGreetReminders: v }))} />
          <ToggleRow label="Shelter newsletter" description="Monthly updates from partner shelters" checked={notifs.newsletter} onChange={v => setNotifs(n => ({ ...n, newsletter: v }))} />
          <button className="btn btn-primary" style={{ marginTop: '16px' }} onClick={() => { localStorage.setItem(notifsKey, JSON.stringify(notifs)); setSavedNotifs({ ...notifs }); addToast('Notification preferences saved!', 'success') }}>Save preferences</button>
        </section>
      )}

      {activeTab === 'privacy' && (
        <>
          <section className="app-card app-pad">
            <h2 className="app-h2">Account security</h2>
            <ToggleRow label="Login alerts" description="Email me when a new device signs in" checked={privacy.loginAlerts} onChange={handleLoginAlertsToggle} />
            <div className="app-row">
              <div><strong>Password</strong><small>Reset it by email.</small></div>
              <button className="btn btn-secondary" onClick={() => navigate('/forgot-password')}>Reset password</button>
            </div>
          </section>

          <section className="app-card app-pad">
            <h2 className="app-h2">Data sharing</h2>
            <ToggleRow label="Share profile with shelters" description="Partner shelters can see your basic adoption profile" checked={privacy.shareProfile} onChange={v => setPrivacy(p => ({ ...p, shareProfile: v }))} />
            <ToggleRow label="Anonymous usage data" description="Helps improve Canine Connections" checked={privacy.usageData} onChange={v => setPrivacy(p => ({ ...p, usageData: v }))} />
            <button className="btn btn-primary" style={{ marginTop: '16px' }} onClick={() => { localStorage.setItem(privacyKey, JSON.stringify({ shareProfile: privacy.shareProfile, usageData: privacy.usageData })); setSavedPrivacy({ ...privacy }); addToast('Privacy settings saved!', 'success') }}>Save privacy settings</button>
          </section>

          <section className="app-card app-pad">
            <h2 className="app-h2">What we store about you</h2>
            <dl className="app-facts">
              {STORED_DATA.map(([label, desc]) => <div key={label}><dt>{label}</dt><dd>{desc}</dd></div>)}
            </dl>
          </section>
        </>
      )}

      {pendingTab && (
        <UnsavedDialog message="You have unsaved changes on this tab. Leave without saving?" onStay={() => setPendingTab(null)} onLeave={confirmTabSwitch} />
      )}
      {blocker.state === 'blocked' && (
        <UnsavedDialog message="You have unsaved changes in your settings. Leave without saving?" onStay={() => blocker.reset()} onLeave={() => blocker.proceed()} />
      )}
    </div>
  )
}
