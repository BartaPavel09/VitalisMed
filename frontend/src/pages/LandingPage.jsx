import { Link } from 'react-router-dom'
import { CalendarCheck, FileText, Stethoscope } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

const PREVIEW_SCORES = [
  { name: 'Neurology', percent: 91.4, primary: true },
  { name: 'General Medicine', percent: 6.2, primary: false },
  { name: 'Orthopedics', percent: 2.4, primary: false }
]

const PREVIEW_SLOTS = ['09:00', '09:30', '10:00', '10:30']

/**
 * Public portal landing page introducing medical triage, prescription digitization, and appointment scheduling.
 *
 * @return {JSX.Element} Rendered landing page.
 */
export default function LandingPage() {
  const { user } = useAuth()

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col bg-page">
      <section className="flex flex-1 items-center py-12 lg:py-16">
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-10">
            <div className="animate-enter lg:col-span-6">
              <h1 className="text-4xl font-medium leading-[1.06] tracking-[-0.03em] text-ink sm:text-5xl">
                Medical scheduling and symptom triage in one clinic portal
              </h1>
              <p className="mt-5 max-w-lg text-base leading-relaxed text-ink-secondary sm:text-lg">
                Describe symptoms in plain English to identify the right specialty, reserve a 30 minute appointment within active doctor shifts, and review digital prescription notes
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                {user ? (
                  <Link
                    to="/dashboard"
                    className="btn-primary h-11 px-5 focus-visible:ring-offset-page"
                  >
                    Open dashboard
                  </Link>
                ) : (
                  <>
                    <Link
                      to="/register"
                      className="btn-primary h-11 px-5 focus-visible:ring-offset-page"
                    >
                      Register
                    </Link>
                    <Link
                      to="/login"
                      className="btn-secondary h-11 px-5 hover:border-line-strong hover:bg-subtle/60"
                    >
                      Login
                    </Link>
                  </>
                )}
              </div>
            </div>

            <div className="animate-enter lg:col-span-6">
              <div className="rounded-2xl border border-line bg-surface p-6 shadow-preview">
                <div className="flex items-center justify-between border-b border-line pb-4">
                  <div className="flex items-center gap-2 text-sm font-medium text-ink">
                    <Stethoscope className="h-4 w-4 text-ink-muted" strokeWidth={1.5} />
                    <span>Symptom triage preview</span>
                  </div>
                  <span className="font-mono text-xs tabular-nums text-ink-muted">
                    340 ms
                  </span>
                </div>

                <div className="panel-inset mt-4 px-4 py-3 text-sm leading-relaxed text-ink">
                  Throbbing headache on one side with blurred vision and light sensitivity for two days
                </div>

                <div className="mt-5 grid gap-5 sm:grid-cols-2">
                  <div>
                    <div className="text-xs text-ink-muted">Recommended specialty</div>
                    <div className="mt-1 text-base font-medium text-ink">Neurology</div>
                    <div className="mt-3 space-y-2">
                      {PREVIEW_SCORES.map((item) => (
                        <div key={item.name}>
                          <div className="mb-1 flex items-center justify-between text-xs">
                            <span className={item.primary ? 'font-medium text-ink' : 'text-ink-secondary'}>
                              {item.name}
                            </span>
                            <span className="font-mono tabular-nums text-ink-muted">
                              {item.percent.toFixed(1)}%
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-subtle">
                            <div
                              className={`h-full rounded-full ${item.primary ? 'bg-primary' : 'bg-line-strong'}`}
                              style={{ width: `${Math.round(item.percent)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="panel-inset flex flex-col justify-between bg-page/70 p-4">
                    <div>
                      <div className="text-xs text-ink-muted">Estimated urgency</div>
                      <div className="mt-2 inline-flex items-center gap-2 text-sm font-medium text-ink">
                        <span className="h-2 w-2 rounded-full bg-primary" />
                        <span>Medium</span>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
                        Suitable for a scheduled clinic appointment with the recommended specialty
                      </p>
                    </div>
                    <div className="mt-3 border-t border-line pt-2.5 font-mono text-xs tabular-nums text-ink-muted">
                      Confidence 86.2%
                    </div>
                  </div>
                </div>

                <div className="mt-5 border-t border-line pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-ink">Dr. Elena Ionescu · Neurology</span>
                    <span className="font-mono tabular-nums text-ink-muted">30-min slots</span>
                  </div>
                  <div className="mt-3 grid grid-cols-4 gap-2">
                    {PREVIEW_SLOTS.map((slot) => {
                      const selected = slot === '09:30'
                      return (
                        <div
                          key={slot}
                          className={`rounded-lg border py-1.5 text-center font-mono text-xs tabular-nums ${
                            selected
                              ? 'border-primary bg-primary font-medium text-white'
                              : 'border-line bg-page text-ink-secondary'
                          }`}
                        >
                          {slot}
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-t border-line bg-surface py-10">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 md:grid-cols-3">
            <div>
              <Stethoscope className="h-4 w-4 text-ink-secondary" strokeWidth={1.5} />
              <h2 className="mt-3 text-base font-medium text-ink">Symptom triage</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                Enter symptoms in plain English to rank matching medical specialties and review an urgency estimate before scheduling
              </p>
            </div>

            <div>
              <FileText className="h-4 w-4 text-ink-secondary" strokeWidth={1.5} />
              <h2 className="mt-3 text-base font-medium text-ink">Prescription digitization</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                Handwritten prescriptions are scanned into readable digital records marked for patient reference and adherence
              </p>
            </div>

            <div>
              <CalendarCheck className="h-4 w-4 text-ink-secondary" strokeWidth={1.5} />
              <h2 className="mt-3 text-base font-medium text-ink">Shift-aware appointments</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                Book open 30 minute slots from each doctor&apos;s weekly schedule, with cancellations allowed up to 24 hours ahead
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
