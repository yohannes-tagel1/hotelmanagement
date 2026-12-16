
// Now we will protect pages that require users to log in
// How does it work?
// - If the user is logged in, they can access the protected page.
// - If the user is not logged in, they are redirected to /login.
// // - Outlet displays the protected page.


import { Navigate, Outlet } from 'react-router-dom'
import useAuth from '../hooks/useAuth'
import { ROUTES } from '../constants/routes'

function ProtectedRoute() {
  const { isAuthenticated } = useAuth()

  if (!isAuthenticated) {
    return <Navigate to={ROUTES.LOGIN} replace />
  }

  return <Outlet />
}

export default ProtectedRoute
