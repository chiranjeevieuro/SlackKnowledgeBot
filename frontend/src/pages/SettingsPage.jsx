import React, { useState } from 'react'
import { Settings, Save, RefreshCw } from 'lucide-react'
import { useUser } from '../UserContext'
import toast from 'react-hot-toast'

export default function SettingsPage() {
  const { currentUser, users, switchUser, updateCurrentUser, INDIA_OFFICES } = useUser()
  const [form, setForm] = useState({
    name: currentUser?.name || '',
    location: currentUser?.location || 'Hyderabad',
    department: currentUser?.department || '',
    team: currentUser?.team || 'general',
  })
  const [saving, setSaving] = useState(false)

  const handleSave = async () => {
    setSaving(true)
    try {
      await updateCurrentUser(form)
      toast.success('Profile updated!')
    } catch {
      toast.error('Failed to update profile')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <div className="page-header">
        <Settings size={18} style={{ color: 'var(--brand-purple-light)' }} />
        <h1>Settings</h1>
        <span className="header-sep">|</span>
        <span className="header-desc">Your profile and preferences</span>
      </div>

      <div className="page-body">
        <div style={{ maxWidth: 600, display: 'flex', flexDirection: 'column', gap: 24 }}>

          {/* Switch User */}
          <div style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-md)',
            padding: 20,
          }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 16 }}>
              👤 Switch User (Demo)
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {users.map(u => (
                <div
                  key={u.id}
                  onClick={() => switchUser(u.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    padding: '10px 14px',
                    borderRadius: 'var(--radius-sm)',
                    cursor: 'pointer',
                    border: `1px solid ${currentUser?.id === u.id ? 'var(--brand-purple)' : 'transparent'}`,
                    background: currentUser?.id === u.id ? 'rgba(108,92,231,0.1)' : 'transparent',
                    transition: 'all 0.15s',
                  }}
                >
                  <div style={{
                    width: 36, height: 36,
                    borderRadius: '50%',
                    background: 'var(--gradient-brand)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 13, fontWeight: 700, color: 'white',
                  }}>
                    {u.name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>{u.name}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      📍 {u.location} · {u.department}
                    </div>
                  </div>
                  {currentUser?.id === u.id && (
                    <div style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--brand-purple-light)', fontWeight: 700 }}>
                      ACTIVE
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Edit Profile */}
          <div style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-md)',
            padding: 20,
          }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 16 }}>
              ✏️ Edit Your Profile
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="form-group">
                <label className="form-label">Name</label>
                <input
                  className="form-input"
                  value={form.name}
                  onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
                  placeholder="Your name"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Office Location</label>
                <select
                  className="form-select"
                  value={form.location}
                  onChange={e => setForm(p => ({ ...p, location: e.target.value }))}
                >
                  {INDIA_OFFICES.map(loc => (
                    <option key={loc} value={loc}>📍 {loc}</option>
                  ))}
                </select>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                  Used to personalize location-specific answers (holidays, etc.)
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Department</label>
                <input
                  className="form-input"
                  value={form.department}
                  onChange={e => setForm(p => ({ ...p, department: e.target.value }))}
                  placeholder="e.g. Engineering"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Team</label>
                <input
                  className="form-input"
                  value={form.team}
                  onChange={e => setForm(p => ({ ...p, team: e.target.value }))}
                  placeholder="e.g. backend"
                />
              </div>

              <button
                className="btn btn-primary"
                onClick={handleSave}
                disabled={saving}
                style={{ alignSelf: 'flex-start' }}
              >
                {saving ? <><RefreshCw size={14} style={{ animation: 'spin 1s linear infinite' }} /> Saving...</> : <><Save size={14} /> Save Changes</>}
              </button>
            </div>
          </div>

          {/* Tech Stack Info */}
          <div style={{
            background: 'rgba(108,92,231,0.06)',
            border: '1px solid rgba(108,92,231,0.2)',
            borderRadius: 'var(--radius-md)',
            padding: 20,
          }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--brand-purple-light)', marginBottom: 12 }}>
              🛠️ Tech Stack
            </div>
            {[
              ['LLM', 'Groq · Llama 3.3 70B'],
              ['Embeddings', 'Sentence Transformers (local)'],
              ['Vector DB', 'ChromaDB'],
              ['Backend', 'FastAPI (Python)'],
              ['Frontend', 'React + Vite'],
            ].map(([k, v]) => (
              <div key={k} style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: 13,
                padding: '5px 0',
                borderBottom: '1px solid var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}>
                <span style={{ color: 'var(--text-muted)' }}>{k}</span>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{v}</span>
              </div>
            ))}
          </div>

        </div>
      </div>
    </>
  )
}
