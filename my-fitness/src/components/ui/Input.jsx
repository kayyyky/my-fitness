import { useId } from 'react'

export default function Input({ label, id, className = '', ...props }) {
  const generatedId = useId()
  const inputId = id ?? generatedId

  return (
    <label className="grid gap-1 text-sm font-medium" htmlFor={inputId}>
      {label}
      <input
        id={inputId}
        className={`min-w-0 w-full rounded-control border border-border bg-surface-elevated px-3 text-base font-normal focus-visible:outline-2 focus-visible:outline-primary ${className}`}
        {...props}
      />
    </label>
  )
}
