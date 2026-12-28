import { useState, useEffect } from 'react'
import { AlertCircle, ArrowLeft, Plus, Trash2, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import client from '../../api/client'
import { extractApiError } from '../../utils/apiError'

/**
 * Admin portal view for viewing, creating, and removing medical specialties.
 *
 * @return {JSX.Element} Specialty management interface.
 */
export default function ManageSpecialties() {
  const [specialties, setSpecialties] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showAddModal, setShowAddModal] = useState(false)
  const [modalError, setModalError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [formData, setFormData] = useState({
    name: '',
    description: ''
  })

  useEffect(() => {
    let active = true
    async function loadInitialSpecialties() {
      try {
        const res = await client.get('/admin/specialties')
        if (!active) return
        setSpecialties(res.data)
      } catch {
        if (!active) return
        setError('Failed to load medical specialties.')
      } finally {
        if (active) setLoading(false)
      }
    }

    loadInitialSpecialties()
    return () => {
      active = false
    }
  }, [])

  const fetchSpecialties = async () => {
    setError('')
    try {
      const res = await client.get('/admin/specialties')
      setSpecialties(res.data)
    } catch {
      setError('Failed to load medical specialties.')
    } finally {
      setLoading(false)
    }
  }

  const handleCreateSpecialty = async (e) => {
    e.preventDefault()
    setModalError('')
    setSubmitting(true)
    try {
      await client.post('/admin/specialties', {
        name: formData.name.trim(),
        description: formData.description.trim() || null
      })
      setShowAddModal(false)
      setFormData({ name: '', description: '' })
      fetchSpecialties()
    } catch (err) {
      setModalError(extractApiError(err, 'Failed to create specialty.'))
    } finally {
      setSubmitting(false)
    }
  }

  const handleDeleteSpecialty = async (id) => {
    setError('')
    try {
      await client.delete(`/admin/specialties/${id}`)
      setSpecialties(specialties.filter((s) => s.id !== id))
    } catch (err) {
      setError(extractApiError(err, 'Failed to delete specialty.'))
    }
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#f7f5f0] py-8 sm:py-10">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <Link
          to="/admin/dashboard"
          className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-[#525450] transition-colors duration-150 hover:text-[#191b1a]"
        >
          <ArrowLeft className="h-4 w-4 text-[#6e706a]" strokeWidth={1.5} />
          <span>Back to overview</span>
        </Link>

        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl sm:text-3xl font-medium tracking-[-0.02em] text-[#191b1a]">
              Medical specialties
            </h1>
            <p className="mt-1 text-sm text-[#525450]">
              Create and manage medical specialties available across the clinic
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setModalError('')
              setShowAddModal(true)
            }}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#1d4ed8] px-4 text-sm font-medium text-white transition-[background-color,transform] duration-150 hover:bg-[#1e40af] active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            <span>Add specialty</span>
          </button>
        </div>

        {error && (
          <div className="mb-6 flex items-start gap-2.5 rounded-xl border border-[#fecaca] bg-[#fef2f2] p-4 text-sm text-[#b91c1c]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
            <span>{error}</span>
          </div>
        )}

        {loading ? (
          <div className="flex h-64 items-center justify-center">
            <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#e4e0d8] border-t-[#1d4ed8]"></div>
          </div>
        ) : (
          <div className="rounded-2xl border border-[#e4e0d8] bg-white shadow-[0_1px_2px_rgba(25,27,26,0.04)]">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-[#e4e0d8] text-left text-sm">
                <thead className="bg-[#f7f5f0]/70 text-xs font-medium text-[#6e706a]">
                  <tr>
                    <th className="px-6 py-3 font-medium">Specialty</th>
                    <th className="px-6 py-3 font-medium">Description</th>
                    <th className="px-6 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e4e0d8]">
                  {specialties.length === 0 ? (
                    <tr>
                      <td colSpan="3" className="px-6 py-12 text-center text-sm text-[#525450]">
                        No specialties registered yet. Select &quot;Add specialty&quot; to create one.
                      </td>
                    </tr>
                  ) : (
                    specialties.map((s) => (
                      <tr key={s.id} className="transition-colors duration-150 hover:bg-[#f7f5f0]/50">
                        <td className="whitespace-nowrap px-6 py-4 font-medium text-[#191b1a]">
                          {s.name}
                        </td>
                        <td className="px-6 py-4 text-sm text-[#525450]">
                          {s.description || <span className="text-[#6e706a]">No description</span>}
                        </td>
                        <td className="whitespace-nowrap px-6 py-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteSpecialty(s.id)}
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#fecaca] bg-white px-2.5 text-xs font-medium text-[#b91c1c] transition-colors duration-150 hover:bg-[#fef2f2]"
                          >
                            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                            <span>Delete</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {showAddModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#191b1a]/35 backdrop-blur-[2px] p-4">
            <div className="w-full max-w-md rounded-2xl border border-[#e4e0d8] bg-white p-6 shadow-[0_12px_32px_rgba(25,27,26,0.12)]">
              <div className="flex items-center justify-between border-b border-[#e4e0d8] pb-4">
                <h3 className="text-lg font-medium text-[#191b1a]">Add medical specialty</h3>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-lg p-1.5 text-[#6e706a] transition-colors duration-150 hover:bg-[#efece5] hover:text-[#191b1a]"
                >
                  <X className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>

              <form onSubmit={handleCreateSpecialty} className="mt-5 space-y-4">
                {modalError && (
                  <div className="flex items-start gap-2 rounded-xl border border-[#fecaca] bg-[#fef2f2] p-3 text-xs text-[#b91c1c]">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
                    <span>{modalError}</span>
                  </div>
                )}

                <div>
                  <label htmlFor="spec-name" className="mb-1.5 block text-sm font-medium text-[#191b1a]">
                    Specialty name
                  </label>
                  <input
                    id="spec-name"
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Cardiology"
                    className="h-10 w-full rounded-lg border border-[#e4e0d8] bg-white px-3 text-sm text-[#191b1a] placeholder:text-[#8c8e87] focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
                  />
                </div>

                <div>
                  <label htmlFor="spec-desc" className="mb-1.5 block text-sm font-medium text-[#191b1a]">
                    Description (optional)
                  </label>
                  <textarea
                    id="spec-desc"
                    rows="3"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Brief overview of the medical specialty"
                    className="w-full rounded-lg border border-[#e4e0d8] bg-white p-3 text-sm text-[#191b1a] placeholder:text-[#8c8e87] focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
                  ></textarea>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    disabled={submitting}
                    className="h-9 rounded-lg border border-[#e4e0d8] bg-white px-4 text-xs font-medium text-[#525450] transition-colors duration-150 hover:bg-[#efece5]/70 hover:text-[#191b1a] disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="h-9 rounded-lg bg-[#1d4ed8] px-4 text-xs font-medium text-white transition-[background-color,transform] duration-150 hover:bg-[#1e40af] active:scale-[0.98] disabled:opacity-50"
                  >
                    {submitting ? 'Saving...' : 'Save specialty'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
