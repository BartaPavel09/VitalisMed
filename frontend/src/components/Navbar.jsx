import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { LogOut, Menu, User as UserIcon, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { AsclepiusIcon } from './MedicalIcons'

const ROLE_LINKS = {
  patient: [
    { to: '/patient/dashboard', label: 'Overview' },
    { to: '/patient/appointments', label: 'Appointments' },
    { to: '/patient/triage', label: 'Symptom triage' },
    { to: '/patient/book', label: 'Book appointment' }
  ],
  doctor: [
    { to: '/doctor/dashboard', label: 'Overview' },
    { to: '/doctor/appointments', label: 'Appointments' }
  ],
  admin: [
    { to: '/admin/dashboard', label: 'Overview' },
    { to: '/admin/doctors', label: 'Doctors' },
    { to: '/admin/specialties', label: 'Specialties' },
    { to: '/admin/vacations', label: 'Vacation requests' }
  ]
}

/**
 * Top application navigation bar with role-based links and session actions.
 *
 * @return {JSX.Element} Rendered navigation header.
 */
export default function Navbar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const navLinks = user ? ROLE_LINKS[user.role] || [] : []

  const handleLogout = () => {
    setMobileMenuOpen(false)
    logout()
    navigate('/login')
  }

  return (
    <header className="sticky top-0 z-40 border-b border-[#e4e0d8] bg-[#f7f5f0]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <Link
            to={user ? '/dashboard' : '/'}
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center gap-2 text-[17px] font-semibold tracking-[-0.015em] text-[#191b1a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]/30 rounded-md"
          >
            <AsclepiusIcon className="h-5 w-5 text-[#1d4ed8]" />
            <span>VitalisMed</span>
          </Link>

          {navLinks.length > 0 && (
            <nav className="hidden md:flex items-center gap-1" aria-label="Primary">
              {navLinks.map((item) => {
                const isActive = location.pathname === item.to
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]/30 ${
                      isActive
                        ? 'bg-[#efece5] text-[#191b1a]'
                        : 'text-[#525450] hover:bg-[#efece5]/70 hover:text-[#191b1a]'
                    }`}
                  >
                    {item.label}
                  </Link>
                )
              })}
            </nav>
          )}
        </div>

        <div className="hidden md:flex items-center gap-3">
          {user ? (
            <>
              <Link
                to="/profile"
                className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]/30 ${
                  location.pathname === '/profile'
                    ? 'bg-[#efece5] text-[#191b1a]'
                    : 'text-[#525450] hover:bg-[#efece5]/70 hover:text-[#191b1a]'
                }`}
              >
                <UserIcon className="h-4 w-4 text-[#6e706a]" strokeWidth={1.5} />
                <span className="font-medium text-[#191b1a]">{user.full_name}</span>
              </Link>

              <button
                type="button"
                onClick={handleLogout}
                aria-label="Sign out"
                title="Sign out"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#e4e0d8] bg-white text-[#525450] transition-colors duration-150 hover:border-[#d5d0c5] hover:text-[#191b1a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]/30"
              >
                <LogOut className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="px-3 py-2 text-sm font-medium text-[#525450] transition-colors duration-150 hover:text-[#191b1a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]/30 rounded-lg"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className="inline-flex h-9 items-center rounded-lg bg-[#1d4ed8] px-4 text-sm font-medium text-white transition-[background-color,transform] duration-150 hover:bg-[#1e40af] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[#f7f5f0]"
              >
                Create account
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#e4e0d8] bg-white text-[#525450] transition-colors duration-150 hover:text-[#191b1a] md:hidden"
        >
          {mobileMenuOpen ? (
            <X className="h-4 w-4" strokeWidth={1.5} />
          ) : (
            <Menu className="h-4 w-4" strokeWidth={1.5} />
          )}
        </button>
      </div>

      {mobileMenuOpen && (
        <div className="border-t border-[#e4e0d8] bg-[#f7f5f0] px-4 py-4 md:hidden">
          {user ? (
            <div className="space-y-1">
              {navLinks.map((item) => {
                const isActive = location.pathname === item.to
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`block rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-150 ${
                      isActive
                        ? 'bg-[#efece5] text-[#191b1a]'
                        : 'text-[#525450] hover:bg-[#efece5]/70 hover:text-[#191b1a]'
                    }`}
                  >
                    {item.label}
                  </Link>
                )
              })}
              <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#e4e0d8] pt-3">
                <Link
                  to="/profile"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-[#191b1a] hover:bg-[#efece5]/70"
                >
                  <UserIcon className="h-4 w-4 text-[#6e706a]" strokeWidth={1.5} />
                  <span>{user.full_name}</span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Sign out"
                  title="Sign out"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#e4e0d8] bg-white text-[#525450] hover:border-[#d5d0c5] hover:text-[#191b1a]"
                >
                  <LogOut className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <Link
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg border border-[#e4e0d8] bg-white px-4 py-2.5 text-center text-sm font-medium text-[#191b1a]"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg bg-[#1d4ed8] px-4 py-2.5 text-center text-sm font-medium text-white"
              >
                Create account
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  )
}
