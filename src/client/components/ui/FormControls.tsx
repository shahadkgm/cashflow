import { Eye, EyeOff } from 'lucide-react'
import {
  useState,
  type InputHTMLAttributes,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react'

const BASE_INPUT_CLASSES =
  'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-[#5537EE] focus:outline-none focus:ring-2 focus:ring-[#5537EE]/15 disabled:bg-slate-50 disabled:text-slate-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-[#5537EE]'

export function FieldLabel({
  label,
  required,
  htmlFor,
}: {
  label: string
  required?: boolean
  htmlFor?: string
}) {
  return (
    <label
      htmlFor={htmlFor}
      className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
    >
      {label}
      {required && <span className="ml-0.5 text-rose-500">*</span>}
    </label>
  )
}

export function InputField({
  label,
  error,
  required,
  id,
  type,
  className = '',
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & {
  label?: string
  error?: string
}) {
  const [showPassword, setShowPassword] = useState(false)
  const isPasswordField = type === 'password'
  const effectiveType = isPasswordField && showPassword ? 'text' : type

  return (
    <div className={className}>
      {label && <FieldLabel label={label} required={required} htmlFor={id} />}
      <div className="relative">
        <input
          id={id}
          type={effectiveType}
          className={`${BASE_INPUT_CLASSES} ${isPasswordField ? 'pr-10' : ''} ${error ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15' : ''}`}
          {...rest}
        />
        {isPasswordField && (
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
          </button>
        )}
      </div>
      {error && <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{error}</p>}
    </div>
  )
}

export function AmountInputField({
  label,
  error,
  required,
  id,
  className = '',
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & {
  label?: string
  error?: string
}) {
  return (
    <div className={className}>
      {label && <FieldLabel label={label} required={required} htmlFor={id} />}
      <div className="relative">
        <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm font-semibold text-slate-500 dark:text-slate-400">
          ₹
        </span>
        <input
          id={id}
          type="text"
          inputMode="decimal"
          placeholder="0.0000"
          className={`${BASE_INPUT_CLASSES} pl-7 tabular-nums font-medium ${error ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15' : ''}`}
          {...rest}
        />
      </div>
      {error && <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{error}</p>}
    </div>
  )
}

export function SelectField({
  label,
  error,
  required,
  id,
  className = '',
  children,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement> & {
  label?: string
  error?: string
}) {
  return (
    <div className={className}>
      {label && <FieldLabel label={label} required={required} htmlFor={id} />}
      <select
        id={id}
        className={`${BASE_INPUT_CLASSES} ${error ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15' : ''}`}
        {...rest}
      >
        {children}
      </select>
      {error && <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{error}</p>}
    </div>
  )
}

export function TextareaField({
  label,
  error,
  required,
  id,
  className = '',
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label?: string
  error?: string
}) {
  return (
    <div className={className}>
      {label && <FieldLabel label={label} required={required} htmlFor={id} />}
      <textarea
        id={id}
        rows={2}
        className={`${BASE_INPUT_CLASSES} ${error ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15' : ''}`}
        {...rest}
      />
      {error && <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{error}</p>}
    </div>
  )
}
