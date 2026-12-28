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
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-[#f7f5f0] px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-[#e4e0d8] bg-white p-6 sm:p-8 shadow-[0_1px_2px_rgba(25,27,26,0.04)]">
        <div className="mb-6">
          <AsclepiusIcon className="h-6 w-6 text-[#1d4ed8]" />
          <h1 className="mt-4 text-2xl font-medium tracking-[-0.02em] text-[#191b1a]">
            Sign in to VitalisMed
          </h1>
          <p className="mt-1 text-sm text-[#525450]">
            Access your appointments, medical history, and prescriptions
          </p>
        </div>

        {error && (
          <div className="mb-6 flex items-start gap-2.5 rounded-xl border border-[#fecaca] bg-[#fef2f2] p-3.5 text-sm text-[#b91c1c]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="mb-1.5 block text-sm font-medium text-[#191b1a]">
              Email address
            </label>
            <div className="relative">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-[#6e706a]">
                <Mail className="h-4 w-4" strokeWidth={1.5} />
              </div>
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="h-10 w-full rounded-lg border border-[#e4e0d8] bg-white pl-9 pr-3 text-sm text-[#191b1a] placeholder:text-[#8c8e87] transition-colors duration-150 focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
              />
            </div>
          </div>

          <div>
            <label htmlFor="login-password" className="mb-1.5 block text-sm font-medium text-[#191b1a]">
              Password
            </label>
            <div className="relative">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-[#6e706a]">
                <Lock className="h-4 w-4" strokeWidth={1.5} />
              </div>
              <input
                id="login-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="h-10 w-full rounded-lg border border-[#e4e0d8] bg-white pl-9 pr-3 text-sm text-[#191b1a] placeholder:text-[#8c8e87] transition-colors duration-150 focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="mt-2 h-10 w-full rounded-lg bg-[#1d4ed8] text-sm font-medium text-white transition-[background-color,transform] duration-150 hover:bg-[#1e40af] active:scale-[0.98] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]/40 focus-visible:ring-offset-2"
          >
            {submitting ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <p className="mt-6 border-t border-[#e4e0d8] pt-5 text-sm text-[#525450]">
          New patient?{' '}
          <Link to="/register" className="font-medium text-[#1e40af] hover:text-[#1d4ed8]">
            Create patient account
          </Link>
        </p>
      </div>
    </div>
  )
}
