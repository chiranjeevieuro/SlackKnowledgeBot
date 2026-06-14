import React, { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { Upload, Link, FileText, Loader2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { uploadDocument, ingestUrl, getDocumentStatus } from '../api'
import { useUser } from '../UserContext'

const SCOPE_OPTIONS = [
  { value: 'org', label: '🌐 Organisation — everyone can access' },
  { value: 'team', label: '👥 Team — only your team' },
  { value: 'personal', label: '🔒 Personal — only you' },
]

const TEAM_OPTIONS = ['engineering', 'hr', 'finance', 'sales', 'general', 'backend', 'frontend']

function UploadProgress({ file, status, chunks, tags }) {
  return (
    <div style={{
      background: 'var(--bg-card)',
      border: '1px solid var(--border-subtle)',
      borderRadius: 'var(--radius-md)',
      padding: '14px 16px',
      marginTop: 12,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <span style={{ fontSize: 20 }}>
          {status === 'ready' ? '✅' : status === 'failed' ? '❌' : '⏳'}
        </span>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>{file}</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
            {status === 'ready' && `✅ Ready · ${chunks} chunks indexed`}
            {status === 'processing' && 'Processing...'}
            {status === 'failed' && 'Failed to process'}
          </div>
          {tags && tags.length > 0 && (
            <div className="doc-tags" style={{ marginTop: 6 }}>
              {tags.map(t => <span key={t} className="tag-chip">{t}</span>)}
            </div>
          )}
        </div>
      </div>
      {status === 'processing' && (
        <div className="progress-bar" style={{ marginTop: 10 }}>
          <div className="progress-fill" />
        </div>
      )}
    </div>
  )
}

export default function UploadPage() {
  const { currentUser } = useUser()
  const [scope, setScope] = useState('org')
  const [team, setTeam] = useState(currentUser?.team || 'general')
  const [urlInput, setUrlInput] = useState('')
  const [uploading, setUploading] = useState(false)
  const [uploads, setUploads] = useState([])

  const pollStatus = async (docId, filename) => {
    const maxAttempts = 40
    for (let i = 0; i < maxAttempts; i++) {
      await new Promise(r => setTimeout(r, 2000))
      try {
        const { data } = await getDocumentStatus(docId)
        setUploads(prev =>
          prev.map(u =>
            u.docId === docId
              ? { ...u, status: data.status, chunks: data.chunk_count, tags: data.tags }
              : u
          )
        )
        if (data.status === 'ready') {
          toast.success(`✅ "${filename}" is ready!`)
          return
        }
        if (data.status === 'failed') {
          toast.error(`❌ Failed to process "${filename}"`)
          return
        }
      } catch {}
    }
  }

  const onDrop = useCallback(async (acceptedFiles) => {
    for (const file of acceptedFiles) {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('scope', scope)
      formData.append('team', team)
      formData.append('uploader_id', currentUser?.id || 'user_001')

      const uploadEntry = {
        docId: null,
        filename: file.name,
        status: 'uploading',
        chunks: 0,
        tags: [],
      }

      setUploads(prev => [uploadEntry, ...prev])
      setUploading(true)

      try {
        const { data } = await uploadDocument(formData)
        setUploads(prev =>
          prev.map((u, i) =>
            i === 0 && u.filename === file.name
              ? { ...u, docId: data.doc_id, status: 'processing' }
              : u
          )
        )
        toast.success(`📤 "${file.name}" uploaded, processing...`)
        pollStatus(data.doc_id, file.name)
      } catch (err) {
        setUploads(prev =>
          prev.map((u, i) =>
            i === 0 && u.filename === file.name ? { ...u, status: 'failed' } : u
          )
        )
        toast.error(`Upload failed: ${err.message}`)
      } finally {
        setUploading(false)
      }
    }
  }, [scope, team, currentUser])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/pdf': ['.pdf'],
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
      'text/plain': ['.txt'],
    },
    maxSize: 50 * 1024 * 1024,
  })

  const handleUrlIngest = async () => {
    if (!urlInput.trim()) return
    setUploading(true)

    const entry = { docId: null, filename: urlInput, status: 'uploading', chunks: 0, tags: [] }
    setUploads(prev => [entry, ...prev])

    try {
      const { data } = await ingestUrl({
        url: urlInput,
        scope,
        team,
        uploader_id: currentUser?.id || 'user_001',
      })
      setUploads(prev =>
        prev.map((u, i) =>
          i === 0 ? { ...u, docId: data.doc_id, status: 'processing' } : u
        )
      )
      toast.success('🔗 URL queued for ingestion')
      setUrlInput('')
      pollStatus(data.doc_id, urlInput)
    } catch (err) {
      toast.error(`URL ingestion failed: ${err.message}`)
    } finally {
      setUploading(false)
    }
  }

  return (
    <>
      <div className="page-header">
        <Upload size={18} style={{ color: 'var(--brand-purple-light)' }} />
        <h1>Upload Documents</h1>
        <span className="header-sep">|</span>
        <span className="header-desc">PDF, DOCX, TXT, or URLs</span>
      </div>

      <div className="page-body">
        <div className="upload-grid">
          {/* Left: Drop zone */}
          <div>
            <div
              {...getRootProps()}
              className={`dropzone-area ${isDragActive ? 'active' : ''}`}
            >
              <input {...getInputProps()} />
              <div className="dropzone-icon">
                <Upload size={28} />
              </div>
              <div className="dropzone-title">
                {isDragActive ? 'Drop files here...' : 'Drop files or click to browse'}
              </div>
              <div className="dropzone-subtitle">
                Upload documents to the knowledge base
              </div>
              <div className="dropzone-formats">
                <span className="format-chip">.PDF</span>
                <span className="format-chip">.DOCX</span>
                <span className="format-chip">.TXT</span>
              </div>
              {uploading && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--brand-purple-light)', fontSize: 13 }}>
                  <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} />
                  Processing...
                </div>
              )}
            </div>

            {/* URL Ingestion */}
            <div style={{ marginTop: 16 }}>
              <div className="form-label" style={{ marginBottom: 6 }}>Ingest from URL</div>
              <div className="url-input-row">
                <input
                  className="form-input"
                  placeholder="https://example.com/policy.html"
                  value={urlInput}
                  onChange={e => setUrlInput(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleUrlIngest()}
                />
                <button
                  className="btn btn-primary"
                  onClick={handleUrlIngest}
                  disabled={!urlInput.trim() || uploading}
                  style={{ padding: '9px 14px', whiteSpace: 'nowrap' }}
                >
                  <Link size={14} />
                  Ingest
                </button>
              </div>
            </div>

            {/* Upload progress */}
            {uploads.map((u, i) => (
              <UploadProgress
                key={i}
                file={u.filename}
                status={u.status}
                chunks={u.chunks}
                tags={u.tags}
              />
            ))}
          </div>

          {/* Right: Options */}
          <div className="upload-options">
            <div style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-md)',
              padding: 20,
            }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 16 }}>
                Upload Settings
              </div>

              <div className="form-group">
                <label className="form-label">Access Scope</label>
                <select
                  className="form-select"
                  value={scope}
                  onChange={e => setScope(e.target.value)}
                >
                  {SCOPE_OPTIONS.map(o => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>

              {scope === 'team' && (
                <div className="form-group" style={{ marginTop: 12 }}>
                  <label className="form-label">Team</label>
                  <select
                    className="form-select"
                    value={team}
                    onChange={e => setTeam(e.target.value)}
                  >
                    {TEAM_OPTIONS.map(t => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
              )}

              {/* What happens */}
              <div style={{
                marginTop: 20,
                padding: '12px 14px',
                background: 'rgba(108,92,231,0.06)',
                borderRadius: 'var(--radius-sm)',
                borderLeft: '3px solid var(--brand-purple)',
              }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--brand-purple-light)', marginBottom: 6 }}>
                  What happens when you upload?
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.6 }}>
                  📄 Text extracted from document<br />
                  ✂️ Split into chunks (800 tokens)<br />
                  🔢 Embeddings generated locally<br />
                  🗄️ Stored in ChromaDB vector store<br />
                  🏷️ Auto-tagged by AI<br />
                  ✅ Ready for questions in seconds
                </div>
              </div>
            </div>

            {/* Tips */}
            <div style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-md)',
              padding: 20,
            }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 12 }}>
                💡 Recommended Documents to Upload
              </div>
              {[
                '📋 HR Policy 2025.pdf',
                '🗓️ Holiday Calendar 2025.pdf',
                '🖥️ VPN Setup Guide.pdf',
                '✈️ Travel & Reimbursement Policy.pdf',
                '🚀 Employee Onboarding Guide.pdf',
              ].map((doc, i) => (
                <div key={i} style={{
                  fontSize: 13,
                  color: 'var(--text-secondary)',
                  padding: '5px 0',
                  borderBottom: i < 4 ? '1px solid var(--border-subtle)' : 'none',
                }}>
                  {doc}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
