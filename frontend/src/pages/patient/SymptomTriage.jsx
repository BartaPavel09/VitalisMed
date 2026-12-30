import { useState } from 'react'
import { AlertCircle, AlertTriangle, ArrowLeft, ArrowRight, Stethoscope } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import client from '../../api/client'
import { extractApiError } from '../../utils/apiError'
import { URGENCY_DOT } from '../../utils/statusStyles'

/**
 * Patient AI symptom triage page classifying English symptom descriptions into specialty and medical urgency.
 *
 * @return {JSX.Element} Symptom triage analysis interface.
 */
export default function SymptomTriage() {
  const [symptoms, setSymptoms] = useState('')
  const [analyzing, setAnalyzing] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)

  const navigate = useNavigate()

  const handleAnalyze = async (e) => {
    e.preventDefault()
    if (symptoms.trim().length < 5) {
      setError('Please describe your symptoms in at least 5 characters.')
      return
    }

    setAnalyzing(true)
    setError('')
    try {
      const res = await client.post('/triage/analyze', {
        symptoms: symptoms.trim()
      })
      setResult(res.data)
    } catch (err) {
      setError(extractApiError(err, 'Failed to analyze symptoms. Please try again.'))
    } finally {
      setAnalyzing(false)
    }
  }

  const handleProceedToBooking = () => {
    if (!result) return
    navigate('/patient/book', {
      state: {
        specialtyId: String(result.recommended_specialty_id),
        symptoms: symptoms.trim(),
        triageUrgency: result.urgency
      }
    })
  }

  return (
    <div className="page-shell">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <Link to="/patient/dashboard" className="back-link">
          <ArrowLeft className="h-4 w-4 text-ink-muted" strokeWidth={1.5} />
          <span>Back to overview</span>
        </Link>

        <div className="card p-6 sm:p-8">
          <div className="border-b border-line pb-5">
            <h1 className="text-2xl font-medium tracking-[-0.02em] text-ink">
              Symptom triage
            </h1>
            <p className="mt-1 text-sm text-ink-secondary">
              Describe your symptoms in English to identify a recommended medical specialty and urgency estimate before scheduling
            </p>
          </div>

          {error && (
            <div className="alert-error mt-6">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleAnalyze} className="mt-6 space-y-4">
            <div>
              <label htmlFor="triage-symptoms" className="mb-1.5 block text-sm font-medium text-ink">
                Symptoms description (English)
              </label>
              <textarea
                id="triage-symptoms"
                rows="4"
                required
                minLength={5}
                maxLength={2000}
                value={symptoms}
                onChange={(e) => setSymptoms(e.target.value)}
                placeholder="Example: Persistent throbbing headache on one side with blurred vision and light sensitivity for two days"
                className="textarea-field p-3.5 leading-relaxed"
              />
              <div className="mt-1.5 flex items-center justify-between text-xs text-ink-muted">
                <span>Informational guidance only, not a medical diagnosis</span>
                <span className="font-mono tabular-nums">{symptoms.length}/2000</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={analyzing}
              className="btn-primary w-full gap-2"
            >
              {analyzing ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"></span>
                  <span>Analyzing symptoms...</span>
                </>
              ) : (
                <>
                  <Stethoscope className="h-4 w-4" strokeWidth={1.5} />
                  <span>Analyze symptoms</span>
                </>
              )}
            </button>
          </form>

          {result && (
            <div className="mt-8 space-y-5 border-t border-line pt-6">
              {result.urgency === 'emergency' && (
                <div className="alert-error gap-3 p-4">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
                  <div>
                    <div className="font-medium">Emergency advisory</div>
                    <p className="mt-1 text-xs leading-relaxed text-danger-hover">
                      {result.advisory_message}
                    </p>
                  </div>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="panel-inset bg-page/70 p-5">
                  <div className="text-xs text-ink-muted">Recommended specialty</div>
                  <div className="mt-1.5 text-xl font-medium tracking-[-0.015em] text-ink">
                    {result.recommended_specialty_name}
                  </div>
                  <div className="mt-0.5 font-mono text-xs tabular-nums text-ink-muted">
                    Confidence {(result.specialty_confidence * 100).toFixed(1)}%
                  </div>

                  <div className="mt-4 space-y-2.5">
                    {result.specialty_scores.map((item, index) => {
                      const isTop = index === 0
                      return (
                        <div key={item.specialty_id}>
                          <div className="mb-1 flex items-center justify-between text-xs">
                            <span className={isTop ? 'font-medium text-ink' : 'text-ink-secondary'}>
                              {item.specialty_name}
                            </span>
                            <span className="font-mono tabular-nums text-ink-muted">
                              {(item.confidence * 100).toFixed(1)}%
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-line">
                            <div
                              className={`h-full rounded-full ${isTop ? 'bg-primary' : 'bg-bar-muted'}`}
                              style={{ width: `${Math.round(item.confidence * 100)}%` }}
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>

                <div className="panel-inset flex flex-col justify-between bg-page/70 p-5">
                  <div>
                    <div className="text-xs text-ink-muted">Estimated urgency</div>
                    <div className="mt-2 flex items-center gap-3">
                      <span className="inline-flex items-center gap-2 text-lg font-medium capitalize text-ink">
                        <span
                          className={`h-2 w-2 rounded-full ${
                            URGENCY_DOT[result.urgency] || 'bg-ink-muted'
                          }`}
                        />
                        <span>{result.urgency}</span>
                      </span>
                      <span className="font-mono text-xs tabular-nums text-ink-muted">
                        {(result.urgency_confidence * 100).toFixed(1)}%
                      </span>
                    </div>
                    <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
                      {result.advisory_message}
                    </p>
                  </div>

                  <div className="mt-5 flex items-center justify-between gap-2 border-t border-line pt-3 font-mono text-xs tabular-nums text-ink-muted">
                    <span className="truncate">{result.model_name}</span>
                    <span className="shrink-0">{result.inference_time_ms} ms</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleProceedToBooking}
                className="btn-primary w-full gap-2"
              >
                <span>Book appointment in {result.recommended_specialty_name}</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
