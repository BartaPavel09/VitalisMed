import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertCircle, Lock, Mail } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { AsclepiusIcon } from '../../components/MedicalIcons'
import { extractApiError } from '../../utils/apiError'

/**
 * User login page supporting patient, doctor, and administrator credentials.
 *
 * @return {JSX.Element} Rendered login form interface.
 */
export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const { login } = useAuth()
  const navigate = useNavigate()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSubmitting(true)

    try {
      await login(email, password)
      navigate('/dashboard')
    } catch (err) {
      setError(extractApiError(err, 'Authentication failed. Please verify credentials.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-page px-4 py-12">
      <div className="card w-full max-w-md p-6 sm:p-8">
        <div className="mb-6">
          <AsclepiusIcon className="h-6 w-6 text-primary" />
          <h1 className="mt-4 text-2xl font-medium tracking-[-0.02em] text-ink">
            Login to VitalisMed
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Access your appointments, medical history, and prescriptions
          </p>
        </div>

        {error && (
          <div className="alert-error mb-6">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="mb-1.5 block text-sm font-medium text-ink">
              Email address
            </label>
            <div className="relative">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-ink-muted">
                <Mail className="h-4 w-4" strokeWidth={1.5} />
              </div>
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="input-field pl-9"
              />
            </div>
          </div>

          <div>
            <label htmlFor="login-password" className="mb-1.5 block text-sm font-medium text-ink">
              Password
            </label>
            <div className="relative">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-ink-muted">
                <Lock className="h-4 w-4" strokeWidth={1.5} />
              </div>
              <input
                id="login-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="input-field pl-9"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="btn-primary mt-2 w-full"
          >
            {submitting ? 'Logging in...' : 'Login'}
          </button>
        </form>

        <p className="mt-6 border-t border-line pt-5 text-sm text-ink-secondary">
          New patient?{' '}
          <Link to="/register" className="font-medium text-primary-hover hover:text-primary">
            Register
          </Link>
        </p>
      </div>
    </div>
  )
}
