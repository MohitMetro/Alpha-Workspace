import React from 'react'

interface AnimatedButtonProps {
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void
  type?: 'button' | 'submit'
  /** HTML `form` attribute — lets a submit button live outside its <form>. */
  form?: string
  disabled?: boolean
  title?: string
  compact?: boolean
  /** Slightly smaller than the default pill (empty-state buttons). */
  small?: boolean
  className?: string
  children: React.ReactNode
}

// Animated pill button adapted from Uiverse.io (by ryota1231). Two arrows cross
// the button and a disc expands behind the label on hover. Colors follow the
// active theme through --accent / --accent-rgb instead of hardcoded values.
export default function AnimatedButton({
  onClick,
  type = 'button',
  form,
  disabled,
  title,
  compact,
  small,
  className,
  children
}: AnimatedButtonProps) {
  return (
    <button
      type={type}
      form={form}
      disabled={disabled}
      title={title}
      onClick={onClick}
      className={`animated-button${compact ? ' compact' : ''}${small ? ' small' : ''}${className ? ` ${className}` : ''}`}
    >
      <span className="circle" />
      <svg className="arr-1" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M16.1716 10.9999L10.8076 5.63589L12.2218 4.22168L20 11.9999L12.2218 19.778L10.8076 18.3638L16.1716 12.9999H4V10.9999H16.1716Z" />
      </svg>
      <svg className="arr-2" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M16.1716 10.9999L10.8076 5.63589L12.2218 4.22168L20 11.9999L12.2218 19.778L10.8076 18.3638L16.1716 12.9999H4V10.9999H16.1716Z" />
      </svg>
      <span className="text">{children}</span>
    </button>
  )
}
