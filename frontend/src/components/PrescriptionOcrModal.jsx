import { useState, useEffect, useRef } from 'react'
import { AlertCircle, CheckCircle2, ChevronDown, Layers, Plus, ScanLine, Trash2, Upload, X } from 'lucide-react'
import client from '../api/client'
import { formatDateTime } from '../utils/dateFormat'
import { extractApiError } from '../utils/apiError'
import { OCR_ENGINE_LABELS } from '../utils/statusStyles'

const DEFAULT_TIMES_BY_FREQ = {
  1: ['08:00'],
  2: ['08:00', '20:00'],
  3: ['08:00', '14:00', '20:00'],
  4: ['06:00', '12:00', '18:00', '23:00'],
  5: ['07:00', '11:00', '15:00', '19:00', '23:00'],
  6: ['06:00', '10:00', '14:00', '18:00', '22:00', '02:00']
}

let nextMedRowId = 1
const attachRowIds = (items) =>
  (items || []).map((item) => ({
    ...item,
    _rowId: item._rowId || `med-${nextMedRowId++}`
  }))

/**
 * Doctor modal for uploading handwritten prescription scans, running single or 3-engine OCR comparison,
 * reviewing watermarked reference previews, editing medication schedules, and saving or completing appointments.
 *
 * @param {object} props Component props.
 * @param {object} props.appointment Target appointment record.
 * @param {function} props.onClose Callback invoked when closing the modal.
 * @param {function} props.onSaved Callback invoked after successfully saving a prescription.
 * @return {JSX.Element} Prescription digitization and review modal.
 */
