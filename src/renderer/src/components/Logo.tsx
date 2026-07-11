interface LogoProps {
  size?: number
  variant?: 'full' | 'icon'
}

export default function Logo({ size = 32, variant = 'icon' }: LogoProps) {
  if (variant === 'full') {
    return (
      <svg width={size * 4} height={size} viewBox="0 0 128 32" fill="none">
        <rect x="0" y="2" width="28" height="28" rx="7" fill="#007aff" />
        <text x="14" y="22" textAnchor="middle" fill="white" fontSize="16" fontFamily="Inter, sans-serif" fontWeight="700">α</text>
        <text x="38" y="22" fill="white" fontSize="15" fontFamily="Inter, sans-serif" fontWeight="600" letterSpacing="0.5">Alpha</text>
        <text x="82" y="22" fill="#8e8e93" fontSize="13" fontFamily="Inter, sans-serif" fontWeight="400">Workspace</text>
      </svg>
    )
  }

  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
      <rect width="32" height="32" rx="8" fill="#007aff" />
      <text x="16" y="23" textAnchor="middle" fill="white" fontSize="18" fontFamily="Inter, sans-serif" fontWeight="700">α</text>
    </svg>
  )
}
