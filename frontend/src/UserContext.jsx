import React, { createContext, useContext, useState, useEffect } from 'react'
import { listUsers, updateUser } from './api'

const UserContext = createContext(null)

const INDIA_OFFICES = [
  'Hyderabad', 'Bangalore', 'Chennai', 'Pune', 'Mumbai',
  'Delhi', 'Kolkata', 'Ahmedabad', 'Noida', 'Gurgaon',
  'Kochi', 'Jaipur', 'Chandigarh', 'Bhubaneswar', 'Mysore',
]

export function UserProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null)
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadUsers()
  }, [])

  const loadUsers = async () => {
    try {
      const { data } = await listUsers()
      setUsers(data)
      // Default to first user
      const saved = localStorage.getItem('kb_user_id')
      const found = data.find(u => u.id === saved) || data[0]
      setCurrentUser(found)
    } catch (e) {
      // Fallback if backend not running
      const fallback = {
        id: 'user_001',
        name: 'Demo User',
        location: 'Hyderabad',
        department: 'Engineering',
        team: 'backend',
      }
      setCurrentUser(fallback)
      setUsers([fallback])
    } finally {
      setLoading(false)
    }
  }

  const switchUser = (userId) => {
    const user = users.find(u => u.id === userId)
    if (user) {
      setCurrentUser(user)
      localStorage.setItem('kb_user_id', userId)
    }
  }

  const updateCurrentUser = async (updates) => {
    if (!currentUser) return
    const { data } = await updateUser(currentUser.id, updates)
    setCurrentUser(data)
    setUsers(prev => prev.map(u => u.id === data.id ? data : u))
  }

  return (
    <UserContext.Provider value={{ currentUser, users, loading, switchUser, updateCurrentUser, INDIA_OFFICES }}>
      {children}
    </UserContext.Provider>
  )
}

export const useUser = () => useContext(UserContext)
