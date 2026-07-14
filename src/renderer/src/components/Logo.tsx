import { useId } from 'react'

interface LogoProps {
  size?: number
  variant?: 'full' | 'icon'
}

export default function Logo({ size = 32, variant = 'icon' }: LogoProps) {
  const gradId = useId()
  const shineId = useId()

  if (variant === 'full') {
    return (
      <svg width={size * 4} height={size} viewBox="0 0 128 32" fill="none">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="28" y2="28" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#00f076" />
            <stop offset="50%" stopColor="#00d4c8" />
            <stop offset="100%" stopColor="#4d9fff" />
          </linearGradient>
        </defs>
        <rect x="0" y="2" width="28" height="28" rx="7" fill={`url(#${gradId})`} />
        <rect x="0" y="2" width="28" height="14" rx="7" fill="rgba(255,255,255,0.08)" />
        <text x="14" y="22" textAnchor="middle" fill="white" fontSize="16" fontFamily="Space Grotesk, Inter, sans-serif" fontWeight="700">α</text>
        <text x="38" y="22" fill="white" fontSize="15" fontFamily="Space Grotesk, Inter, sans-serif" fontWeight="600" letterSpacing="-0.3">Alpha</text>
        <text x="84" y="22" fill="#5a6478" fontSize="13" fontFamily="Space Grotesk, Inter, sans-serif" fontWeight="400">Workspace</text>
      </svg>
    )
  }

  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#00f076" />
          <stop offset="50%" stopColor="#00d4c8" />
          <stop offset="100%" stopColor="#4d9fff" />
        </linearGradient>
        <linearGradient id={shineId} x1="0" y1="0" x2="0" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="rgba(255,255,255,0.22)" />
          <stop offset="60%" stopColor="rgba(255,255,255,0)" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="8" fill={`url(#${gradId})`} />
      <rect width="32" height="16" rx="8" fill={`url(#${shineId})`} />
      <text x="16" y="23" textAnchor="middle" fill="white" fontSize="18" fontFamily="Space Grotesk, Inter, sans-serif" fontWeight="700">α</text>
    </svg>
  )
}
