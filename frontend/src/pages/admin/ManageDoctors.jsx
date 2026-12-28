import { useState, useEffect, useRef } from 'react'
import { AlertCircle, ArrowLeft, ChevronDown, Clock, Edit3, Plus, Trash2, UserCheck, UserX, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import client from '../../api/client'
import { formatTime } from '../../utils/dateFormat'
import { extractApiError, sanitizePhoneInput } from '../../utils/apiError'

const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']

const HALF_HOUR_OPTIONS = Array.from({ length: 48 }, (_, index) => {
  const hours = String(Math.floor(index / 2)).padStart(2, '0')
  const minutes = index % 2 === 0 ? '00' : '30'
  return `${hours}:${minutes}`
})

/**
 * Compact 24-hour 30-minute interval time picker popover.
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
        className="flex h-9 w-full items-center justify-between rounded-lg border border-[#e4e0d8] bg-white px-2.5 font-mono text-xs tabular-nums text-[#191b1a] transition-colors duration-150 hover:border-[#1d4ed8] focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
      >
        <span>{formatTime(value)}</span>
        <ChevronDown className="h-3.5 w-3.5 text-[#6e706a]" strokeWidth={1.5} />
      </button>

      {open && (
        <div className="absolute left-0 z-50 mt-1.5 w-60 rounded-xl border border-[#e4e0d8] bg-white p-2 shadow-[0_8px_24px_rgba(25,27,26,0.1)]">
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
                    ? 'bg-[#1d4ed8] font-medium text-white'
                    : 'text-[#525450] hover:bg-[#efece5] hover:text-[#191b1a]'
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
    <div className="min-h-[calc(100vh-4rem)] bg-[#f7f5f0] py-8 sm:py-10">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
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
              Doctors
            </h1>
            <p className="mt-1 text-sm text-[#525450]">
              Register doctors, maintain medical licenses, and assign weekly shifts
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
            <span>Add doctor</span>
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
                    <th className="px-6 py-3 font-medium">Doctor</th>
                    <th className="px-6 py-3 font-medium">Specialty</th>
                    <th className="px-6 py-3 font-medium">Medical license</th>
                    <th className="px-6 py-3 font-medium">Status</th>
                    <th className="px-6 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e4e0d8]">
                  {doctors.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="px-6 py-12 text-center text-sm text-[#525450]">
                        No doctors registered yet. Select &quot;Add doctor&quot; to enroll the first doctor.
                      </td>
                    </tr>
                  ) : (
                    doctors.map((doc) => (
                      <tr key={doc.id} className="transition-colors duration-150 hover:bg-[#f7f5f0]/50">
                        <td className="px-6 py-4">
                          <div className="font-medium text-[#191b1a]">{doc.full_name}</div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[#525450]">
                            <span>{doc.email}</span>
                            {doc.phone_number && (
                              <span className="font-mono tabular-nums text-[#6e706a]">
                                {doc.phone_number}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-6 py-4">
                          <span className="rounded-md bg-[#efece5] px-2.5 py-1 text-xs font-medium text-[#525450]">
                            {doc.specialty_name || 'General'}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-6 py-4 font-mono text-xs tabular-nums text-[#525450]">
                          {doc.license_number}
                        </td>
                        <td className="whitespace-nowrap px-6 py-4">
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#191b1a]">
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                doc.is_active ? 'bg-[#047857]' : 'bg-[#b91c1c]'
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
                              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#e4e0d8] bg-white px-2.5 text-xs font-medium text-[#191b1a] transition-colors duration-150 hover:bg-[#efece5]/70"
                            >
                              <Edit3 className="h-3.5 w-3.5 text-[#525450]" strokeWidth={1.5} />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openShiftsModal(doc)}
                              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#e4e0d8] bg-white px-2.5 text-xs font-medium text-[#191b1a] transition-colors duration-150 hover:bg-[#efece5]/70"
                            >
                              <Clock className="h-3.5 w-3.5 text-[#525450]" strokeWidth={1.5} />
                              <span>Shifts</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(doc.id)}
                              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border bg-white px-2.5 text-xs font-medium transition-colors duration-150 ${
                                doc.is_active
                                  ? 'border-[#fecaca] text-[#b91c1c] hover:bg-[#fef2f2]'
                                  : 'border-[#7ecba9] text-[#047857] hover:bg-[#e6f6ef]'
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
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#191b1a]/35 backdrop-blur-[2px] p-4">
            <div className="w-full max-w-lg rounded-2xl border border-[#e4e0d8] bg-white p-6 shadow-[0_12px_32px_rgba(25,27,26,0.12)]">
              <div className="flex items-center justify-between border-b border-[#e4e0d8] pb-4">
                <h3 className="text-lg font-medium text-[#191b1a]">Register doctor</h3>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-lg p-1.5 text-[#6e706a] transition-colors duration-150 hover:bg-[#efece5] hover:text-[#191b1a]"
                >
                  <X className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>

              <form onSubmit={handleCreateDoctor} className="mt-5 space-y-4">
                {modalError && (
                  <div className="flex items-start gap-2 rounded-xl border border-[#fecaca] bg-[#fef2f2] p-3 text-xs text-[#b91c1c]">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
                    <span>{modalError}</span>
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-[#191b1a]">Full name</label>
                  <input
                    type="text"
                    required
                    value={formData.fullName}
                    onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                    placeholder="Dr. Elena Ionescu"
                    className="h-10 w-full rounded-lg border border-[#e4e0d8] bg-white px-3 text-sm text-[#191b1a] placeholder:text-[#8c8e87] focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-[#191b1a]">Email address</label>
                    <input
                      type="email"
                      required
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="doctor@vitalismed.com"
                      className="h-10 w-full rounded-lg border border-[#e4e0d8] bg-white px-3 text-sm text-[#191b1a] placeholder:text-[#8c8e87] focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-[#191b1a]">Password</label>
                    <input
                      type="password"
                      required
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      placeholder="Set password"
                      className="h-10 w-full rounded-lg border border-[#e4e0d8] bg-white px-3 text-sm text-[#191b1a] placeholder:text-[#8c8e87] focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-[#191b1a]">Specialty</label>
                    <div className="relative">
                      <select
                        required
                        value={formData.specialtyId}
                        onChange={(e) => setFormData({ ...formData, specialtyId: e.target.value })}
                        className="h-10 w-full appearance-none rounded-lg border border-[#e4e0d8] bg-white pl-3 pr-8 text-sm text-[#191b1a] focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
                      >
                        <option value="">Select specialty</option>
                        {specialties.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6e706a]"
                        strokeWidth={1.5}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-[#191b1a]">Medical license</label>
                    <input
                      type="text"
                      required
                      value={formData.licenseNumber}
                      onChange={(e) => setFormData({ ...formData, licenseNumber: e.target.value })}
                      placeholder="LIC-12345"
                      className="h-10 w-full rounded-lg border border-[#e4e0d8] bg-white px-3 font-mono text-sm text-[#191b1a] placeholder:font-sans placeholder:text-[#8c8e87] focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-[#191b1a]">Phone number</label>
                  <input
                    type="tel"
                    inputMode="tel"
                    pattern="^\+?[\d\s\-()]{7,20}$"
                    title="Enter 7-15 digits (e.g. +40 700 000 000)"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: sanitizePhoneInput(e.target.value) })}
                    placeholder="+40 700 000 000"
                    className="h-10 w-full rounded-lg border border-[#e4e0d8] bg-white px-3 text-sm text-[#191b1a] placeholder:text-[#8c8e87] focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-[#191b1a]">Biography (optional)</label>
                  <textarea
                    rows="2"
                    value={formData.bio}
                    onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                    placeholder="Medical qualifications and specialty focus"
                    className="w-full rounded-lg border border-[#e4e0d8] bg-white p-3 text-sm text-[#191b1a] placeholder:text-[#8c8e87] focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
                  ></textarea>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="h-9 rounded-lg border border-[#e4e0d8] bg-white px-4 text-xs font-medium text-[#525450] transition-colors duration-150 hover:bg-[#efece5]/70 hover:text-[#191b1a]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="h-9 rounded-lg bg-[#1d4ed8] px-4 text-xs font-medium text-white transition-[background-color,transform] duration-150 hover:bg-[#1e40af] active:scale-[0.98]"
                  >
                    Save doctor
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {editingDoctor && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#191b1a]/35 backdrop-blur-[2px] p-4">
            <div className="w-full max-w-lg rounded-2xl border border-[#e4e0d8] bg-white p-6 shadow-[0_12px_32px_rgba(25,27,26,0.12)]">
              <div className="flex items-start justify-between border-b border-[#e4e0d8] pb-4">
                <div>
                  <h3 className="text-lg font-medium text-[#191b1a]">Edit doctor profile</h3>
                  <p className="mt-0.5 text-xs text-[#525450]">{editingDoctor.email}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingDoctor(null)}
                  className="rounded-lg p-1.5 text-[#6e706a] transition-colors duration-150 hover:bg-[#efece5] hover:text-[#191b1a]"
                >
                  <X className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>

              <form onSubmit={handleUpdateDoctor} className="mt-5 space-y-4">
                {modalError && (
                  <div className="flex items-start gap-2 rounded-xl border border-[#fecaca] bg-[#fef2f2] p-3 text-xs text-[#b91c1c]">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
                    <span>{modalError}</span>
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-[#191b1a]">Full name</label>
                  <input
                    type="text"
                    required
                    value={editFormData.fullName}
                    onChange={(e) => setEditFormData({ ...editFormData, fullName: e.target.value })}
                    className="h-10 w-full rounded-lg border border-[#e4e0d8] bg-white px-3 text-sm text-[#191b1a] focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-[#191b1a]">Specialty</label>
                    <div className="relative">
                      <select
                        required
                        value={editFormData.specialtyId}
                        onChange={(e) => setEditFormData({ ...editFormData, specialtyId: e.target.value })}
                        className="h-10 w-full appearance-none rounded-lg border border-[#e4e0d8] bg-white pl-3 pr-8 text-sm text-[#191b1a] focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
                      >
                        <option value="">Select specialty</option>
                        {specialties.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6e706a]"
                        strokeWidth={1.5}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-[#191b1a]">Medical license</label>
                    <input
                      type="text"
                      required
                      value={editFormData.licenseNumber}
                      onChange={(e) => setEditFormData({ ...editFormData, licenseNumber: e.target.value })}
                      className="h-10 w-full rounded-lg border border-[#e4e0d8] bg-white px-3 font-mono text-sm text-[#191b1a] focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-[#191b1a]">Phone number</label>
                  <input
                    type="tel"
                    inputMode="tel"
                    pattern="^\+?[\d\s\-()]{7,20}$"
                    title="Enter 7-15 digits (e.g. +40 700 000 000)"
                    value={editFormData.phone}
                    onChange={(e) => setEditFormData({ ...editFormData, phone: sanitizePhoneInput(e.target.value) })}
                    className="h-10 w-full rounded-lg border border-[#e4e0d8] bg-white px-3 text-sm text-[#191b1a] focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-[#191b1a]">Biography (optional)</label>
                  <textarea
                    rows="2"
                    value={editFormData.bio}
                    onChange={(e) => setEditFormData({ ...editFormData, bio: e.target.value })}
                    className="w-full rounded-lg border border-[#e4e0d8] bg-white p-3 text-sm text-[#191b1a] focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
                  ></textarea>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingDoctor(null)}
                    className="h-9 rounded-lg border border-[#e4e0d8] bg-white px-4 text-xs font-medium text-[#525450] transition-colors duration-150 hover:bg-[#efece5]/70 hover:text-[#191b1a]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="h-9 rounded-lg bg-[#1d4ed8] px-4 text-xs font-medium text-white transition-[background-color,transform] duration-150 hover:bg-[#1e40af] active:scale-[0.98]"
                  >
                    Save changes
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {selectedDoctorForShifts && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#191b1a]/35 backdrop-blur-[2px] p-4">
            <div className="w-full max-w-xl rounded-2xl border border-[#e4e0d8] bg-white p-6 shadow-[0_12px_32px_rgba(25,27,26,0.12)]">
              <div className="flex items-start justify-between border-b border-[#e4e0d8] pb-4">
                <div>
                  <h3 className="text-lg font-medium text-[#191b1a]">
                    Weekly shifts · {selectedDoctorForShifts.full_name}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#525450]">{selectedDoctorForShifts.specialty_name}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedDoctorForShifts(null)}
                  className="rounded-lg p-1.5 text-[#6e706a] transition-colors duration-150 hover:bg-[#efece5] hover:text-[#191b1a]"
                >
                  <X className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>

              {shiftError && (
                <div className="mt-4 flex items-start gap-2 rounded-xl border border-[#fecaca] bg-[#fef2f2] p-3 text-xs text-[#b91c1c]">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
                  <span>{shiftError}</span>
                </div>
              )}

              <form
                onSubmit={handleAddShift}
                className="mt-4 flex flex-wrap items-end gap-3 rounded-xl border border-[#e4e0d8] bg-[#f7f5f0] p-3.5"
              >
                <div className="min-w-[130px] flex-1">
                  <label className="mb-1 block text-xs font-medium text-[#525450]">Day</label>
                  <div className="relative">
                    <select
                      value={shiftForm.dayOfWeek}
                      onChange={(e) => setShiftForm({ ...shiftForm, dayOfWeek: e.target.value })}
                      className="h-9 w-full appearance-none rounded-lg border border-[#e4e0d8] bg-white pl-2.5 pr-8 text-xs capitalize text-[#191b1a] focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
                    >
                      {DAYS.map((d) => (
                        <option key={d} value={d} className="capitalize">
                          {d}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6e706a]"
                      strokeWidth={1.5}
                    />
                  </div>
                </div>

                <div className="w-28">
                  <label className="mb-1 block text-xs font-medium text-[#525450]">Start time</label>
                  <CompactTimePicker
                    value={shiftForm.startTime}
                    onChange={(val) => setShiftForm({ ...shiftForm, startTime: val })}
                  />
                </div>

                <div className="w-28">
                  <label className="mb-1 block text-xs font-medium text-[#525450]">End time</label>
                  <CompactTimePicker
                    value={shiftForm.endTime}
                    onChange={(val) => setShiftForm({ ...shiftForm, endTime: val })}
                  />
                </div>

                <button
                  type="submit"
                  className="h-9 rounded-lg bg-[#1d4ed8] px-3.5 text-xs font-medium text-white transition-[background-color,transform] duration-150 hover:bg-[#1e40af] active:scale-[0.98]"
                >
                  Add shift
                </button>
              </form>

              <div className="mt-4 max-h-60 divide-y divide-[#e4e0d8] overflow-y-auto rounded-xl border border-[#e4e0d8]">
                {shifts.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[#6e706a]">
                    No recurring shifts assigned yet.
                  </p>
                ) : (
                  shifts.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between bg-white px-4 py-2.5"
                    >
                      <div className="flex items-center gap-4">
                        <span className="w-24 text-xs font-medium capitalize text-[#191b1a]">
                          {s.day_of_week}
                        </span>
                        <span className="font-mono text-xs tabular-nums text-[#525450]">
                          {formatTime(s.start_time)} – {formatTime(s.end_time)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteShift(s.id)}
                        aria-label={`Remove ${s.day_of_week} shift`}
                        className="rounded-md p-1 text-[#6e706a] transition-colors duration-150 hover:bg-[#fef2f2] hover:text-[#b91c1c]"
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
