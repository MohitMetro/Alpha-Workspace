import { useState, useEffect, useRef, useCallback } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useWorkspaceStore } from '../store/workspaceStore'
import { ThemeType, TerminalProfile } from '../types'
import { MIN_FONT_SIZE, MAX_FONT_SIZE } from '../constants'

interface SettingsDialogProps {
  open: boolean
  onClose: () => void
}

type TabType = 'appearance' | 'terminal'

const THEMES: { value: ThemeType; label: string; bg: string; accent: string }[] = [
  { value: 'chrono-obsidian', label: 'Chrono Obsidian', bg: '#090a0f', accent: '#00f076' },
  { value: 'neon-noir', label: 'Neon Noir', bg: '#0e0e14', accent: '#7c3aed' },
  { value: 'one-dark', label: 'One Dark Pro', bg: '#282c34', accent: '#61afef' },
  { value: 'github-dark', label: 'GitHub Dark', bg: '#0d1117', accent: '#58a6ff' },
  { value: 'github-light', label: 'GitHub Light', bg: '#f6f8fa', accent: '#0969da' },
  { value: 'dracula', label: 'Dracula', bg: '#282a36', accent: '#bd93f9' },
  { value: 'oceanic', label: 'Oceanic', bg: '#1b2b34', accent: '#5fb3b3' },
  { value: 'monokai', label: 'Monokai', bg: '#272822', accent: '#a6e22e' },
  { value: 'cyberpunk', label: 'Cyberpunk', bg: '#0d0415', accent: '#ff0055' },
  { value: 'nord', label: 'Nord', bg: '#2e3440', accent: '#88c0d0' },
  { value: 'synthwave84', label: "SynthWave '84", bg: '#2b213a', accent: '#f92b83' },
  { value: 'light', label: 'Light', bg: '#f3f4f6', accent: '#6d28d9' },
  { value: 'catppuccin', label: 'Catppuccin', bg: '#1e1e2e', accent: '#cba6f7' },
  { value: 'tokyo-night', label: 'Tokyo Night', bg: '#1a1b26', accent: '#7aa2f7' },
  { value: 'ayu-mirage', label: 'Ayu Mirage', bg: '#1f2430', accent: '#ffcc66' },
  { value: 'everforest', label: 'Everforest', bg: '#2d353b', accent: '#a7c080' },
  { value: 'rose-pine', label: 'Rosé Pine', bg: '#191724', accent: '#eb6f92' }
]

