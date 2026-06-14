import React, { useState, useEffect } from 'react'
import { BookOpen, Trash2, RefreshCw } from 'lucide-react'
import { listDocuments, deleteDocument } from '../api'
import toast from 'react-hot-toast'

function getDocIcon(type) {
  const icons = { pdf: '📄', docx: '📝', url: '🔗', txt: '📃', doc: '📝' }
  return icons[type?.toLowerCase()] || '📁'
}

function formatBytes(bytes) {
  if (!bytes) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

export default function KnowledgePage() {
  const [docs, setDocs] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')

  useEffect(() => { load() }, [])

  const load = async () => {
    setLoading(true)
    try {
      const { data } = await listDocuments()
      setDocs(data)
    } catch {
      toast.error('Failed to load documents')
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async (id, name) => {
    if (!confirm(`Delete "${name}"? This cannot be undone.`)) return
    try {
      await deleteDocument(id)
      setDocs(prev => prev.filter(d => d.id !== id))
      toast.success('Document deleted')
    } catch {
      toast.error('Delete failed')
    }
  }

  const scopes = ['all', 'org', 'team', 'personal']
  const filtered = filter === 'all' ? docs : docs.filter(d => d.scope === filter)

  const stats = {
    total: docs.length,
    ready: docs.filter(d => d.status === 'ready').length,
    chunks: docs.reduce((sum, d) => sum + (d.chunk_count || 0), 0),
  }

  return (
    <>
      <div className="page-header">
        <BookOpen size={18} style={{ color: 'var(--brand-purple-light)' }} />
        <h1>Knowledge Base</h1>
        <span className="header-sep">|</span>
        <span className="header-desc">
          {stats.total} documents · {stats.chunks.toLocaleString()} chunks
        </span>
        <button
          className="icon-btn"
          onClick={load}
          title="Refresh"
          style={{ marginLeft: 'auto' }}
        >
          <RefreshCw size={14} />
        </button>
      </div>

      <div className="page-body">
        {/* Stats row */}
        <div style={{ display: 'flex', gap: 12, marginBottom: 20 }}>
          {[
            { label: 'Documents', value: stats.total, color: 'var(--brand-purple-light)' },
            { label: 'Ready', value: stats.ready, color: 'var(--brand-green)' },
            { label: 'Chunks Indexed', value: stats.chunks.toLocaleString(), color: 'var(--brand-blue)' },
          ].map(s => (
            <div key={s.label} style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-md)',
              padding: '12px 20px',
              flex: 1,
            }}>
              <div style={{ fontSize: 22, fontWeight: 800, color: s.color, fontFamily: 'var(--font-mono)' }}>
                {s.value}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', marginTop: 2 }}>
                {s.label}
              </div>
            </div>
          ))}
        </div>

        {/* Filter tabs */}
        <div style={{ display: 'flex', gap: 6, marginBottom: 16 }}>
          {scopes.map(s => (
            <button
              key={s}
              onClick={() => setFilter(s)}
              style={{
                padding: '5px 14px',
                borderRadius: 'var(--radius-full)',
                border: `1px solid ${filter === s ? 'var(--brand-purple)' : 'var(--border-subtle)'}`,
                background: filter === s ? 'rgba(108,92,231,0.15)' : 'none',
                color: filter === s ? 'var(--brand-purple-light)' : 'var(--text-muted)',
                fontSize: 13,
                fontWeight: filter === s ? 600 : 400,
                cursor: 'pointer',
                textTransform: 'capitalize',
              }}
            >
              {s === 'all' ? 'All' : s === 'org' ? '🌐 Org' : s === 'team' ? '👥 Team' : '🔒 Personal'}
            </button>
          ))}
        </div>

        {/* Document list */}
        {loading ? (
          <div className="empty-state">
            <div style={{ fontSize: 30 }}>⏳</div>
            <div className="empty-title">Loading knowledge base...</div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">📭</div>
            <div className="empty-title">No documents yet</div>
            <div className="empty-desc">
              Upload PDFs, DOCX files, or ingest URLs to build your knowledge base.
            </div>
          </div>
        ) : (
          <div className="doc-list">
            {filtered.map(doc => (
              <div key={doc.id} className="doc-card">
                <div className={`doc-icon ${doc.type || 'pdf'}`}>
                  {getDocIcon(doc.type)}
                </div>
                <div className="doc-info">
                  <div className="doc-name" title={doc.name}>{doc.name}</div>
                  <div className="doc-meta">
                    <span>{formatBytes(doc.size_bytes)}</span>
                    {doc.chunk_count > 0 && <><span>·</span><span>{doc.chunk_count} chunks</span></>}
                    <span>·</span>
                    <span style={{ textTransform: 'capitalize' }}>{doc.scope}</span>
                    <span>·</span>
                    <span>{new Date(doc.created_at).toLocaleDateString()}</span>
                  </div>
                  {doc.tags && doc.tags.length > 0 && (
                    <div className="doc-tags">
                      {doc.tags.map(t => <span key={t} className="tag-chip">{t}</span>)}
                    </div>
                  )}
                </div>
                <div className="doc-status-area" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8 }}>
                  <div className={`doc-status ${doc.status}`}>
                    <div className="status-dot" />
                    {doc.status === 'ready' ? 'Ready' : doc.status === 'processing' ? 'Processing' : 'Failed'}
                  </div>
                </div>
                <div className="doc-actions">
                  <button
                    className="icon-btn"
                    onClick={() => handleDelete(doc.id, doc.name)}
                    title="Delete document"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  )
}
