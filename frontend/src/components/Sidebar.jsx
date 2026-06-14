import React from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { MessageSquare, Upload, BarChart2, Settings, BookOpen } from 'lucide-react'
import { useUser } from '../UserContext'

const NAV_ITEMS = [
  { path: '/', icon: MessageSquare, label: 'KnowledgeBot', desc: 'Ask anything' },
  { path: '/upload', icon: Upload, label: 'Upload Docs', desc: 'Add to knowledge base' },
  { path: '/knowledge', icon: BookOpen, label: 'Knowledge Base', desc: 'Browse documents' },
  { path: '/analytics', icon: BarChart2, label: 'Analytics', desc: 'Usage insights' },
  { path: '/settings', icon: Settings, label: 'Settings', desc: 'Your profile' },
]

export default function Sidebar() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { currentUser } = useUser()

  const initials = currentUser?.name
    ? currentUser.name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()
    : 'U'

  return (
    <aside className="sidebar">
      {/* Header */}
      <div className="sidebar-header">
        <div className="sidebar-logo">🤖</div>
        <div>
          <div className="sidebar-title">KnowledgeBot</div>
          <div className="sidebar-subtitle">Company AI Assistant</div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="sidebar-nav">
        <div className="sidebar-section-label">Workspace</div>
        {NAV_ITEMS.map(({ path, icon: Icon, label }) => (
          <button
            key={path}
            className={`sidebar-nav-item ${pathname === path ? 'active' : ''}`}
            onClick={() => navigate(path)}
          >
            <Icon className="nav-icon" size={16} />
            {label}
          </button>
        ))}
      </nav>

      {/* Current User */}
      <div className="sidebar-user" onClick={() => navigate('/settings')} title="Go to Settings">
        <div className="user-avatar">{initials}</div>
        <div className="user-info">
          <div className="user-name">{currentUser?.name || 'Loading...'}</div>
          <div className="user-location">📍 {currentUser?.location || '—'}</div>
        </div>
      </div>
    </aside>
  )
}
