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
    <div className="page-shell">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <Link to="/admin/dashboard" className="back-link">
          <ArrowLeft className="h-4 w-4 text-ink-muted" strokeWidth={1.5} />
          <span>Back to overview</span>
        </Link>

        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="page-title">Medical specialties</h1>
            <p className="mt-1 text-sm text-ink-secondary">
              Create and manage medical specialties available across the clinic
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setModalError('')
              setShowAddModal(true)
            }}
            className="btn-primary gap-2"
          >
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            <span>Add specialty</span>
          </button>
        </div>

        {error && (
          <div className="alert-error mb-6 p-4">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
            <span>{error}</span>
          </div>
        )}

        {loading ? (
          <div className="flex h-64 items-center justify-center">
            <div className="spinner"></div>
          </div>
        ) : (
          <div className="card">
            <div className="overflow-x-auto">
              <table className="table-base">
                <thead className="table-head">
                  <tr>
                    <th className="px-6 py-3 font-medium">Specialty</th>
                    <th className="px-6 py-3 font-medium">Description</th>
                    <th className="px-6 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {specialties.length === 0 ? (
                    <tr>
                      <td colSpan="3" className="px-6 py-12 text-center text-sm text-ink-secondary">
                        No specialties registered yet. Select &quot;Add specialty&quot; to create one.
                      </td>
                    </tr>
                  ) : (
                    specialties.map((s) => (
                      <tr key={s.id} className="transition-colors duration-150 hover:bg-page/50">
                        <td className="whitespace-nowrap px-6 py-4 font-medium text-ink">
                          {s.name}
                        </td>
                        <td className="px-6 py-4 text-sm text-ink-secondary">
                          {s.description || <span className="text-ink-muted">No description</span>}
                        </td>
                        <td className="whitespace-nowrap px-6 py-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteSpecialty(s.id)}
                            className="btn-danger h-8 px-2.5"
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
          <div className="modal-backdrop">
            <div className="modal-panel max-w-md p-6">
              <div className="flex items-center justify-between border-b border-line pb-4">
                <h3 className="text-lg font-medium text-ink">Add medical specialty</h3>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="btn-icon-close"
                >
                  <X className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>

              <form onSubmit={handleCreateSpecialty} className="mt-5 space-y-4">
                {modalError && (
                  <div className="alert-error gap-2 p-3 text-xs">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
                    <span>{modalError}</span>
                  </div>
                )}

                <div>
                  <label htmlFor="spec-name" className="mb-1.5 block text-sm font-medium text-ink">
                    Specialty name
                  </label>
                  <input
                    id="spec-name"
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Cardiology"
                    className="input-field"
                  />
                </div>

                <div>
                  <label htmlFor="spec-desc" className="mb-1.5 block text-sm font-medium text-ink">
                    Description (optional)
                  </label>
                  <textarea
                    id="spec-desc"
                    rows="3"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Brief overview of the medical specialty"
                    className="textarea-field"
                  ></textarea>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    disabled={submitting}
                    className="btn-secondary h-9 text-xs text-ink-secondary hover:text-ink"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="btn-primary h-9 text-xs"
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
