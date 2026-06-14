import React, { useState, useEffect } from 'react'
import { BarChart2, MessageSquare, ThumbsUp, Zap, FileText, Users } from 'lucide-react'
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  LineChart, Line, CartesianGrid,
} from 'recharts'
import { getAnalytics } from '../api'

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload?.length) {
    return (
      <div style={{
        background: 'var(--bg-card)',
        border: '1px solid var(--border-medium)',
        borderRadius: 8,
        padding: '8px 12px',
        fontSize: 12,
      }}>
        <p style={{ color: 'var(--text-muted)', marginBottom: 4 }}>{label}</p>
        {payload.map(p => (
          <p key={p.name} style={{ color: p.color }}>{p.name}: {p.value}</p>
        ))}
      </div>
    )
  }
  return null
}

export default function AnalyticsPage() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getAnalytics()
      .then(r => setData(r.data))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div className="empty-state" style={{ height: '100%' }}>
        <div style={{ fontSize: 30 }}>⏳</div>
        <div className="empty-title">Loading analytics...</div>
      </div>
    )
  }

  const stats = data || {}

  const feedbackData = [
    { name: '👍 Helpful', value: stats.helpful_count || 0, color: '#00b894' },
    { name: '👎 Not Helpful', value: stats.unhelpful_count || 0, color: '#e17055' },
    { name: '— No Feedback', value: (stats.total_queries || 0) - (stats.helpful_count || 0) - (stats.unhelpful_count || 0), color: '#636e72' },
  ].filter(d => d.value > 0)

  const recentQueries = stats.recent_queries || []

  return (
    <>
      <div className="page-header">
        <BarChart2 size={18} style={{ color: 'var(--brand-purple-light)' }} />
        <h1>Analytics</h1>
        <span className="header-sep">|</span>
        <span className="header-desc">Usage insights and query history</span>
      </div>

      <div className="page-body">
        {/* Stat Cards */}
        <div className="analytics-grid">
          <div className="stat-card purple">
            <MessageSquare size={20} className="stat-icon" />
            <div className="stat-value">{stats.total_queries || 0}</div>
            <div className="stat-label">Total Queries</div>
          </div>
          <div className="stat-card green">
            <ThumbsUp size={20} className="stat-icon" />
            <div className="stat-value">{stats.helpful_count || 0}</div>
            <div className="stat-label">Helpful Answers</div>
          </div>
          <div className="stat-card yellow">
            <Zap size={20} className="stat-icon" />
            <div className="stat-value">{Math.round(stats.avg_latency_ms || 0)}<span style={{ fontSize: 14 }}>ms</span></div>
            <div className="stat-label">Avg Response Time</div>
          </div>
          <div className="stat-card blue">
            <FileText size={20} className="stat-icon" />
            <div className="stat-value">{stats.doc_count || 0}</div>
            <div className="stat-label">Documents Ready</div>
          </div>
        </div>

        <div className="analytics-bottom">
          {/* Feedback Chart */}
          <div className="chart-card">
            <div className="chart-title">📊 Answer Quality Feedback</div>
            {feedbackData.length > 0 ? (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={feedbackData}>
                  <XAxis dataKey="name" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                    {feedbackData.map((entry, i) => (
                      <rect key={i} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="empty-state" style={{ padding: '32px 0' }}>
                <div style={{ fontSize: 28 }}>📊</div>
                <div className="empty-desc">No feedback yet. Ask some questions and rate the answers!</div>
              </div>
            )}
          </div>

          {/* Recent Queries */}
          <div className="chart-card">
            <div className="chart-title">💬 Recent Queries</div>
            {recentQueries.length === 0 ? (
              <div className="empty-state" style={{ padding: '32px 0' }}>
                <div style={{ fontSize: 28 }}>💬</div>
                <div className="empty-desc">No queries yet. Ask KnowledgeBot something!</div>
              </div>
            ) : (
              <div>
                {recentQueries.map((q, i) => (
                  <div key={i} className="query-row">
                    <div className="query-question">{q.question}</div>
                    <div className="query-meta">
                      <span>⚡ {q.latency_ms}ms</span>
                      <span>·</span>
                      <span>{new Date(q.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      {q.helpful === 1 && <span className="helpful-icon">👍</span>}
                      {q.helpful === 0 && <span className="helpful-icon">👎</span>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  )
}
