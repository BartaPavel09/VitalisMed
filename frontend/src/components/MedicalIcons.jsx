/**
 * Rod of Asclepius medical emblem representing VitalisMed.
 *
 * @param {object} props SVG element properties including className.
 * @return {JSX.Element} Rendered SVG icon.
 */
export function AsclepiusIcon({ className = 'h-5 w-5', ...props }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <path d="M12 2.5v19" />
      <circle cx="12" cy="3" r="1.1" fill="currentColor" stroke="none" />
      <path d="M8.5 7.4C7.7 6.8 8 5.3 9.9 5.1c1.3-.1 2.7.2 4 .7 1.6.6 2.3 1.5 2.3 2.7 0 1.8-8.2 2.3-8.2 4.3 0 2 7.4 2.4 7.4 4.2 0 1.4-1.6 2.2-3.6 2.6" />
      <circle cx="9.6" cy="6.2" r="0.65" fill="currentColor" stroke="none" />
    </svg>
  )
}
