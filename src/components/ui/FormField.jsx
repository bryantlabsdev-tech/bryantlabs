import { useEffect, useId, useRef, useState } from "react"
import { ChevronDown } from "lucide-react"

const controlClassName =
  "mt-1.5 min-h-10 w-full rounded-xl border border-white/10 bg-black/20 px-3.5 py-2.5 text-base text-white outline-none transition placeholder:text-white/30 focus:border-indigo-400/50 sm:text-sm"

export function FormField({
  label,
  name,
  type = "text",
  placeholder,
  optional = false,
  className = "",
  ...props
}) {
  return (
    <label className={`block text-sm text-white/80 ${className}`}>
      <span className="flex items-baseline gap-2">
        <span>{label}</span>
        {optional ? (
          <span className="text-xs text-white/35">Optional</span>
        ) : null}
      </span>
      <input
        type={type}
        name={name}
        placeholder={placeholder}
        className={controlClassName}
        {...props}
      />
    </label>
  )
}

export function FormTextarea({
  label,
  name,
  placeholder,
  rows = 4,
  optional = false,
  className = "",
  ...props
}) {
  return (
    <label className={`block text-sm text-white/80 ${className}`}>
      <span className="flex items-baseline gap-2">
        <span>{label}</span>
        {optional ? (
          <span className="text-xs text-white/35">Optional</span>
        ) : null}
      </span>
      <textarea
        name={name}
        rows={rows}
        placeholder={placeholder}
        className={`${controlClassName} resize-none`}
        {...props}
      />
    </label>
  )
}

export function FormSection({ title, description, children, className = "" }) {
  return (
    <fieldset className={`space-y-3 ${className}`}>
      <legend className="mb-0.5 block w-full">
        <span className="text-sm font-medium text-white">{title}</span>
        {description ? (
          <span className="mt-0.5 block text-xs leading-snug text-muted">
            {description}
          </span>
        ) : null}
      </legend>
      {children}
    </fieldset>
  )
}

export function FormCollapsibleSelect({
  label,
  name,
  options,
  value,
  onChange,
  placeholder = "Select…",
  optional = false,
  description,
  compact = false,
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef(null)
  const listId = useId()

  const normalizedOptions = options.map((option) =>
    typeof option === "string" ? { value: option, label: option } : option,
  )

  const selected = normalizedOptions.find((option) => option.value === value)
  const display = selected?.label ?? placeholder

  useEffect(() => {
    if (!open) {
      return
    }

    const handlePointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) {
        setOpen(false)
      }
    }

    document.addEventListener("mousedown", handlePointerDown)
    return () => document.removeEventListener("mousedown", handlePointerDown)
  }, [open])

  const pick = (nextValue) => {
    onChange(nextValue)
    setOpen(false)
  }

  const triggerClass = compact
    ? "mt-1.5 flex min-h-10 w-full items-center justify-between gap-2 rounded-xl border bg-[#0a0812]/90 px-3.5 py-2.5 text-left text-[0.8125rem] font-medium tracking-tight transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/30 sm:min-h-10 sm:px-4 sm:text-sm"
    : "mt-1.5 flex min-h-10 w-full items-center justify-between gap-3 rounded-xl border bg-black/20 px-3.5 py-2.5 text-left text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/40"

  const panelClass = compact
    ? "absolute z-20 mt-1.5 w-full overflow-hidden rounded-xl border border-white/[0.12] bg-[#0c0a14]/98 shadow-[0_16px_40px_-12px_rgba(0,0,0,0.75)] backdrop-blur-md"
    : "absolute z-20 mt-2 w-full overflow-hidden rounded-2xl border border-white/10 bg-[#12101f] shadow-xl shadow-black/40"

  const optionClass = compact
    ? "flex w-full px-3.5 py-2 text-left text-[0.8125rem] font-medium tabular-nums tracking-tight transition sm:px-4 sm:py-2 sm:text-sm"
    : "flex w-full px-4 py-2.5 text-left text-sm transition"

  return (
    <div ref={rootRef} className="relative">
      {name ? <input type="hidden" name={name} value={value} /> : null}
      <span className="flex items-baseline gap-2 text-sm text-white/80">
        <span>{label}</span>
        {optional ? <span className="text-xs text-white/35">Optional</span> : null}
      </span>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((current) => !current)}
        className={`${triggerClass} ${
          open ? "border-cyan-400/40" : "border-white/10"
        } ${selected ? "text-white" : "text-white/45"}`}
      >
        <span className="truncate tabular-nums">{display}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-white/40 transition-transform sm:h-4 sm:w-4 ${open ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>
      {open ? (
        <div id={listId} className={panelClass}>
          {description ? (
            <p className="border-b border-white/[0.06] px-4 py-2.5 text-xs leading-relaxed text-muted">
              {description}
            </p>
          ) : null}
          <ul
            role="listbox"
            className={
              compact
                ? "max-h-[min(15.5rem,50vh)] overflow-y-auto py-1"
                : "max-h-56 overflow-y-auto py-1.5"
            }
          >
          {normalizedOptions.map((option) => (
            <li key={option.label} role="option" aria-selected={value === option.value}>
              <button
                type="button"
                onClick={() => pick(option.value)}
                className={`${optionClass} hover:bg-white/[0.05] ${
                  value === option.value
                    ? "bg-cyan-500/[0.08] text-cyan-50"
                    : "text-white/80"
                }`}
              >
                {option.label}
              </button>
            </li>
          ))}
          </ul>
        </div>
      ) : null}
    </div>
  )
}

export function FormOptionGroup({
  label,
  name,
  options,
  columns = 2,
  value,
  onChange,
  required = false,
  error,
}) {
  const gridClass =
    columns === 4
      ? "grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4"
      : columns === 1
        ? "grid grid-cols-1 gap-2"
        : "grid grid-cols-1 gap-2 sm:grid-cols-2"

  const normalizedOptions = options.map((option) =>
    typeof option === "string" ? { value: option, label: option } : option,
  )
  const isControlled = value !== undefined

  return (
    <fieldset>
      <legend className="mb-3 block text-sm text-white/80">{label}</legend>
      <div className={gridClass}>
        {normalizedOptions.map((option, index) => (
          <label
            key={option.value}
            className={`group flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl border bg-white/[0.03] px-4 py-3 text-sm text-white/80 transition hover:border-white/15 has-[:checked]:border-indigo-400/40 has-[:checked]:bg-indigo-500/10 has-[:checked]:text-white ${
              error ? "border-rose-400/40" : "border-white/10"
            }`}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={isControlled ? value === option.value : undefined}
              onChange={
                isControlled ? () => onChange(option.value) : undefined
              }
              required={required && index === 0}
              className="h-4 w-4 border-white/20 bg-black/30 text-indigo-400 focus:ring-indigo-400/40"
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
      {error ? (
        <p className="mt-2 text-sm text-rose-300/90" role="alert">
          {error}
        </p>
      ) : null}
    </fieldset>
  )
}
