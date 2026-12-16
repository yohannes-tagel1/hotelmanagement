// This is a custom React hook. It makes authentication information easier to access from any page or component.


import useAuthStore from '../stores/authStore'

function useAuth() {
  const token = useAuthStore((state) => state.token)
  const user = useAuthStore((state) => state.user)
  const isAuthenticated = useAuthStore(
    (state) => state.isAuthenticated
  )
  const setAuth = useAuthStore((state) => state.setAuth)
  const logout = useAuthStore((state) => state.logout)

  return {
    token,
    user,
    isAuthenticated,
    setAuth,
    logout,
    role: user?.role || null,
    businessId: user?.business_id || null,
  }
}

export default useAuth



// Instead of writing Zustand code in every page, we can simply use
// const { user, role, logout } = useAuth()
