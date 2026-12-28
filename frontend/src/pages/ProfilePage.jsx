import { useState, useEffect } from 'react'
import { AlertCircle, ArrowLeft, CheckCircle2, Mail, Phone } from 'lucide-react'
import { Link } from 'react-router-dom'
import client from '../api/client'
import { useAuth } from '../context/AuthContext'
import { formatDate } from '../utils/dateFormat'
import { extractApiError, sanitizePhoneInput } from '../utils/apiError'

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
    <div className="min-h-[calc(100vh-4rem)] bg-[#f7f5f0] py-8 sm:py-10">
      <div className="mx-auto max-w-2xl px-4 sm:px-6 lg:px-8">
        <Link
          to="/dashboard"
          className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-[#525450] transition-colors duration-150 hover:text-[#191b1a]"
        >
          <ArrowLeft className="h-4 w-4 text-[#6e706a]" strokeWidth={1.5} />
          <span>Back to overview</span>
        </Link>

        <div className="rounded-2xl border border-[#e4e0d8] bg-white p-6 sm:p-8 shadow-[0_1px_2px_rgba(25,27,26,0.04)]">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#e4e0d8] pb-5">
            <div>
              <h1 className="text-2xl font-medium tracking-[-0.02em] text-[#191b1a]">
                Account profile
              </h1>
              <p className="mt-1 text-sm text-[#525450]">
                Manage your personal account details
              </p>
            </div>
            {role && (
              <span className="rounded-md bg-[#efece5] px-2.5 py-1 font-mono text-xs capitalize text-[#525450]">
                {role}
              </span>
            )}
          </div>

          {loading ? (
            <div className="flex h-48 items-center justify-center">
              <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#e4e0d8] border-t-[#1d4ed8]"></div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-5">
              {error && (
                <div className="flex items-start gap-2.5 rounded-xl border border-[#fecaca] bg-[#fef2f2] p-3.5 text-sm text-[#b91c1c]">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
                  <span>{error}</span>
                </div>
              )}

              {success && (
                <div className="flex items-center gap-2.5 rounded-xl border border-[#7ecba9] bg-[#e6f6ef] p-3.5 text-sm text-[#047857]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                  <span>{success}</span>
                </div>
              )}

              <div>
                <label htmlFor="profile-name" className="mb-1.5 block text-sm font-medium text-[#191b1a]">
                  Full name
                </label>
                <input
                  id="profile-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="h-10 w-full rounded-lg border border-[#e4e0d8] bg-white px-3 text-sm text-[#191b1a] transition-colors duration-150 focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-[#191b1a]">
                  Email address
                </label>
                <div className="flex h-10 items-center gap-2 rounded-lg border border-[#e4e0d8] bg-[#f7f5f0] px-3 text-sm text-[#525450]">
                  <Mail className="h-4 w-4 text-[#6e706a]" strokeWidth={1.5} />
                  <span>{profile?.email}</span>
                </div>
              </div>

              <div>
                <label htmlFor="profile-phone" className="mb-1.5 block text-sm font-medium text-[#191b1a]">
                  Phone number
                </label>
                <div className="relative">
                  <Phone
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6e706a]"
                    strokeWidth={1.5}
                  />
                  <input
                    id="profile-phone"
                    type="tel"
                    inputMode="tel"
                    pattern="^\+?[\d\s\-()]{7,20}$"
                    title="Enter 7-15 digits (e.g. +40 700 000 000)"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(sanitizePhoneInput(e.target.value))}
                    placeholder="+40 700 000 000"
                    className="h-10 w-full rounded-lg border border-[#e4e0d8] bg-white pl-9 pr-3 text-sm text-[#191b1a] placeholder:text-[#8c8e87] transition-colors duration-150 focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-1">
                <div className="rounded-xl border border-[#e4e0d8] bg-[#f7f5f0] p-4">
                  <div className="text-xs text-[#6e706a]">Account status</div>
                  <div className="mt-1.5 inline-flex items-center gap-1.5 text-sm font-medium text-[#191b1a]">
                    <span
                      className={`h-2 w-2 rounded-full ${
                        profile?.is_active ? 'bg-[#047857]' : 'bg-[#b91c1c]'
                      }`}
                    />
                    <span>{profile?.is_active ? 'Active' : 'Inactive'}</span>
                  </div>
                </div>
                <div className="rounded-xl border border-[#e4e0d8] bg-[#f7f5f0] p-4">
                  <div className="text-xs text-[#6e706a]">Member since</div>
                  <div className="mt-1.5 font-mono text-sm tabular-nums text-[#191b1a]">
                    {profile?.created_at ? formatDate(profile.created_at) : '—'}
                  </div>
                </div>
              </div>

              <div className="flex justify-end border-t border-[#e4e0d8] pt-5">
                <button
                  type="submit"
                  disabled={saving}
                  className="h-10 rounded-lg bg-[#1d4ed8] px-5 text-sm font-medium text-white transition-[background-color,transform] duration-150 hover:bg-[#1e40af] active:scale-[0.98] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]/40 focus-visible:ring-offset-2"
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
