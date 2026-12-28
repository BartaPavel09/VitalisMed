import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertCircle, Lock, Mail, Phone, User } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { AsclepiusIcon } from '../../components/MedicalIcons'
import { extractApiError, sanitizePhoneInput } from '../../utils/apiError'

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
    setFormData((prev) => ({
      ...prev,
      [name]: name === 'phone' ? sanitizePhoneInput(value) : value
    }))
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
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-[#f7f5f0] px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-[#e4e0d8] bg-white p-6 sm:p-8 shadow-[0_1px_2px_rgba(25,27,26,0.04)]">
        <div className="mb-6">
          <AsclepiusIcon className="h-6 w-6 text-[#1d4ed8]" />
          <h1 className="mt-4 text-2xl font-medium tracking-[-0.02em] text-[#191b1a]">
            Create patient account
          </h1>
          <p className="mt-1 text-sm text-[#525450]">
            Register to schedule medical appointments and triage symptoms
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
            <label htmlFor="reg-name" className="mb-1.5 block text-sm font-medium text-[#191b1a]">
              Full name
            </label>
            <div className="relative">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-[#6e706a]">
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
                className="h-10 w-full rounded-lg border border-[#e4e0d8] bg-white pl-9 pr-3 text-sm text-[#191b1a] placeholder:text-[#8c8e87] transition-colors duration-150 focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-email" className="mb-1.5 block text-sm font-medium text-[#191b1a]">
              Email address
            </label>
            <div className="relative">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-[#6e706a]">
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
                className="h-10 w-full rounded-lg border border-[#e4e0d8] bg-white pl-9 pr-3 text-sm text-[#191b1a] placeholder:text-[#8c8e87] transition-colors duration-150 focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-phone" className="mb-1.5 block text-sm font-medium text-[#191b1a]">
              Phone number (optional)
            </label>
            <div className="relative">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-[#6e706a]">
                <Phone className="h-4 w-4" strokeWidth={1.5} />
              </div>
              <input
                id="reg-phone"
                type="tel"
                name="phone"
                inputMode="tel"
                pattern="^\+?[\d\s\-()]{7,20}$"
                title="Enter 7-15 digits (e.g. +40 700 000 000)"
                value={formData.phone}
                onChange={handleChange}
                placeholder="+40 700 000 000"
                className="h-10 w-full rounded-lg border border-[#e4e0d8] bg-white pl-9 pr-3 text-sm text-[#191b1a] placeholder:text-[#8c8e87] transition-colors duration-150 focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="reg-password" className="mb-1.5 block text-sm font-medium text-[#191b1a]">
                Password
              </label>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-[#6e706a]">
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
                  className="h-10 w-full rounded-lg border border-[#e4e0d8] bg-white pl-9 pr-3 text-sm text-[#191b1a] placeholder:text-[#8c8e87] transition-colors duration-150 focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
                />
              </div>
            </div>

            <div>
              <label htmlFor="reg-confirm" className="mb-1.5 block text-sm font-medium text-[#191b1a]">
                Confirm password
              </label>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-[#6e706a]">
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
                  className="h-10 w-full rounded-lg border border-[#e4e0d8] bg-white pl-9 pr-3 text-sm text-[#191b1a] placeholder:text-[#8c8e87] transition-colors duration-150 focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="mt-2 h-10 w-full rounded-lg bg-[#1d4ed8] text-sm font-medium text-white transition-[background-color,transform] duration-150 hover:bg-[#1e40af] active:scale-[0.98] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]/40 focus-visible:ring-offset-2"
          >
            {submitting ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        <p className="mt-6 border-t border-[#e4e0d8] pt-5 text-sm text-[#525450]">
          Already registered?{' '}
          <Link to="/login" className="font-medium text-[#1e40af] hover:text-[#1d4ed8]">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  )
}
