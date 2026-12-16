
import { Navigate, Outlet } from 'react-router-dom'
import useAuthStore from '../stores/authStore'
import { ROUTES } from '../constants/routes'

function PermissionRoute({ requiredPermission }) {
  const user = useAuthStore((state) => state.user)

  const permissions = user?.permissions || []

  const hasPermission = permissions.includes(requiredPermission)

  if (!hasPermission) {
    return <Navigate to={ROUTES.UNAUTHORIZED} replace />
  }

  return <Outlet />
}

export default PermissionRoute
