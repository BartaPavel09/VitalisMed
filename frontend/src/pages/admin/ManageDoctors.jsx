import { useState, useEffect, useRef } from 'react'
import { AlertCircle, ArrowLeft, ChevronDown, Clock, Edit3, Plus, Trash2, UserCheck, UserX, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import client from '../../api/client'
import PhoneInput from '../../components/PhoneInput'
import { formatTime } from '../../utils/dateFormat'
import { extractApiError } from '../../utils/apiError'

const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']

const HALF_HOUR_OPTIONS = Array.from({ length: 48 }, (_, index) => {
  const hours = String(Math.floor(index / 2)).padStart(2, '0')
  const minutes = index % 2 === 0 ? '00' : '30'
  return `${hours}:${minutes}`
})

/**
 * Compact 24-hour 30 minute interval time picker popover.
 *
 * @param {object} props Component props.
 * @param {string} props.value Selected time in HH:MM format.
 * @param {function} props.onChange Callback invoked with selected HH:MM string.
 * @return {JSX.Element} Compact time picker button and popover.
 */
function CompactTimePicker({ value, onChange }) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef(null)

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    if (open) {
      document.addEventListener('mousedown', handleClickOutside)
    }
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [open])

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex h-9 w-full items-center justify-between rounded-lg border border-line bg-surface px-2.5 font-mono text-xs tabular-nums text-ink transition-colors duration-150 hover:border-primary focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
      >
        <span>{formatTime(value)}</span>
        <ChevronDown className="h-3.5 w-3.5 text-ink-muted" strokeWidth={1.5} />
      </button>

      {open && (
        <div className="absolute left-0 z-50 mt-1.5 w-60 rounded-xl border border-line bg-surface p-2 shadow-popover">
          <div className="grid max-h-52 grid-cols-4 gap-1 overflow-y-auto">
            {HALF_HOUR_OPTIONS.map((slot) => (
              <button
                key={slot}
                type="button"
                onClick={() => {
                  onChange(slot)
                  setOpen(false)
                }}
                className={`rounded-md py-1.5 font-mono text-xs tabular-nums transition-colors duration-150 ${
                  slot === value
                    ? 'bg-primary font-medium text-white'
                    : 'text-ink-secondary hover:bg-subtle hover:text-ink'
                }`}
              >
                {formatTime(slot)}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

/**
 * Admin portal view for managing clinic doctors, specialties, licenses, and weekly shifts.
 *
 * @return {JSX.Element} Doctor management interface.
 */
export default function ManageDoctors() {
  const [doctors, setDoctors] = useState([])
  const [specialties, setSpecialties] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showAddModal, setShowAddModal] = useState(false)
  const [editingDoctor, setEditingDoctor] = useState(null)
  const [selectedDoctorForShifts, setSelectedDoctorForShifts] = useState(null)
  const [shifts, setShifts] = useState([])
  const [shiftError, setShiftError] = useState('')
  const [modalError, setModalError] = useState('')

  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    password: '',
    phone: '',
    specialtyId: '',
    licenseNumber: '',
    bio: ''
  })

  const [editFormData, setEditFormData] = useState({
    fullName: '',
    phone: '',
    specialtyId: '',
    licenseNumber: '',
    bio: ''
  })

  const [shiftForm, setShiftForm] = useState({
    dayOfWeek: 'monday',
    startTime: '08:00',
    endTime: '16:00'
  })

  useEffect(() => {
    let active = true
    async function loadInitialData() {
      try {
        const [docsRes, specsRes] = await Promise.all([
          client.get('/admin/doctors'),
          client.get('/admin/specialties')
        ])
        if (!active) return
        setDoctors(docsRes.data)
        setSpecialties(specsRes.data)
      } catch {
        if (!active) return
        setError('Failed to load clinic records.')
      } finally {
        if (active) setLoading(false)
      }
    }

    loadInitialData()
    return () => {
      active = false
    }
  }, [])

  const fetchData = async () => {
    setError('')
    try {
      const [docsRes, specsRes] = await Promise.all([
        client.get('/admin/doctors'),
        client.get('/admin/specialties')
      ])
      setDoctors(docsRes.data)
      setSpecialties(specsRes.data)
    } catch {
      setError('Failed to load clinic records.')
    } finally {
      setLoading(false)
    }
  }

  const handleCreateDoctor = async (e) => {
    e.preventDefault()
    setError('')
    setModalError('')
    try {
      await client.post('/admin/doctors', {
        full_name: formData.fullName,
        email: formData.email,
        password: formData.password,
        phone_number: formData.phone || null,
        specialty_id: parseInt(formData.specialtyId, 10),
        license_number: formData.licenseNumber,
        bio: formData.bio || null
      })
      setShowAddModal(false)
      setFormData({
        fullName: '',
        email: '',
        password: '',
        phone: '',
        specialtyId: '',
        licenseNumber: '',
        bio: ''
      })
      fetchData()
    } catch (err) {
      setModalError(extractApiError(err, 'Failed to register doctor.'))
    }
  }

  const openEditModal = (doc) => {
    setModalError('')
    setEditingDoctor(doc)
    setEditFormData({
      fullName: doc.full_name,
      phone: doc.phone_number || '',
      specialtyId: doc.specialty_id || '',
      licenseNumber: doc.license_number,
      bio: doc.bio || ''
    })
  }

  const handleUpdateDoctor = async (e) => {
    e.preventDefault()
    setError('')
    setModalError('')
    try {
      await client.put(`/admin/doctors/${editingDoctor.id}`, {
        full_name: editFormData.fullName,
        phone_number: editFormData.phone || null,
        specialty_id: editFormData.specialtyId ? parseInt(editFormData.specialtyId, 10) : null,
        license_number: editFormData.licenseNumber,
        bio: editFormData.bio || null
      })
      setEditingDoctor(null)
      fetchData()
    } catch (err) {
      setModalError(extractApiError(err, 'Failed to update doctor details.'))
    }
  }

  const handleToggleStatus = async (doctorId) => {
    try {
      await client.patch(`/admin/doctors/${doctorId}/status`)
      fetchData()
    } catch {
      setError('Failed to update doctor status.')
    }
  }

  const openShiftsModal = async (doctor) => {
    setSelectedDoctorForShifts(doctor)
    setShiftError('')
    try {
      const res = await client.get(`/admin/doctors/${doctor.id}/shifts`)
      setShifts(res.data)
    } catch {
      setError('Failed to load doctor shifts.')
    }
  }

  const handleAddShift = async (e) => {
    e.preventDefault()
    setShiftError('')
    try {
      await client.post('/admin/shifts', {
        doctor_id: selectedDoctorForShifts.id,
        day_of_week: shiftForm.dayOfWeek,
        start_time: shiftForm.startTime,
        end_time: shiftForm.endTime
      })
      const res = await client.get(`/admin/doctors/${selectedDoctorForShifts.id}/shifts`)
      setShifts(res.data)
    } catch (err) {
      setShiftError(extractApiError(err, 'Failed to add shift schedule.'))
    }
  }

  const handleDeleteShift = async (shiftId) => {
    setShiftError('')
    try {
      await client.delete(`/admin/shifts/${shiftId}`)
      setShifts(shifts.filter((s) => s.id !== shiftId))
    } catch {
      setShiftError('Failed to remove shift.')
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
            <h1 className="page-title">Doctors</h1>
            <p className="mt-1 text-sm text-ink-secondary">
              Register doctors, maintain medical licenses, and assign weekly shifts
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
            <span>Add doctor</span>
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
                    <th className="px-6 py-3 font-medium">Doctor</th>
                    <th className="px-6 py-3 font-medium">Specialty</th>
                    <th className="px-6 py-3 font-medium">Medical license</th>
                    <th className="px-6 py-3 font-medium">Status</th>
                    <th className="px-6 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {doctors.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="px-6 py-12 text-center text-sm text-ink-secondary">
                        No doctors registered yet. Select &quot;Add doctor&quot; to enroll the first doctor.
                      </td>
                    </tr>
                  ) : (
                    doctors.map((doc) => (
                      <tr key={doc.id} className="transition-colors duration-150 hover:bg-page/50">
                        <td className="px-6 py-4">
                          <div className="font-medium text-ink">{doc.full_name}</div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-ink-secondary">
                            <span>{doc.email}</span>
                            {doc.phone_number && (
                              <span className="font-mono tabular-nums text-ink-muted">
                                {doc.phone_number}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-6 py-4">
                          <span className="rounded-md bg-subtle px-2.5 py-1 text-xs font-medium text-ink-secondary">
                            {doc.specialty_name || 'General'}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-6 py-4 font-mono text-xs tabular-nums text-ink-secondary">
                          {doc.license_number}
                        </td>
                        <td className="whitespace-nowrap px-6 py-4">
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink">
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                doc.is_active ? 'bg-success' : 'bg-danger'
                              }`}
                            />
                            <span>{doc.is_active ? 'Active' : 'Inactive'}</span>
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => openEditModal(doc)}
                              className="btn-secondary h-8 px-2.5 text-xs"
                            >
                              <Edit3 className="h-3.5 w-3.5 text-ink-secondary" strokeWidth={1.5} />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openShiftsModal(doc)}
                              className="btn-secondary h-8 px-2.5 text-xs"
                            >
                              <Clock className="h-3.5 w-3.5 text-ink-secondary" strokeWidth={1.5} />
                              <span>Shifts</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(doc.id)}
                              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border bg-surface px-2.5 text-xs font-medium transition-colors duration-150 ${
                                doc.is_active
                                  ? 'border-danger-line text-danger hover:bg-danger-soft'
                                  : 'border-success-line text-success hover:bg-success-soft'
                              }`}
                            >
                              {doc.is_active ? (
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
            <div className="modal-panel max-w-lg p-6">
              <div className="flex items-center justify-between border-b border-line pb-4">
                <h3 className="text-lg font-medium text-ink">Register doctor</h3>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="btn-icon-close"
                >
                  <X className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>

              <form onSubmit={handleCreateDoctor} className="mt-5 space-y-4">
                {modalError && (
                  <div className="alert-error gap-2 p-3 text-xs">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
                    <span>{modalError}</span>
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-ink">Full name</label>
                  <input
                    type="text"
                    required
                    value={formData.fullName}
                    onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                    placeholder="Dr. Elena Ionescu"
                    className="input-field"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-ink">Email address</label>
                    <input
                      type="email"
                      required
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="doctor@vitalismed.com"
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-ink">Password</label>
                    <input
                      type="password"
                      required
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      placeholder="Set password"
                      className="input-field"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-ink">Specialty</label>
                    <div className="relative">
                      <select
                        required
                        value={formData.specialtyId}
                        onChange={(e) => setFormData({ ...formData, specialtyId: e.target.value })}
                        className="select-field pr-8"
                      >
                        <option value="">Select specialty</option>
                        {specialties.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                        strokeWidth={1.5}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-ink">Medical license</label>
                    <input
                      type="text"
                      required
                      value={formData.licenseNumber}
                      onChange={(e) => setFormData({ ...formData, licenseNumber: e.target.value })}
                      placeholder="LIC-12345"
                      className="input-field font-mono placeholder:font-sans"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-ink">Phone number</label>
                  <PhoneInput
                    value={formData.phone}
                    onChange={(nextValue) => setFormData({ ...formData, phone: nextValue })}
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-ink">Biography (optional)</label>
                  <textarea
                    rows="2"
                    value={formData.bio}
                    onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                    placeholder="Medical qualifications and specialty focus"
                    className="textarea-field"
                  ></textarea>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="btn-secondary h-9 text-xs text-ink-secondary hover:text-ink"
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn-primary h-9 text-xs">
                    Save doctor
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {editingDoctor && (
          <div className="modal-backdrop">
            <div className="modal-panel max-w-lg p-6">
              <div className="flex items-start justify-between border-b border-line pb-4">
                <div>
                  <h3 className="text-lg font-medium text-ink">Edit doctor profile</h3>
                  <p className="mt-0.5 text-xs text-ink-secondary">{editingDoctor.email}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingDoctor(null)}
                  className="btn-icon-close"
                >
                  <X className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>

              <form onSubmit={handleUpdateDoctor} className="mt-5 space-y-4">
                {modalError && (
                  <div className="alert-error gap-2 p-3 text-xs">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
                    <span>{modalError}</span>
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-ink">Full name</label>
                  <input
                    type="text"
                    required
                    value={editFormData.fullName}
                    onChange={(e) => setEditFormData({ ...editFormData, fullName: e.target.value })}
                    className="input-field"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-ink">Specialty</label>
                    <div className="relative">
                      <select
                        required
                        value={editFormData.specialtyId}
                        onChange={(e) => setEditFormData({ ...editFormData, specialtyId: e.target.value })}
                        className="select-field pr-8"
                      >
                        <option value="">Select specialty</option>
                        {specialties.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                        strokeWidth={1.5}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-ink">Medical license</label>
                    <input
                      type="text"
                      required
                      value={editFormData.licenseNumber}
                      onChange={(e) => setEditFormData({ ...editFormData, licenseNumber: e.target.value })}
                      className="input-field font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-ink">Phone number</label>
                  <PhoneInput
                    value={editFormData.phone}
                    onChange={(nextValue) => setEditFormData({ ...editFormData, phone: nextValue })}
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-ink">Biography (optional)</label>
                  <textarea
                    rows="2"
                    value={editFormData.bio}
                    onChange={(e) => setEditFormData({ ...editFormData, bio: e.target.value })}
                    className="textarea-field"
                  ></textarea>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingDoctor(null)}
                    className="btn-secondary h-9 text-xs text-ink-secondary hover:text-ink"
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn-primary h-9 text-xs">
                    Save changes
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {selectedDoctorForShifts && (
          <div className="modal-backdrop">
            <div className="modal-panel max-w-xl p-6">
              <div className="flex items-start justify-between border-b border-line pb-4">
                <div>
                  <h3 className="text-lg font-medium text-ink">
                    Weekly shifts · {selectedDoctorForShifts.full_name}
                  </h3>
                  <p className="mt-0.5 text-xs text-ink-secondary">{selectedDoctorForShifts.specialty_name}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedDoctorForShifts(null)}
                  className="btn-icon-close"
                >
                  <X className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>

              {shiftError && (
                <div className="alert-error mt-4 gap-2 p-3 text-xs">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
                  <span>{shiftError}</span>
                </div>
              )}

              <form
                onSubmit={handleAddShift}
                className="panel-inset mt-4 flex flex-wrap items-end gap-3 p-3.5"
              >
                <div className="min-w-[130px] flex-1">
                  <label className="mb-1 block text-xs font-medium text-ink-secondary">Day</label>
                  <div className="relative">
                    <select
                      value={shiftForm.dayOfWeek}
                      onChange={(e) => setShiftForm({ ...shiftForm, dayOfWeek: e.target.value })}
                      className="filter-select w-full pl-2.5 capitalize"
                    >
                      {DAYS.map((d) => (
                        <option key={d} value={d} className="capitalize">
                          {d}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
                      strokeWidth={1.5}
                    />
                  </div>
                </div>

                <div className="w-28">
                  <label className="mb-1 block text-xs font-medium text-ink-secondary">Start time</label>
                  <CompactTimePicker
                    value={shiftForm.startTime}
                    onChange={(val) => setShiftForm({ ...shiftForm, startTime: val })}
                  />
                </div>

                <div className="w-28">
                  <label className="mb-1 block text-xs font-medium text-ink-secondary">End time</label>
                  <CompactTimePicker
                    value={shiftForm.endTime}
                    onChange={(val) => setShiftForm({ ...shiftForm, endTime: val })}
                  />
                </div>

                <button type="submit" className="btn-primary h-9 px-3.5 text-xs">
                  Add shift
                </button>
              </form>

              <div className="mt-4 max-h-60 divide-y divide-line overflow-y-auto rounded-xl border border-line">
                {shifts.length === 0 ? (
                  <p className="py-6 text-center text-xs text-ink-muted">
                    No recurring shifts assigned yet.
                  </p>
                ) : (
                  shifts.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between bg-surface px-4 py-2.5"
                    >
                      <div className="flex items-center gap-4">
                        <span className="w-24 text-xs font-medium capitalize text-ink">
                          {s.day_of_week}
                        </span>
                        <span className="font-mono text-xs tabular-nums text-ink-secondary">
                          {formatTime(s.start_time)} – {formatTime(s.end_time)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteShift(s.id)}
                        aria-label={`Remove ${s.day_of_week} shift`}
                        className="rounded-md p-1 text-ink-muted transition-colors duration-150 hover:bg-danger-soft hover:text-danger"
                      >
                        <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
