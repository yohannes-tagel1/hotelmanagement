// This file will manage the user's authentication state throughout the application.

// It will store:
// - Login status.
// - JWT token.
// - User information.
// - User role.
// - Logout functionality.
// We will connect the exact login response fields after checking your backend's actual login response. We should not guess its structure.



import { create } from 'zustand'

// Read saved user information safely
const getSavedUser = () => {
  try {
    const savedUser = localStorage.getItem('user')
    return savedUser ? JSON.parse(savedUser) : null
  } catch {
    return null
  }
}

// Authentication store
const useAuthStore = create((set) => ({
  token: localStorage.getItem('token') || null,

  user: getSavedUser(),

  isAuthenticated: Boolean(localStorage.getItem('token')),

  // Save login information
  setAuth: (token, user) => {
    localStorage.setItem('token', token)
    localStorage.setItem('user', JSON.stringify(user))

    set({
      token,
      user,
      isAuthenticated: true,
    })
  },

  // Clear login information
  logout: () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')

    set({
      token: null,
      user: null,
      isAuthenticated: false,
    })
  },
}))

export default useAuthStore
