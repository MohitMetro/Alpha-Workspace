interface LogoProps {
  size?: number
  variant?: 'full' | 'icon'
}

// Matches the app icon (resources/icon.svg): solid brand-blue rounded square + white alpha glyph.
export default function Logo({ size = 32, variant = 'icon' }: LogoProps) {
  if (variant === 'full') {
    return (
      <svg role="img" aria-label="Alpha Workspace" width={size * 4} height={size} viewBox="0 0 128 32" fill="none">
        <rect x="0" y="2" width="28" height="28" rx="7" fill="var(--brand, #007aff)" />
        <text x="14" y="23" textAnchor="middle" fill="var(--label, #fff)" fontSize="17" fontFamily="Inter, -apple-system, sans-serif" fontWeight="700">α</text>
        <text x="38" y="22" fill="var(--brand, #007aff)" fontSize="15" fontFamily="Inter, -apple-system, sans-serif" fontWeight="700" letterSpacing="-0.3">Alpha</text>
        <text x="82" y="22" fill="currentColor" fontSize="15" fontFamily="Inter, -apple-system, sans-serif" fontWeight="500" letterSpacing="-0.3">Workspace</text>
      </svg>
    )
  }

  return (
    <svg role="img" aria-label="Alpha Workspace" width={size} height={size} viewBox="0 0 32 32" fill="none">
      <rect width="32" height="32" rx="8" fill="var(--brand, #007aff)" />
      <text x="16" y="22.5" textAnchor="middle" fill="var(--label, #fff)" fontSize="18" fontFamily="Inter, -apple-system, sans-serif" fontWeight="700">α</text>
    </svg>
  )
}
