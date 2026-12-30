/**
 * Reusable read-only list of structured medication schedule entries.
 *
 * @param {object} props Component props.
 * @param {Array<object>} props.medications Structured medication schedule items.
 * @return {JSX.Element|null} Rendered medication schedule rows.
 */
export default function MedicationScheduleList({ medications }) {
  if (!medications?.length) return null

  return (
    <div className="space-y-2">
      {medications.map((med, idx) => (
        <div
          key={`${med.medication_name || 'med'}-${med.dosage || ''}-${idx}`}
          className="panel-inset flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
        >
          <div className="min-w-0">
            <div>
              <span className="font-medium text-ink">{med.medication_name}</span>
              {med.dosage && <span className="ml-1.5 text-ink-secondary">{med.dosage}</span>}
            </div>
            {med.notes && (
              <div className="mt-0.5 text-ink-muted">{med.notes}</div>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3 text-ink-secondary">
            <span className="font-mono tabular-nums">
              {med.frequency_per_day || 1}{' '}
              {(med.frequency_per_day || 1) === 1 ? 'time/day' : 'times/day'}
            </span>
            <span className="rounded-md border border-line bg-surface px-2 py-0.5 font-mono text-xs tabular-nums">
              {(med.times || []).join(', ')}
            </span>
            <span className="font-mono tabular-nums">
              {med.duration_days} {med.duration_days === 1 ? 'day' : 'days'}
            </span>
          </div>
        </div>
      ))}
    </div>
  )
}
