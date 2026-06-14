import axios from 'axios'

const api = axios.create({
  baseURL: '/api',
  timeout: 60000,
})

// Documents
export const uploadDocument = (formData, onProgress) =>
  api.post('/documents/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: onProgress,
  })

export const ingestUrl = (payload) => api.post('/documents/url', payload)
export const listDocuments = () => api.get('/documents')
export const deleteDocument = (id) => api.delete(`/documents/${id}`)
export const getDocumentStatus = (id) => api.get(`/documents/${id}/status`)

// Query
export const askQuestion = (payload) => api.post('/query/ask', payload)
export const submitFeedback = (payload) => api.post('/query/feedback', payload)
export const getQueryHistory = (userId) => api.get('/query/history', { params: { user_id: userId } })
export const getAnalytics = () => api.get('/query/analytics')
export const clearMemory = (userId) => api.post('/query/clear-memory', null, { params: { user_id: userId } })

// Users
export const listUsers = () => api.get('/users')
export const updateUser = (userId, data) => api.patch(`/users/${userId}`, data)

export default api
