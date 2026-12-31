import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { LogOut, Menu, User as UserIcon, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { AsclepiusIcon } from './MedicalIcons'

const ROLE_LINKS = {
  patient: [
    { to: '/patient/appointments', label: 'Appointments' },
    { to: '/patient/triage', label: 'Symptom triage' },
    { to: '/patient/book', label: 'Book appointment' }
  ],
  doctor: [
    { to: '/doctor/appointments', label: 'Appointments' }
  ],
  admin: [
    { to: '/admin/analytics', label: 'Analytics' },
    { to: '/admin/doctors', label: 'Doctors' },
    { to: '/admin/patients', label: 'Patients' },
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
    <header className="sticky top-0 z-40 border-b border-line bg-page/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <Link
            to={user ? '/dashboard' : '/'}
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center gap-2 rounded-md text-[17px] font-semibold tracking-[-0.015em] text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
          >
            <AsclepiusIcon className="h-5 w-5 text-primary" />
            <span>VitalisMed</span>
          </Link>

          {navLinks.length > 0 && (
            <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
              {navLinks.map((item) => {
                const isActive = location.pathname === item.to
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 ${
                      isActive
                        ? 'bg-subtle text-ink'
                        : 'text-ink-secondary hover:bg-subtle/70 hover:text-ink'
                    }`}
                  >
                    {item.label}
                  </Link>
                )
              })}
            </nav>
          )}
        </div>

        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <>
              <Link
                to="/profile"
                className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 ${
                  location.pathname === '/profile'
                    ? 'bg-subtle text-ink'
                    : 'text-ink-secondary hover:bg-subtle/70 hover:text-ink'
                }`}
              >
                <UserIcon className="h-4 w-4 text-ink-muted" strokeWidth={1.5} />
                <span className="font-medium text-ink">{user.full_name}</span>
              </Link>

              <button
                type="button"
                onClick={handleLogout}
                aria-label="Sign out"
                title="Sign out"
                className="btn-secondary h-9 w-9 p-0 text-ink-secondary hover:border-line-strong hover:text-ink"
              >
                <LogOut className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-lg px-3 py-2 text-sm font-medium text-ink-secondary transition-colors duration-150 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
              >
                Login
              </Link>
              <Link
                to="/register"
                className="btn-primary h-9 focus-visible:ring-offset-page"
              >
                Register
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
          className="btn-secondary h-9 w-9 p-0 text-ink-secondary hover:text-ink md:hidden"
        >
          {mobileMenuOpen ? (
            <X className="h-4 w-4" strokeWidth={1.5} />
          ) : (
            <Menu className="h-4 w-4" strokeWidth={1.5} />
          )}
        </button>
      </div>

      {mobileMenuOpen && (
        <div className="border-t border-line bg-page px-4 py-4 md:hidden">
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
                        ? 'bg-subtle text-ink'
                        : 'text-ink-secondary hover:bg-subtle/70 hover:text-ink'
                    }`}
                  >
                    {item.label}
                  </Link>
                )
              })}
              <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3">
                <Link
                  to="/profile"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-ink hover:bg-subtle/70"
                >
                  <UserIcon className="h-4 w-4 text-ink-muted" strokeWidth={1.5} />
                  <span>{user.full_name}</span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Sign out"
                  title="Sign out"
                  className="btn-secondary h-9 w-9 shrink-0 p-0 text-ink-secondary hover:border-line-strong hover:text-ink"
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
                className="btn-secondary py-2.5"
              >
                Login
              </Link>
              <Link
                to="/register"
                onClick={() => setMobileMenuOpen(false)}
                className="btn-primary py-2.5"
              >
                Register
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  )
}
