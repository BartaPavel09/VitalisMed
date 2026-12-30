import { useMemo, useState } from 'react'
import { ChevronDown } from 'lucide-react'

const COUNTRIES = [
  { code: 'RO', name: 'Romania', dial: '+40', placeholder: '721 123 456', pattern: /^[237]\d{8}$/, example: '+40 721 123 456' },
  { code: 'MD', name: 'Moldova', dial: '+373', placeholder: '69 123 456', pattern: /^[2-7]\d{7}$/, example: '+373 69 123 456' },
  { code: 'BG', name: 'Bulgaria', dial: '+359', placeholder: '88 123 4567', pattern: /^[2-9]\d{7,8}$/, example: '+359 88 123 4567' },
  { code: 'HU', name: 'Hungary', dial: '+36', placeholder: '20 123 4567', pattern: /^[1-9]\d{7,8}$/, example: '+36 20 123 4567' },
  { code: 'DE', name: 'Germany', dial: '+49', placeholder: '151 12345678', pattern: /^[1-9]\d{6,11}$/, example: '+49 151 12345678' },
  { code: 'FR', name: 'France', dial: '+33', placeholder: '6 12 34 56 78', pattern: /^[1-9]\d{8}$/, example: '+33 6 12 34 56 78' },
  { code: 'IT', name: 'Italy', dial: '+39', placeholder: '347 123 4567', pattern: /^[0-9]\d{8,10}$/, example: '+39 347 123 4567' },
  { code: 'ES', name: 'Spain', dial: '+34', placeholder: '612 345 678', pattern: /^[6-9]\d{8}$/, example: '+34 612 345 678' },
  { code: 'AT', name: 'Austria', dial: '+43', placeholder: '664 1234567', pattern: /^[1-9]\d{6,12}$/, example: '+43 664 1234567' },
  { code: 'NL', name: 'Netherlands', dial: '+31', placeholder: '6 12345678', pattern: /^[1-9]\d{8}$/, example: '+31 6 12345678' },
  { code: 'PL', name: 'Poland', dial: '+48', placeholder: '512 345 678', pattern: /^[1-9]\d{8}$/, example: '+48 512 345 678' },
  { code: 'GB', name: 'United Kingdom', dial: '+44', placeholder: '7700 900123', pattern: /^[1-9]\d{9}$/, example: '+44 7700 900123' },
  { code: 'US', name: 'United States / Canada', dial: '+1', placeholder: '415 555 2671', pattern: /^[2-9]\d{2}[2-9]\d{6}$/, example: '+1 415 555 2671' }
]

const SORTED_BY_DIAL = [...COUNTRIES].sort((a, b) => b.dial.length - a.dial.length)

function splitPhoneValue(value) {
  const trimmed = (value || '').trim()
  if (!trimmed) {
    return { matchedCountry: null, national: '' }
  }
  const normalized = trimmed.replace(/[^\d+]/g, '')
  const matched = SORTED_BY_DIAL.find((c) => normalized.startsWith(c.dial))
  if (matched) {
    return {
      matchedCountry: matched,
      national: normalized.slice(matched.dial.length)
    }
  }
  if (/^0[237]\d{8}$/.test(normalized)) {
    return { matchedCountry: COUNTRIES[0], national: normalized.slice(1) }
  }
  return { matchedCountry: null, national: normalized.replace(/^\+/, '') }
}

/**
 * Shared phone number input with country dial code selector and country-specific format hint.
 *
 * @param {object} props Component props.
 * @param {string} [props.id] Optional HTML id for the number input.
 * @param {string} props.value Combined E.164 phone value (e.g. "+40721123456") or empty string.
 * @param {function} props.onChange Callback invoked with the combined E.164 string or empty string.
 * @param {boolean} [props.required] Whether a phone number is required.
 * @return {JSX.Element} Country selector paired with national phone number input.
 */
export default function PhoneInput({ id, value, onChange, required = false }) {
  const [selectedCode, setSelectedCode] = useState(COUNTRIES[0].code)
  const { matchedCountry, national } = useMemo(() => splitPhoneValue(value), [value])
  const country =
    matchedCountry || COUNTRIES.find((c) => c.code === selectedCode) || COUNTRIES[0]

  const digitsOnly = national.replace(/\D/g, '')
  const isInvalid = digitsOnly.length > 0 && !country.pattern.test(digitsOnly)

  const handleCountryChange = (e) => {
    const nextCountry = COUNTRIES.find((c) => c.code === e.target.value) || COUNTRIES[0]
    setSelectedCode(nextCountry.code)
    if (!digitsOnly) {
      onChange('')
      return
    }
    onChange(`${nextCountry.dial}${digitsOnly}`)
  }

  const handleNumberChange = (e) => {
    const cleaned = e.target.value.replace(/\D/g, '')
    setSelectedCode(country.code)
    if (!cleaned) {
      onChange('')
      return
    }
    onChange(`${country.dial}${cleaned}`)
  }

  return (
    <div>
      <div className="flex gap-2">
        <div className="relative w-32 shrink-0">
          <select
            aria-label="Country dial code"
            value={country.code}
            onChange={handleCountryChange}
            className="select-field pr-7 font-mono text-xs"
          >
            {COUNTRIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} ({c.dial})
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
            strokeWidth={1.5}
          />
        </div>
        <input
          id={id}
          type="tel"
          inputMode="numeric"
          required={required}
          value={digitsOnly}
          onChange={handleNumberChange}
          placeholder={country.placeholder}
          aria-invalid={isInvalid}
          className={`input-field font-mono placeholder:font-sans ${
            isInvalid ? 'border-danger focus:border-danger' : ''
          }`}
        />
      </div>
      {isInvalid && (
        <p className="mt-1 text-xs text-danger">
          Invalid {country.name} format (example: {country.example})
        </p>
      )}
    </div>
  )
}
