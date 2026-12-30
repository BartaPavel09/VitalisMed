import { useState, useEffect } from 'react'
import { AlertCircle, ArrowLeft, CheckCircle2, Mail } from 'lucide-react'
import { Link } from 'react-router-dom'
import client from '../api/client'
import { useAuth } from '../context/AuthContext'
import PhoneInput from '../components/PhoneInput'
import { formatDate } from '../utils/dateFormat'
import { extractApiError } from '../utils/apiError'

/**
 * Shared profile page for all authenticated roles (admin, doctor, patient).
 *
 * @return {JSX.Element} User profile view and edit form.
 */
export default function ProfilePage() {
  const { user, updateUser } = useAuth()
  const [profile, setProfile] = useState(null)
  const [fullName, setFullName] = useState('')
  const [phoneNumber, setPhoneNumber] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    let active = true
    async function loadProfile() {
      try {
        const res = await client.get('/auth/me')
        if (!active) return
        setProfile(res.data)
        setFullName(res.data.full_name || '')
        setPhoneNumber(res.data.phone_number || '')
      } catch {
        if (!active) return
        setError('Failed to load profile details.')
      } finally {
        if (active) setLoading(false)
      }
    }

    loadProfile()
    return () => {
      active = false
    }
  }, [])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    setSuccess('')
    try {
      const res = await client.put('/auth/me', {
        full_name: fullName.trim(),
        phone_number: phoneNumber.trim() || null
      })
      setProfile(res.data)
      updateUser(res.data)
      setFullName(res.data.full_name || '')
      setPhoneNumber(res.data.phone_number || '')
      setSuccess('Profile updated')
    } catch (err) {
      setError(extractApiError(err, 'Failed to update profile.'))
    } finally {
      setSaving(false)
    }
  }

  const role = profile?.role || user?.role

  return (
    <div className="page-shell">
      <div className="mx-auto max-w-2xl px-4 sm:px-6 lg:px-8">
        <Link to="/dashboard" className="back-link">
          <ArrowLeft className="h-4 w-4 text-ink-muted" strokeWidth={1.5} />
          <span>Back to overview</span>
        </Link>

        <div className="card p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
            <div>
              <h1 className="text-2xl font-medium tracking-[-0.02em] text-ink">
                Account profile
              </h1>
              <p className="mt-1 text-sm text-ink-secondary">
                Manage your personal account details
              </p>
            </div>
            {role && (
              <span className="rounded-md bg-subtle px-2.5 py-1 font-mono text-xs capitalize text-ink-secondary">
                {role}
              </span>
            )}
          </div>

          {loading ? (
            <div className="flex h-48 items-center justify-center">
              <div className="spinner"></div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-5">
              {error && (
                <div className="alert-error">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
                  <span>{error}</span>
                </div>
              )}

              {success && (
                <div className="alert-success">
                  <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                  <span>{success}</span>
                </div>
              )}

              <div>
                <label htmlFor="profile-name" className="mb-1.5 block text-sm font-medium text-ink">
                  Full name
                </label>
                <input
                  id="profile-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="input-field"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-ink">
                  Email address
                </label>
                <div className="flex h-10 items-center gap-2 rounded-lg border border-line bg-page px-3 text-sm text-ink-secondary">
                  <Mail className="h-4 w-4 text-ink-muted" strokeWidth={1.5} />
                  <span>{profile?.email}</span>
                </div>
              </div>

              <div>
                <label htmlFor="profile-phone" className="mb-1.5 block text-sm font-medium text-ink">
                  Phone number
                </label>
                <PhoneInput
                  id="profile-phone"
                  value={phoneNumber}
                  onChange={setPhoneNumber}
                />
              </div>

              <div className="grid grid-cols-2 gap-4 pt-1">
                <div className="panel-inset p-4">
                  <div className="text-xs text-ink-muted">Account status</div>
                  <div className="mt-1.5 inline-flex items-center gap-1.5 text-sm font-medium text-ink">
                    <span
                      className={`h-2 w-2 rounded-full ${
                        profile?.is_active ? 'bg-success' : 'bg-danger'
                      }`}
                    />
                    <span>{profile?.is_active ? 'Active' : 'Inactive'}</span>
                  </div>
                </div>
                <div className="panel-inset p-4">
                  <div className="text-xs text-ink-muted">Member since</div>
                  <div className="mt-1.5 font-mono text-sm tabular-nums text-ink">
                    {profile?.created_at ? formatDate(profile.created_at) : '—'}
                  </div>
                </div>
              </div>

              <div className="flex justify-end border-t border-line pt-5">
                <button
                  type="submit"
                  disabled={saving}
                  className="btn-primary px-5"
                >
                  {saving ? 'Saving...' : 'Save changes'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