export default function PrescriptionOcrModal({ appointment, onClose, onSaved }) {
  const [selectedFile, setSelectedFile] = useState(null)
  const [selectedEngine, setSelectedEngine] = useState('easyocr')
  const [usePreprocessing, setUsePreprocessing] = useState(true)
  const [scanning, setScanning] = useState(false)
  const [saving, setSaving] = useState(false)
  const [loadingExisting, setLoadingExisting] = useState(false)
  const [error, setError] = useState('')
  const [ocrResults, setOcrResults] = useState([])
  const [appliedEngine, setAppliedEngine] = useState('')
  const [rawText, setRawText] = useState('')
  const [watermarkedPreview, setWatermarkedPreview] = useState('')
  const [diagnosis, setDiagnosis] = useState('')
  const [medicationInstructions, setMedicationInstructions] = useState('')
  const [medications, setMedications] = useState([])
  const objectUrlRef = useRef(null)

  const revokePreviewUrl = () => {
    if (objectUrlRef.current) {
      window.URL.revokeObjectURL(objectUrlRef.current)
      objectUrlRef.current = null
    }
  }

  useEffect(() => {
    let active = true

    const loadExistingPrescription = async () => {
      if (!appointment?.has_prescription) return
      setLoadingExisting(true)
      setError('')
      try {
        const res = await client.get(`/prescriptions/appointments/${appointment.id}`)
        if (!active) return
        setDiagnosis(res.data.diagnosis || '')
        setMedicationInstructions(res.data.medication_instructions || '')
        setAppliedEngine(res.data.ocr_engine_used || '')
        setRawText(res.data.ocr_raw_text || '')
        setMedications(attachRowIds(res.data.medication_schedule))

        if (res.data.has_watermarked_image) {
          const imgRes = await client.get(`/prescriptions/appointments/${appointment.id}/image`, {
            responseType: 'blob'
          })
          const nextUrl = window.URL.createObjectURL(imgRes.data)
          if (!active) {
            window.URL.revokeObjectURL(nextUrl)
            return
          }
          revokePreviewUrl()
          objectUrlRef.current = nextUrl
          setWatermarkedPreview(nextUrl)
        }
      } catch (err) {
        if (!active) return
        setError(extractApiError(err, 'Failed to load saved prescription details.'))
      } finally {
        if (active) setLoadingExisting(false)
      }
    }

    loadExistingPrescription()

    return () => {
      active = false
      revokePreviewUrl()
    }
  }, [appointment])

  const applyEngineResult = (engineResult) => {
    if (!engineResult || !engineResult.available) return
    setAppliedEngine(engineResult.engine)
    setRawText(engineResult.raw_text || '')
    if (engineResult.parsed_diagnosis) {
      setDiagnosis(engineResult.parsed_diagnosis)
    }
    setMedicationInstructions(engineResult.cleaned_text || engineResult.raw_text || '')
    setMedications(attachRowIds(engineResult.parsed_medications))
  }

  const runOcrScan = async (engineParam) => {
    if (!selectedFile) {
      setError('Please select a prescription image file before running OCR.')
      return
    }
    setScanning(true)
    setError('')
    try {
      const formData = new FormData()
      formData.append('file', selectedFile)

      const res = await client.post(
        `/prescriptions/appointments/${appointment.id}/ocr?engine=${engineParam}&use_preprocessing=${usePreprocessing}`,
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      )

      setOcrResults(res.data.results || [])
      revokePreviewUrl()
      setWatermarkedPreview(res.data.watermarked_preview_base64 || '')

      const firstAvailable = (res.data.results || []).find((item) => item.available)
      if (firstAvailable) {
        applyEngineResult(firstAvailable)
      } else {
        setError('Selected OCR engine could not process this image. Verify OCR dependencies are installed.')
      }
    } catch (err) {
      setError(extractApiError(err, 'Failed to run OCR scan on prescription image.'))
    } finally {
      setScanning(false)
    }
  }

  const handleAddMedication = () => {
    setMedications((prev) => [
      ...prev,
      {
        _rowId: `med-${nextMedRowId++}`,
        medication_name: '',
        dosage: '',
        frequency_per_day: 2,
        duration_days: 7,
        times: ['08:00', '20:00'],
        notes: ''
      }
    ])
  }

  const handleMedicationChange = (index, field, value) => {
    setMedications((prev) =>
      prev.map((item, idx) => {
        if (idx !== index) return item
        if (field === 'frequency_per_day') {
          const freq = Math.max(1, Math.min(6, parseInt(value, 10) || 1))
          const nextTimes = DEFAULT_TIMES_BY_FREQ[freq] || item.times
          return {
            ...item,
            frequency_per_day: freq,
            times: nextTimes,
            times_text: (nextTimes || []).join(', ')
          }
        }
        if (field === 'duration_days') {
          return { ...item, duration_days: Math.max(1, Math.min(180, parseInt(value, 10) || 1)) }
        }
        if (field === 'times_text') {
          return { ...item, times_text: value }
        }
        return { ...item, [field]: value }
      })
    )
  }

  const handleRemoveMedication = (index) => {
    setMedications((prev) => prev.filter((_, idx) => idx !== index))
  }

  const handleSave = async (completeAfterSave) => {
    const hasMissingMedName = medications.some(
      (m) => !m.medication_name || !m.medication_name.trim()
    )
    if (hasMissingMedName) {
      setError('Please enter a medication name for every schedule row, or remove unused rows.')
      return
    }

    setSaving(true)
    setError('')
    try {
      const validMeds = medications.map((m) => {
        const parsedTimes =
          typeof m.times_text === 'string'
            ? m.times_text
                .split(',')
                .map((t) => t.trim())
                .filter(Boolean)
            : m.times || []
        return {
          medication_name: m.medication_name.trim(),
          dosage: (m.dosage || '').trim(),
          frequency_per_day: m.frequency_per_day || 1,
          duration_days: m.duration_days || 7,
          times: parsedTimes.length > 0 ? parsedTimes : ['08:00'],
          notes: m.notes || null
        }
      })

      const formData = new FormData()
      formData.append('diagnosis', diagnosis || '')
      formData.append('medication_instructions', medicationInstructions || '')
      formData.append('ocr_engine_used', appliedEngine || '')
      formData.append('ocr_raw_text', rawText || '')
      formData.append('medication_schedule_json', JSON.stringify(validMeds))
      formData.append('complete_appointment', completeAfterSave ? 'true' : 'false')
      if (selectedFile) {
        formData.append('file', selectedFile)
      }

      await client.post(`/prescriptions/appointments/${appointment.id}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })

      onSaved(
        completeAfterSave
          ? 'Prescription saved and appointment completed.'
          : 'Prescription saved.'
      )
    } catch (err) {
      setError(extractApiError(err, 'Failed to save prescription.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="modal-backdrop">
      <div className="modal-panel flex max-h-[90vh] max-w-4xl flex-col overflow-hidden">
        <div className="flex items-start justify-between border-b border-line px-6 py-4">
          <div>
            <h3 className="text-lg font-medium text-ink">Prescription</h3>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-ink-secondary">
              <span>{appointment.patient_name}</span>
              <span className="font-mono tabular-nums text-ink-muted">
                {formatDateTime(appointment.appointment_date)}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="btn-icon-close"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {error && (
            <div className="alert-error text-xs">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
              <span>{error}</span>
            </div>
          )}

          {loadingExisting ? (
            <div className="flex h-40 items-center justify-center">
              <div className="spinner"></div>
            </div>
          ) : (
            <>
              <div className="panel-inset space-y-4 bg-page/70 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="text-sm font-medium text-ink">
                    Upload handwritten prescription scan
                  </div>
                  <label className="btn-secondary h-9 cursor-pointer px-3 text-xs">
                    <Upload className="h-3.5 w-3.5 text-ink-secondary" strokeWidth={1.5} />
                    <span>{selectedFile ? selectedFile.name : 'Choose image (PNG or JPG)'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0] || null
                        setSelectedFile(file)
                        setOcrResults([])
                        setError('')
                      }}
                    />
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative">
                    <select
                      value={selectedEngine}
                      onChange={(e) => setSelectedEngine(e.target.value)}
                      className="filter-select font-medium"
                    >
                      <option value="easyocr">EasyOCR</option>
                      <option value="tesseract">Tesseract</option>
                      <option value="paddleocr">PaddleOCR</option>
                    </select>
                    <ChevronDown
                      className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
                      strokeWidth={1.5}
                    />
                  </div>

                  <label className="inline-flex items-center gap-2 text-xs text-ink-secondary">
                    <input
                      type="checkbox"
                      checked={usePreprocessing}
                      onChange={(e) => setUsePreprocessing(e.target.checked)}
                      className="checkbox-field"
                    />
                    OpenCV preprocessing
                  </label>

                  <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
                    <button
                      type="button"
                      disabled={!selectedFile || scanning}
                      onClick={() => runOcrScan(selectedEngine)}
                      className="btn-primary h-9 px-3.5 text-xs"
                    >
                      <ScanLine className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span>{scanning ? 'Running OCR...' : 'Run engine'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={!selectedFile || scanning}
                      onClick={() => runOcrScan('all')}
                      className="btn-secondary h-9 px-3.5 text-xs"
                    >
                      <Layers className="h-3.5 w-3.5 text-ink-secondary" strokeWidth={1.5} />
                      <span>Compare all 3</span>
                    </button>
                  </div>
                </div>
              </div>

              {ocrResults.length > 0 && (
                <div>
                  <div className="mb-2 text-xs font-medium text-ink-muted">
                    OCR results ({ocrResults.length === 3 ? 'comparative mode' : 'single engine'})
                  </div>
                  <div className={`grid gap-3 ${ocrResults.length > 1 ? 'md:grid-cols-3' : 'grid-cols-1'}`}>
                    {ocrResults.map((res) => {
                      const isActive = appliedEngine === res.engine && res.available
                      return (
                        <div
                          key={res.engine}
                          className={`flex flex-col justify-between rounded-xl border p-4 text-xs ${
                            isActive
                              ? 'border-primary bg-page'
                              : 'border-line bg-surface'
                          }`}
                        >
                          <div>
                            <div className="mb-2 flex items-center justify-between gap-2">
                              <span className="font-medium text-ink">
                                {OCR_ENGINE_LABELS[res.engine] || res.engine}
                              </span>
                              <span className="font-mono text-xs tabular-nums text-ink-muted">
                                {res.latency_ms} ms
                              </span>
                            </div>

                            {res.available ? (
                              <pre className="max-h-28 overflow-y-auto whitespace-pre-wrap rounded-lg border border-line bg-surface p-2.5 font-mono text-xs leading-relaxed text-ink">
                                {res.cleaned_text || 'No text detected'}
                              </pre>
                            ) : (
                              <div className="rounded-lg border border-danger-line bg-danger-soft p-2.5 text-xs text-danger">
                                Engine unavailable: {res.error}
                              </div>
                            )}
                          </div>

                          {res.available && (
                            <div className="mt-3 flex items-center justify-between gap-2">
                              <span className="font-mono text-xs tabular-nums text-ink-muted">
                                {res.parsed_medications.length}{' '}
                                {res.parsed_medications.length === 1 ? 'medication' : 'medications'}
                              </span>
                              <button
                                type="button"
                                onClick={() => applyEngineResult(res)}
                                className={
                                  isActive
                                    ? 'btn-primary h-8 gap-1 px-2.5 text-xs'
                                    : 'btn-secondary h-8 gap-1 px-2.5 text-xs'
                                }
                              >
                                {isActive && <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} />}
                                <span>{isActive ? 'Selected' : 'Use result'}</span>
                              </button>
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              <div className="grid gap-5 lg:grid-cols-2">
                <div className="space-y-4">
                  <div>
                    <label htmlFor="rx-diagnosis" className="mb-1.5 block text-sm font-medium text-ink">
                      Diagnosis
                    </label>
                    <input
                      id="rx-diagnosis"
                      type="text"
                      value={diagnosis}
                      onChange={(e) => setDiagnosis(e.target.value)}
                      placeholder="Seasonal allergic rhinitis"
                      className="input-field"
                    />
                  </div>

                  <div>
                    <label htmlFor="rx-instructions" className="mb-1.5 block text-sm font-medium text-ink">
                      Medication administration instructions
                    </label>
                    <textarea
                      id="rx-instructions"
                      rows="5"
                      value={medicationInstructions}
                      onChange={(e) => setMedicationInstructions(e.target.value)}
                      placeholder="Enter or adjust prescription instructions"
                      className="textarea-field leading-relaxed"
                    />
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 text-sm font-medium text-ink">
                    Watermarked preview
                  </div>
                  {watermarkedPreview ? (
                    <div className="panel-inset overflow-hidden">
                      <img
                        src={watermarkedPreview}
                        alt="Watermarked prescription preview"
                        className="max-h-60 w-full object-contain"
                      />
                    </div>
                  ) : (
                    <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-line-strong bg-page/60 px-6 text-center text-xs text-ink-muted">
                      Upload a prescription image and run OCR to preview the watermarked copy
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-3 border-t border-line pt-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-medium text-ink">
                      Medication reminder schedule
                    </div>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      Saved entries generate patient medication calendar (.ics) reminders
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddMedication}
                    className="btn-secondary h-8 px-3 text-xs"
                  >
                    <Plus className="h-3.5 w-3.5 text-ink-secondary" strokeWidth={1.5} />
                    <span>Add medication</span>
                  </button>
                </div>

                {medications.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-line-strong bg-page/60 p-4 text-center text-xs text-ink-muted">
                    No medication schedule rows yet. Run OCR on a scan or select &quot;Add medication&quot;
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {medications.map((med, idx) => (
                      <div
                        key={med._rowId}
                        className="panel-inset grid grid-cols-1 gap-2.5 bg-page/60 p-3.5 sm:grid-cols-12 sm:items-end"
                      >
                        <div className="sm:col-span-3">
                          <label className="mb-1 block text-xs text-ink-muted">Medication</label>
                          <input
                            type="text"
                            value={med.medication_name}
                            onChange={(e) => handleMedicationChange(idx, 'medication_name', e.target.value)}
                            placeholder="Ibuprofen"
                            className="filter-input w-full px-2.5"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="mb-1 block text-xs text-ink-muted">Dosage</label>
                          <input
                            type="text"
                            value={med.dosage}
                            onChange={(e) => handleMedicationChange(idx, 'dosage', e.target.value)}
                            placeholder="400 mg"
                            className="filter-input w-full px-2.5"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="mb-1 block text-xs text-ink-muted">Times per day</label>
                          <input
                            type="number"
                            min="1"
                            max="6"
                            value={med.frequency_per_day}
                            onChange={(e) => handleMedicationChange(idx, 'frequency_per_day', e.target.value)}
                            className="filter-input w-full px-2.5 font-mono tabular-nums"
                          />
                        </div>
                        <div className="sm:col-span-1">
                          <label className="mb-1 block text-xs text-ink-muted">Days</label>
                          <input
                            type="number"
                            min="1"
                            max="180"
                            value={med.duration_days}
                            onChange={(e) => handleMedicationChange(idx, 'duration_days', e.target.value)}
                            className="filter-input w-full px-2.5 font-mono tabular-nums"
                          />
                        </div>
                        <div className="sm:col-span-3">
                          <label className="mb-1 block text-xs text-ink-muted">Hours (HH:MM)</label>
                          <input
                            type="text"
                            value={med.times_text ?? (med.times || []).join(', ')}
                            onChange={(e) => handleMedicationChange(idx, 'times_text', e.target.value)}
                            placeholder="08:00, 14:00, 20:00"
                            className="filter-input w-full px-2.5 font-mono tabular-nums"
                          />
                        </div>
                        <div className="flex justify-end sm:col-span-1">
                          <button
                            type="button"
                            onClick={() => handleRemoveMedication(idx)}
                            aria-label="Remove medication"
                            title="Remove medication"
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted transition-colors duration-150 hover:bg-danger-soft hover:text-danger"
                          >
                            <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-page/70 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="btn-secondary h-9 text-xs text-ink-secondary hover:text-ink"
          >
            Close
          </button>
          <button
            type="button"
            disabled={saving || loadingExisting}
            onClick={() => handleSave(false)}
            className="btn-secondary h-9 text-xs"
          >
            {saving ? 'Saving...' : 'Save prescription'}
          </button>
          {appointment.status === 'scheduled' && (() => {
            const hasStarted = new Date() >= new Date(appointment.appointment_date)
            return (
              <button
                type="button"
                disabled={saving || loadingExisting || !hasStarted}
                title={
                  hasStarted
                    ? 'Save prescription and mark appointment as completed'
                    : 'Cannot complete an appointment before its scheduled start time'
                }
                onClick={() => handleSave(true)}
                className="btn-primary h-9 text-xs"
              >
                {saving ? 'Saving...' : 'Save & complete appointment'}
              </button>
            )
          })()}
        </div>
      </div>
    </div>
  )
}
