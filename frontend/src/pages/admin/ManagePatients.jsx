import { useState, useEffect, useMemo } from 'react'
import { AlertCircle, ArrowLeft, ChevronDown, Edit3, Search, UserCheck, UserX, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import client from '../../api/client'
import PhoneInput from '../../components/PhoneInput'
import { formatDate } from '../../utils/dateFormat'
import { extractApiError } from '../../utils/apiError'

/**
 * Administrative view for managing registered patient accounts, contact details, and account status.
 *
 * @return {JSX.Element} Patient directory management page.
 */
export default function ManagePatients() {
  const [patients, setPatients] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [editingPatient, setEditingPatient] = useState(null)
  const [editForm, setEditForm] = useState({ fullName: '', phone: '' })
  const [modalError, setModalError] = useState('')
  const [saving, setSaving] = useState(false)

  const loadPatients = async () => {
    setError('')
    try {
      const res = await client.get('/admin/patients')
      setPatients(res.data || [])
    } catch {
      setError('Failed to load patient records.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadPatients()
  }, [])

  const filteredPatients = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return patients.filter((p) => {
      if (statusFilter === 'active' && !p.is_active) return false
      if (statusFilter === 'inactive' && (p.is_active || p.is_anonymized)) return false
      if (statusFilter === 'anonymized' && !p.is_anonymized) return false

      if (!query) return true
      return (
        (p.full_name || '').toLowerCase().includes(query) ||
        (p.email || '').toLowerCase().includes(query) ||
        (p.phone_number || '').toLowerCase().includes(query)
      )
    })
  }, [patients, searchQuery, statusFilter])

  const openEditModal = (patient) => {
    setModalError('')
    setEditingPatient(patient)
    setEditForm({
      fullName: patient.full_name || '',
      phone: patient.phone_number || ''
    })
  }

  const handleSavePatient = async (e) => {
    e.preventDefault()
    if (!editingPatient) return
    setSaving(true)
    setModalError('')
    try {
      await client.put(`/admin/patients/${editingPatient.id}`, {
        full_name: editForm.fullName.trim(),
        phone_number: editForm.phone.trim() || null
      })
      setEditingPatient(null)
      await loadPatients()
    } catch (err) {
      setModalError(extractApiError(err, 'Failed to update patient details.'))
    } finally {
      setSaving(false)
    }
  }

  const handleToggleStatus = async (patientId) => {
    setError('')
    try {
      await client.patch(`/admin/patients/${patientId}/status`)
      await loadPatients()
    } catch (err) {
      setError(extractApiError(err, 'Failed to update patient account status.'))
    }
  }

  return (
    <div className="page-shell">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <Link to="/admin/dashboard" className="back-link">
          <ArrowLeft className="h-4 w-4 text-ink-muted" strokeWidth={1.5} />
          <span>Back to overview</span>
        </Link>

        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="page-title">Patients</h1>
            <p className="mt-1 text-sm text-ink-secondary">
              Review registered patient accounts, update contact details, and manage active status
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
                strokeWidth={1.5}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search name, email, phone"
                className="filter-input w-56 pl-8"
              />
            </div>

            <div className="relative">
              <select
                aria-label="Filter patients by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="filter-select"
              >
                <option value="all">All statuses</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="anonymized">Anonymized</option>
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
                strokeWidth={1.5}
              />
            </div>
          </div>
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
                    <th className="px-6 py-3 font-medium">Patient</th>
                    <th className="px-6 py-3 font-medium">Appointments</th>
                    <th className="px-6 py-3 font-medium">Member since</th>
                    <th className="px-6 py-3 font-medium">Status</th>
                    <th className="px-6 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filteredPatients.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="px-6 py-12 text-center text-sm text-ink-secondary">
                        No patient accounts match the current filter.
                      </td>
                    </tr>
                  ) : (
                    filteredPatients.map((patient) => (
                      <tr key={patient.id} className="transition-colors duration-150 hover:bg-page/50">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-ink">{patient.full_name}</span>
                            {patient.is_anonymized && (
                              <span className="rounded-md bg-subtle px-2 py-0.5 text-[11px] font-medium text-ink-muted">
                                Anonymized
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-ink-secondary">
                            <span>{patient.email}</span>
                            {patient.phone_number && (
                              <span className="font-mono tabular-nums text-ink-muted">
                                {patient.phone_number}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-6 py-4 font-mono text-xs tabular-nums text-ink-secondary">
                          <span className="font-medium text-ink">{patient.completed_appointments}</span> completed /{' '}
                          {patient.total_appointments} total
                        </td>
                        <td className="whitespace-nowrap px-6 py-4 font-mono text-xs tabular-nums text-ink-secondary">
                          {formatDate(patient.created_at)}
                        </td>
                        <td className="whitespace-nowrap px-6 py-4">
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink">
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                patient.is_anonymized
                                  ? 'bg-neutral-dot'
                                  : patient.is_active
                                    ? 'bg-success'
                                    : 'bg-danger'
                              }`}
                            />
                            <span>
                              {patient.is_anonymized
                                ? 'Deleted'
                                : patient.is_active
                                  ? 'Active'
                                  : 'Inactive'}
                            </span>
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-6 py-4 text-right">
                          {patient.is_anonymized ? (
                            <span className="text-xs text-ink-muted">Account anonymized</span>
                          ) : (
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => openEditModal(patient)}
                                className="btn-secondary h-8 px-2.5 text-xs"
                              >
                                <Edit3 className="h-3.5 w-3.5 text-ink-secondary" strokeWidth={1.5} />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleStatus(patient.id)}
                                className={`inline-flex h-8 items-center gap-1.5 rounded-lg border bg-surface px-2.5 text-xs font-medium transition-colors duration-150 ${
                                  patient.is_active
                                    ? 'border-danger-line text-danger hover:bg-danger-soft'
                                    : 'border-success-line text-success hover:bg-success-soft'
                                }`}
                              >
                                {patient.is_active ? (
                                  <>
                                    <UserX className="h-3.5 w-3.5" strokeWidth={1.5} />
                                    <span>Deactivate</span>
                                  </>
                                ) : (
                                  <>
                                    <UserCheck className="h-3.5 w-3.5" strokeWidth={1.5} />
                                    <span>Activate</span>
                                  </>
                                )}
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {editingPatient && (
          <div className="modal-backdrop">
            <div className="modal-panel max-w-md p-6">
              <div className="flex items-start justify-between border-b border-line pb-4">
                <div>
                  <h3 className="text-lg font-medium text-ink">Edit patient account</h3>
                  <p className="mt-0.5 text-xs text-ink-secondary">{editingPatient.email}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingPatient(null)}
                  className="btn-icon-close"
                >
                  <X className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>

              <form onSubmit={handleSavePatient} className="mt-5 space-y-4">
                {modalError && (
                  <div className="alert-error gap-2 p-3 text-xs">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
                    <span>{modalError}</span>
                  </div>
                )}

                <div>
                  <label htmlFor="patient-full-name" className="mb-1.5 block text-sm font-medium text-ink">
                    Full name
                  </label>
                  <input
                    id="patient-full-name"
                    type="text"
                    required
                    value={editForm.fullName}
                    onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                    className="input-field"
                  />
                </div>

                <div>
                  <label htmlFor="patient-phone" className="mb-1.5 block text-sm font-medium text-ink">
                    Phone number
                  </label>
                  <PhoneInput
                    id="patient-phone"
                    value={editForm.phone}
                    onChange={(nextValue) => setEditForm({ ...editForm, phone: nextValue })}
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingPatient(null)}
                    className="btn-secondary h-9 text-xs text-ink-secondary hover:text-ink"
                  >
                    Cancel
                  </button>
                  <button type="submit" disabled={saving} className="btn-primary h-9 text-xs">
                    {saving ? 'Saving...' : 'Save changes'}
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
