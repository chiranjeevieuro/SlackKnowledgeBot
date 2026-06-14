import React, { useState, useRef, useEffect } from 'react'
import { Send, Trash2, Zap, Copy } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import { askQuestion, submitFeedback, clearMemory } from '../api'
import { useUser } from '../UserContext'
import toast from 'react-hot-toast'

const SUGGESTIONS = [
  'What is the maternity leave policy?',
  'How do I raise a VPN request?',
  'What are the holidays in Hyderabad this month?',
  'What is the travel reimbursement process?',
  'How many annual leaves do we get?',
]

function ThinkingIndicator() {
  return (
    <div className="thinking-indicator fade-in">
      <div style={{ width: 36, height: 36, background: 'var(--gradient-brand)', borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        🤖
      </div>
      <div>
        <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--brand-purple-light)', marginRight: 8 }}>KnowledgeBot</span>
        <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>is thinking</span>
      </div>
      <div className="thinking-dots">
        <div className="thinking-dot" />
        <div className="thinking-dot" />
        <div className="thinking-dot" />
      </div>
    </div>
  )
}

function Message({ msg, onFeedback }) {
  const isBot = msg.role === 'bot'
  const time = new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

  const handleCopy = () => {
    // Strip the "📄 Source: ..." part before copying
    const textToCopy = msg.content.replace(/\s*📄 Source:[\s\S]*$/, '').trim()
    navigator.clipboard.writeText(textToCopy)
    toast.success('Copied to clipboard', {
      style: { background: 'var(--bg-card)', color: 'var(--text-primary)' }
    })
  }

  return (
    <div className="chat-message fade-in" style={{ position: 'relative' }}>
      <div className={`message-avatar ${isBot ? 'bot-msg' : 'user-msg'}`}>
        {isBot ? '🤖' : msg.userInitials || '👤'}
      </div>
      <div className="message-body">
        <div className="message-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <span className={`message-author ${isBot ? 'bot' : ''}`}>
              {isBot ? 'KnowledgeBot' : msg.userName || 'You'}
            </span>
            <span className="message-time">{time}</span>
          </div>
          {isBot && (
            <button
              className="icon-btn"
              onClick={handleCopy}
              title="Copy to clipboard"
              style={{ padding: '2px 6px', opacity: 0.6 }}
            >
              <Copy size={13} />
            </button>
          )}
        </div>

        <div className="message-text">
          <ReactMarkdown>{msg.content}</ReactMarkdown>
        </div>

        {/* Sources */}
        {isBot && msg.sources && msg.sources.length > 0 && (
          <div className="message-sources">
            {msg.sources.map((s, i) => (
              <div key={i} className="source-tag">
                <div className="source-dot" />
                {s.doc_name} · Page {s.page}
                <span style={{ opacity: 0.5, marginLeft: 4 }}>({Math.round(s.similarity * 100)}% match)</span>
              </div>
            ))}
          </div>
        )}

        {/* Feedback & Quick Actions */}
        {isBot && msg.queryId && (
          <div className="message-footer" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 }}>
            <div className="message-feedback" style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <button
                className={`feedback-btn positive ${msg.feedback === 'up' ? 'selected-positive' : ''}`}
                onClick={() => onFeedback(msg.queryId, true, msg.id)}
                title="Helpful"
              >
                👍
              </button>
              <button
                className={`feedback-btn negative ${msg.feedback === 'down' ? 'selected-negative' : ''}`}
                onClick={() => onFeedback(msg.queryId, false, msg.id)}
                title="Not helpful"
              >
                👎
              </button>
              {msg.latency && (
                <span className="latency-badge">⚡ {msg.latency}ms</span>
              )}
            </div>
            
            {/* HR Quick Actions */}
            <div className="quick-actions" style={{ display: 'flex', gap: 8 }}>
              <button 
                onClick={() => msg.onQuickAction && msg.onQuickAction("Draft a professional email to employees explaining the policy mentioned in your previous answer. Include a Subject line.")}
                className="btn btn-secondary"
                style={{ padding: '4px 10px', fontSize: 11 }}
              >
                ✉️ Draft Email
              </button>
              <button 
                onClick={() => msg.onQuickAction && msg.onQuickAction("Draft a short, friendly Slack announcement to employees explaining the policy from your previous answer.")}
                className="btn btn-secondary"
                style={{ padding: '4px 10px', fontSize: 11 }}
              >
                💬 Draft Slack Msg
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default function ChatPage() {
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const messagesEndRef = useRef(null)
  const inputRef = useRef(null)
  const { currentUser } = useUser()

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  const userInitials = currentUser?.name
    ? currentUser.name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()
    : 'U'

  const handleSend = async (question) => {
    const q = (question || input).trim()
    if (!q || loading) return

    const userMsg = {
      id: Date.now().toString(),
      role: 'user',
      content: q,
      userName: currentUser?.name || 'You',
      userInitials,
      timestamp: new Date().toISOString(),
    }

    setMessages(prev => [...prev, userMsg])
    setInput('')
    setLoading(true)

    try {
      const { data } = await askQuestion({
        question: q,
        user_id: currentUser?.id || 'user_001',
        user_location: currentUser?.location || 'Hyderabad',
        user_team: currentUser?.team || 'general',
      })

      const botMsg = {
        id: (Date.now() + 1).toString(),
        role: 'bot',
        content: data.answer,
        sources: data.sources || [],
        queryId: data.query_id,
        latency: data.latency_ms,
        timestamp: new Date().toISOString(),
        onQuickAction: (actionText) => handleSend(actionText),
      }
      setMessages(prev => [...prev, botMsg])
    } catch (err) {
      const errMsg = {
        id: (Date.now() + 1).toString(),
        role: 'bot',
        content: '⚠️ Unable to connect to the backend. Make sure the FastAPI server is running on port 8000.',
        sources: [],
        timestamp: new Date().toISOString(),
      }
      setMessages(prev => [...prev, errMsg])
      toast.error('Backend connection failed')
    } finally {
      setLoading(false)
      inputRef.current?.focus()
    }
  }

  const handleFeedback = async (queryId, helpful, msgId) => {
    try {
      await submitFeedback({ query_id: queryId, helpful })
      setMessages(prev =>
        prev.map(m =>
          m.id === msgId ? { ...m, feedback: helpful ? 'up' : 'down' } : m
        )
      )
      toast.success(helpful ? 'Thanks for the feedback! 👍' : 'We\'ll improve! 👎', {
        style: { background: 'var(--bg-card)', color: 'var(--text-primary)' }
      })
    } catch {}
  }

  const handleClearMemory = async () => {
    try {
      await clearMemory(currentUser?.id || 'user_001')
      setMessages([])
      toast.success('Conversation cleared')
    } catch {}
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  return (
    <>
      {/* Page Header */}
      <div className="page-header">
        <span style={{ fontSize: 18 }}>🤖</span>
        <h1>KnowledgeBot</h1>
        <span className="header-sep">|</span>
        <span className="header-desc">
          Ask questions · Get cited answers from company documents
        </span>
        {messages.length > 0 && (
          <button
            className="icon-btn"
            onClick={handleClearMemory}
            title="Clear conversation"
            style={{ marginLeft: 'auto', borderColor: 'var(--border-medium)', color: 'var(--text-muted)' }}
          >
            <Trash2 size={14} />
          </button>
        )}
      </div>

      {/* Chat Layout */}
      <div className="chat-layout">
        <div className="chat-messages">
          {/* Welcome state */}
          {messages.length === 0 && !loading && (
            <div className="welcome-message fade-in">
              <div className="welcome-robot">🤖</div>
              <div className="welcome-title">Hello, {currentUser?.name?.split(' ')[0] || 'there'}! 👋</div>
              <div className="welcome-subtitle">
                I'm KnowledgeBot. Ask me anything about company policies, guides, and procedures.
                I'll answer only from uploaded company documents with citations.
              </div>
              <div className="suggestion-chips">
                {SUGGESTIONS.map((s, i) => (
                  <div key={i} className="suggestion-chip" onClick={() => handleSend(s)}>
                    {s}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Day label */}
          {messages.length > 0 && (
            <div className="chat-day-label">Today</div>
          )}

          {/* Messages */}
          {messages.map(msg => (
            <Message key={msg.id} msg={msg} onFeedback={handleFeedback} />
          ))}

          {/* Thinking */}
          {loading && <ThinkingIndicator />}

          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <div className="chat-input-area">
          <div className="chat-input-wrapper">
            <textarea
              ref={inputRef}
              className="chat-input"
              placeholder={`Ask KnowledgeBot anything... (${currentUser?.location || 'Hyderabad'})`}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              rows={1}
              disabled={loading}
            />
            <button
              className="send-btn"
              onClick={() => handleSend()}
              disabled={!input.trim() || loading}
              title="Send (Enter)"
            >
              <Send size={16} />
            </button>
          </div>
          <div className="input-hint">
            <Zap size={10} style={{ display: 'inline', marginRight: 4, color: 'var(--brand-yellow)' }} />
            Answers grounded in uploaded documents · Shift+Enter for new line
          </div>
        </div>
      </div>
    </>
  )
}