function ThemeDropdown({ value, onChange }: { value: ThemeType; onChange: (v: ThemeType) => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const current = THEMES.find((t) => t.value === value)

  const handleClickOutside = useCallback((e: MouseEvent) => {
    if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
  }, [])

  useEffect(() => {
    if (open) document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [open, handleClickOutside])

  return (
    <div ref={ref} className="theme-dropdown">
      <button className="theme-dropdown-trigger" onClick={() => setOpen((v) => !v)} data-open={open || undefined}>
        <span className="theme-dropdown-swatch" style={{ background: current?.bg }}>
          <span className="theme-dropdown-swatch-dot" style={{ background: current?.accent, boxShadow: `0 0 6px ${current?.accent}` }} />
        </span>
        <span className="theme-dropdown-label">{current?.label ?? 'Select theme'}</span>
        <svg className="theme-dropdown-chevron" width="10" height="10" viewBox="0 0 10 10" fill="none">
          <path d="M2.5 3.75L5 6.25L7.5 3.75" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <div className="theme-dropdown-panel">
          {THEMES.map((t) => {
            const isActive = t.value === value
            return (
              <button
                key={t.value}
                className={`theme-dropdown-item${isActive ? ' active' : ''}`}
                onClick={() => { onChange(t.value); setOpen(false) }}
              >
                <span className="theme-dropdown-item-swatch" style={{ background: t.bg }}>
                  <span className="theme-dropdown-item-dot" style={{ background: t.accent, boxShadow: `0 0 5px ${t.accent}` }} />
                </span>
                <span className="theme-dropdown-item-label">{t.label}</span>
                {isActive && (
                  <svg className="theme-dropdown-check" width="12" height="12" viewBox="0 0 12 12" fill="none">
                    <path d="M2.5 6L5 8.5L9.5 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default function SettingsDialog({ open, onClose }: SettingsDialogProps) {
  const { settings, updateSettings } = useWorkspaceStore(useShallow((s) => ({
    settings: s.settings,
    updateSettings: s.updateSettings
  })))
  const [activeTab, setActiveTab] = useState<TabType>('appearance')
  const fontTimerRef = useRef<ReturnType<typeof setTimeout>>()
  const profileTimerRef = useRef<ReturnType<typeof setTimeout>>()
  const [opacityDraft, setOpacityDraft] = useState<number>(settings.opacity ?? 100)
  const dialogRef = useRef<HTMLDivElement>(null)
  const cleanupRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    if (!open) return
    if (dialogRef.current) {
      dialogRef.current.style.left = ''
      dialogRef.current.style.top = ''
      dialogRef.current.style.transform = ''
    }
    setOpacityDraft(settings.opacity ?? 100)
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [open, onClose, settings.opacity])

  useEffect(() => {
    return () => {
      if (fontTimerRef.current) clearTimeout(fontTimerRef.current)
      if (profileTimerRef.current) clearTimeout(profileTimerRef.current)
      if (cleanupRef.current) cleanupRef.current()
    }
  }, [])

  const handleDragMouseDown = useCallback((e: React.MouseEvent) => {
    const target = e.target as HTMLElement
    if (target.closest('input, select, textarea, button, a, .theme-dropdown')) return
    const dialog = dialogRef.current
    if (!dialog) return

    const startX = e.clientX
    const startY = e.clientY
    let rafId = 0
    let committed = false

    document.body.style.cursor = 'grabbing'
    document.body.style.userSelect = 'none'

    const onMouseMove = (e: MouseEvent) => {
      const dx = e.clientX - startX
      const dy = e.clientY - startY
      if (!committed && Math.abs(dx) < 4 && Math.abs(dy) < 4) return
      if (!committed) {
        committed = true
        const rect = dialog.getBoundingClientRect()
        const parentRect = (dialog.parentElement as HTMLElement).getBoundingClientRect()
        dialog.style.left = `${rect.left - parentRect.left}px`
        dialog.style.top = `${rect.top - parentRect.top}px`
        dialog.style.transform = 'none'
        e.preventDefault()
      }
      if (rafId) return
      rafId = requestAnimationFrame(() => {
        rafId = 0
        dialog.style.translate = `${e.clientX - startX}px ${e.clientY - startY}px`
      })
    }

    const onMouseUp = () => {
      if (rafId) cancelAnimationFrame(rafId)
      if (committed) {
        const rect = dialog.getBoundingClientRect()
        const parentRect = (dialog.parentElement as HTMLElement).getBoundingClientRect()
        dialog.style.left = `${rect.left - parentRect.left}px`
        dialog.style.top = `${rect.top - parentRect.top}px`
        dialog.style.translate = ''
      }
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      document.removeEventListener('mousemove', onMouseMove)
      document.removeEventListener('mouseup', onMouseUp)
      cleanupRef.current = null
    }

    document.addEventListener('mousemove', onMouseMove)
    document.addEventListener('mouseup', onMouseUp)
    cleanupRef.current = onMouseUp
  }, [])

  if (!open) return null

  const handleFontSizeChange = (value: number) => {
    if (fontTimerRef.current) clearTimeout(fontTimerRef.current)
    fontTimerRef.current = setTimeout(() => {
      updateSettings({ fontSize: value })
    }, 150)
  }

  const scheduleProfilesUpdate = (profiles: TerminalProfile[]) => {
    if (profileTimerRef.current) clearTimeout(profileTimerRef.current)
    profileTimerRef.current = setTimeout(() => {
      updateSettings({ profiles })
    }, 200)
  }

  return (
    <div className="preferences-overlay" onClick={onClose}>
      <div
        ref={dialogRef}
        className="preferences-dialog"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        onMouseDown={handleDragMouseDown}
      >
        {/* Left Sidebar */}
        <div className="preferences-sidebar">
          <div className="preferences-sidebar-header">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--accent)' }}>
              <circle cx="12" cy="12" r="3"></circle>
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
            </svg>
            <span className="preferences-sidebar-title">Settings</span>
          </div>

          <button 
            className={`preferences-tab-button${activeTab === 'appearance' ? ' active' : ''}`}
            onClick={() => setActiveTab('appearance')}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"></path>
            </svg>
            Appearance
          </button>

          <button 
            className={`preferences-tab-button${activeTab === 'terminal' ? ' active' : ''}`}
            onClick={() => setActiveTab('terminal')}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="4 17 10 11 4 5"></polyline>
              <line x1="12" y1="19" x2="20" y2="19"></line>
            </svg>
            Terminal
          </button>
        </div>

        {/* Right Content Area */}
        <div className="preferences-content-area">
          <div className="preferences-content-body">
            {activeTab === 'appearance' && (
              <div className="preferences-section">
                <label className="preferences-label" style={{ marginBottom: 8 }}>Application Theme</label>
                <ThemeDropdown value={settings.theme} onChange={(v) => updateSettings({ theme: v })} />

                <div className="fontSize-header-row" style={{ marginTop: 24 }}>
                  <label className="preferences-label">Window Opacity</label>
                  <div className="fontSize-badge">{opacityDraft}%</div>
                </div>
                
                <div className="fontSize-slider-container">
                  <span style={{ fontSize: 11, opacity: 0.6 }}>Translucent</span>
                  <input 
                    type="range" 
                    min={50} 
                    max={100} 
                    value={opacityDraft} 
                    onChange={(e) => setOpacityDraft(parseInt(e.target.value, 10))}
                    onPointerUp={(e) => updateSettings({ opacity: parseInt((e.target as HTMLInputElement).value, 10) })}
                    onKeyUp={(e) => updateSettings({ opacity: parseInt((e.target as HTMLInputElement).value, 10) })}
                  />
                  <span style={{ fontSize: 11, opacity: 0.6 }}>Opaque</span>
                </div>
              </div>
            )}

            {activeTab === 'terminal' && (
              <div className="preferences-section">
                <div className="fontSize-header-row">
                  <label className="preferences-label">Terminal Font Size</label>
                  <div className="fontSize-badge">{settings.fontSize}px</div>
                </div>
                
                <div className="fontSize-slider-container">
                  <span>A</span>
                  <input 
                    type="range" 
                    min={MIN_FONT_SIZE} 
                    max={MAX_FONT_SIZE} 
                    value={settings.fontSize} 
                    onChange={(e) => handleFontSizeChange(parseInt(e.target.value, 10))}
                  />
                  <span style={{ fontSize: 18 }}>A</span>
                </div>

                <label className="preferences-label" style={{ marginTop: 16 }}>Cursor Style</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  {(['block', 'underline', 'bar'] as const).map((style) => (
                    <button
                      key={style}
                      className={`aw-ghost-btn${settings.cursorStyle === style ? ' active' : ''}`}
                      style={{ flex: 1, textTransform: 'capitalize', padding: '8px 16px', fontSize: 13, justifyContent: 'center', marginTop: 0 }}
                      onClick={() => updateSettings({ cursorStyle: style })}
                    >
                      {style}
                    </button>
                  ))}
                </div>

                <div className="preferences-toggle-row">
                  <label className="preferences-label">Show Tab Bar</label>
                  <button
                    className={`preferences-toggle${settings.hideTabBar ? ' off' : ''}`}
                    onClick={() => updateSettings({ hideTabBar: !settings.hideTabBar })}
                    role="switch"
                    aria-checked={!settings.hideTabBar}
                  >
                    <span className="preferences-toggle-knob" />
                  </button>
                </div>

                <label className="preferences-label" style={{ marginTop: 16 }}>Shell Profiles</label>
                {(settings.profiles || []).map((profile, idx) => (
                  <div key={idx} className="profile-row">
                    <input
                      className="file-create-input"
                      value={profile.name}
                      placeholder="Profile name"
                      onChange={(e) => {
                        const profiles = [...(settings.profiles || [])]
                        profiles[idx] = { ...profile, name: e.target.value }
                        scheduleProfilesUpdate(profiles)
                      }}
                    />
                    <input
                      className="file-create-input command"
                      value={profile.command}
                      placeholder="Shell command (e.g. /bin/zsh)"
                      onChange={(e) => {
                        const profiles = [...(settings.profiles || [])]
                        profiles[idx] = { ...profile, command: e.target.value }
                        scheduleProfilesUpdate(profiles)
                      }}
                    />
                    <button
                      type="button"
                      className="profile-remove-btn"
                      title="Remove profile"
                      aria-label="Remove profile"
                      onClick={() => {
                        const profiles = (settings.profiles || []).filter((_, i) => i !== idx)
                        updateSettings({ profiles })
                      }}
                    >
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="18" y1="6" x2="6" y2="18"></line>
                        <line x1="6" y1="6" x2="18" y2="18"></line>
                      </svg>
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  className="profile-add-btn"
                  onClick={() => {
                    const isWindows = typeof navigator !== 'undefined' && /win/i.test(navigator.platform || navigator.userAgent)
                    const defaultCommand = isWindows ? 'powershell.exe' : '/bin/bash'
                    const profiles = [...(settings.profiles || []), { name: '', command: defaultCommand, args: [] }]
                    updateSettings({ profiles })
                  }}
                >
                  + Add Shell Profile
                </button>
                <span className="profile-field-hint">
                  The first profile is used by default for new terminals. Specify the path to a shell executable.
                </span>
              </div>
            )}
          </div>

          <div className="preferences-dialog-footer">
            <button className="preferences-done-btn" onClick={onClose}>
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
