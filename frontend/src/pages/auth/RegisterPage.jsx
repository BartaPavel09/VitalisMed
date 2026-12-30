import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertCircle, Lock, Mail, User } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { AsclepiusIcon } from '../../components/MedicalIcons'
import PhoneInput from '../../components/PhoneInput'
import { extractApiError } from '../../utils/apiError'

/**
 * Patient registration form component.
 *
 * @return {JSX.Element} Rendered registration form interface.
 */
export default function RegisterPage() {
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: ''
  })
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const { register, login } = useAuth()
  const navigate = useNavigate()

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    if (formData.password.length < 6) {
      setError('Password must contain at least 6 characters.')
      return
    }

    setSubmitting(true)

    try {
      await register({
        email: formData.email,
        password: formData.password,
        full_name: formData.fullName,
        phone_number: formData.phone || null
      })

      await login(formData.email, formData.password)
      navigate('/dashboard')
    } catch (err) {
      setError(extractApiError(err, 'Registration failed. Please review inputs.'))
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
            Register
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Register to schedule medical appointments and triage symptoms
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
            <label htmlFor="reg-name" className="mb-1.5 block text-sm font-medium text-ink">
              Full name
            </label>
            <div className="relative">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-ink-muted">
                <User className="h-4 w-4" strokeWidth={1.5} />
              </div>
              <input
                id="reg-name"
                type="text"
                name="fullName"
                required
                value={formData.fullName}
                onChange={handleChange}
                placeholder="Jane Doe"
                className="input-field pl-9"
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-email" className="mb-1.5 block text-sm font-medium text-ink">
              Email address
            </label>
            <div className="relative">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-ink-muted">
                <Mail className="h-4 w-4" strokeWidth={1.5} />
              </div>
              <input
                id="reg-email"
                type="email"
                name="email"
                required
                value={formData.email}
                onChange={handleChange}
                placeholder="name@example.com"
                className="input-field pl-9"
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-phone" className="mb-1.5 block text-sm font-medium text-ink">
              Phone number (optional)
            </label>
            <PhoneInput
              id="reg-phone"
              value={formData.phone}
              onChange={(nextValue) => setFormData((prev) => ({ ...prev, phone: nextValue }))}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="reg-password" className="mb-1.5 block text-sm font-medium text-ink">
                Password
              </label>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-ink-muted">
                  <Lock className="h-4 w-4" strokeWidth={1.5} />
                </div>
                <input
                  id="reg-password"
                  type="password"
                  name="password"
                  required
                  value={formData.password}
                  onChange={handleChange}
                  placeholder="Min. 6 characters"
                  className="input-field pl-9"
                />
              </div>
            </div>

            <div>
              <label htmlFor="reg-confirm" className="mb-1.5 block text-sm font-medium text-ink">
                Confirm password
              </label>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-ink-muted">
                  <Lock className="h-4 w-4" strokeWidth={1.5} />
                </div>
                <input
                  id="reg-confirm"
                  type="password"
                  name="confirmPassword"
                  required
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  placeholder="Repeat password"
                  className="input-field pl-9"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="btn-primary mt-2 w-full"
          >
            {submitting ? 'Registering...' : 'Register'}
          </button>
        </form>

        <p className="mt-6 border-t border-line pt-5 text-sm text-ink-secondary">
          Already registered?{' '}
          <Link to="/login" className="font-medium text-primary-hover hover:text-primary">
            Login
          </Link>
        </p>
      </div>
    </div>
  )
}
