const tones = {
  primary: 'bg-primary text-on-primary hover:bg-primary-hover',
  secondary: 'border border-border bg-surface-elevated text-text',
  danger: 'border border-danger text-danger',
}

export default function Button({ type = 'button', tone = 'primary', className = '', ...props }) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 rounded-control px-4 py-2 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50 ${tones[tone]} ${className}`}
      {...props}
    />
  )
}
