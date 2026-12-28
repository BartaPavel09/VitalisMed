import { useState, useEffect } from 'react'
import { AlertCircle, ArrowLeft, Check, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import client from '../../api/client'
import { formatDate } from '../../utils/dateFormat'
import { extractApiError } from '../../utils/apiError'

const STATUS_DOT = {
  pending: 'bg-[#b45309]',
  approved: 'bg-[#047857]',
  rejected: 'bg-[#b91c1c]'
}

/**
 * Admin portal for reviewing and approving or rejecting doctor vacation requests.
 *
 * @return {JSX.Element} Vacation request management view.
 */
export default function VacationApprovals() {
  const [vacations, setVacations] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    async function loadInitialVacations() {
      try {
        const res = await client.get('/admin/vacations')
        if (!active) return
        setVacations(res.data)
      } catch {
        if (!active) return
        setError('Failed to load vacation requests.')
      } finally {
        if (active) setLoading(false)
      }
    }

    loadInitialVacations()
    return () => {
      active = false
    }
  }, [])

  const fetchVacations = async () => {
    setError('')
    try {
      const res = await client.get('/admin/vacations')
      setVacations(res.data)
    } catch {
      setError('Failed to load vacation requests.')
    } finally {
      setLoading(false)
    }
  }

  const handleUpdateStatus = async (id, newStatus) => {
    setError('')
    try {
      await client.patch(`/admin/vacations/${id}/status`, { status: newStatus })
      fetchVacations()
    } catch (err) {
      setError(extractApiError(err, 'Failed to update vacation request status.'))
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

        <div className="mb-8">
          <h1 className="text-2xl sm:text-3xl font-medium tracking-[-0.02em] text-[#191b1a]">
            Vacation requests
          </h1>
          <p className="mt-1 text-sm text-[#525450]">
            Review and approve or reject doctor vacation requests
          </p>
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
                    <th className="px-6 py-3 font-medium">Request</th>
                    <th className="px-6 py-3 font-medium">Vacation interval</th>
                    <th className="px-6 py-3 font-medium">Reason</th>
                    <th className="px-6 py-3 font-medium">Status</th>
                    <th className="px-6 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e4e0d8]">
                  {vacations.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="px-6 py-12 text-center text-sm text-[#525450]">
                        No vacation requests submitted yet.
                      </td>
                    </tr>
                  ) : (
                    vacations.map((v) => (
                      <tr key={v.id} className="transition-colors duration-150 hover:bg-[#f7f5f0]/50">
                        <td className="whitespace-nowrap px-6 py-4">
                          <div className="font-mono text-xs font-medium tabular-nums text-[#191b1a]">
                            REQ-#{v.id}
                          </div>
                          <div className="mt-0.5 font-mono text-xs tabular-nums text-[#6e706a]">
                            {formatDate(v.created_at)}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-6 py-4 font-mono text-xs font-medium tabular-nums text-[#191b1a]">
                          {formatDate(v.start_date)} – {formatDate(v.end_date)}
                        </td>
                        <td className="max-w-sm px-6 py-4 text-xs text-[#525450]">
                          {v.reason || 'No justification provided'}
                        </td>
                        <td className="whitespace-nowrap px-6 py-4">
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium capitalize text-[#191b1a]">
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                STATUS_DOT[v.status] || 'bg-[#9ca3af]'
                              }`}
                            />
                            <span>{v.status}</span>
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-6 py-4 text-right">
                          {v.status === 'pending' ? (
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => handleUpdateStatus(v.id, 'approved')}
                                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#047857] px-3 text-xs font-medium text-white transition-[background-color,transform] duration-150 hover:bg-[#065f46] active:scale-[0.98]"
                              >
                                <Check className="h-3.5 w-3.5" strokeWidth={1.5} />
                                <span>Approve</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleUpdateStatus(v.id, 'rejected')}
                                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#fecaca] bg-white px-3 text-xs font-medium text-[#b91c1c] transition-colors duration-150 hover:bg-[#fef2f2]"
                              >
                                <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                                <span>Reject</span>
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs capitalize text-[#6e706a]">
                              Decision recorded ({v.status})
                            </span>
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
      </div>
    </div>
  )
}
