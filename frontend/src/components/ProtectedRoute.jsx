import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

/**
 * Route guard restricting access to authenticated users with specified roles.
 *
 * @param {Object} props - Component properties.
 * @param {React.ReactNode} props.children - Child elements to display when authorized.
 * @param {string[]} [props.allowedRoles] - Optional list of authorized roles.
 * @return {JSX.Element} Protected component or navigation redirect.
 */
export default function ProtectedRoute({ children, allowedRoles = [] }) {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f5f0]">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#e4e0d8] border-t-[#1d4ed8]"></div>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    return <Navigate to="/" replace />
  }

  return children
}
