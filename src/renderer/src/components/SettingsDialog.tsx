import { useState, useEffect, useRef } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useWorkspaceStore } from '../store/workspaceStore'
import { ThemeType, TerminalProfile } from '../types'

interface SettingsDialogProps {
  open: boolean
  onClose: () => void
}

type TabType = 'appearance' | 'terminal'

export default function SettingsDialog({ open, onClose }: SettingsDialogProps) {
  const { settings, updateSettings } = useWorkspaceStore(useShallow((s) => ({
    settings: s.settings,
    updateSettings: s.updateSettings
  })))
  const [activeTab, setActiveTab] = useState<TabType>('appearance')
  const fontTimerRef = useRef<ReturnType<typeof setTimeout>>()
  const profileTimerRef = useRef<ReturnType<typeof setTimeout>>()
  // Local mirror of opacity so dragging the slider does not push a store
  // update (and full re-render) on every input frame — only on commit.
  const [opacityDraft, setOpacityDraft] = useState<number>(settings.opacity ?? 100)

  useEffect(() => {
    if (!open) return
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
    }
  }, [])

  if (!open) return null

  const handleFontSizeChange = (value: number) => {
    const size = parseInt(String(value), 10)
    if (fontTimerRef.current) clearTimeout(fontTimerRef.current)
    fontTimerRef.current = setTimeout(() => {
      updateSettings({ fontSize: size })
    }, 150)
  }

  const scheduleProfilesUpdate = (profiles: TerminalProfile[]) => {
    if (profileTimerRef.current) clearTimeout(profileTimerRef.current)
    profileTimerRef.current = setTimeout(() => {
      updateSettings({ profiles })
    }, 200)
  }

  const themes: { value: ThemeType; label: string; bg: string; accent: string }[] = [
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
    { value: 'synthwave84', label: 'SynthWave \'84', bg: '#2b213a', accent: '#f92b83' },
    { value: 'light', label: 'Light', bg: '#f3f4f6', accent: '#6d28d9' }
  ]

  return (
    <div className="preferences-overlay" onClick={onClose}>
      <div className="preferences-dialog" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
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
                <div className="theme-cards-container" role="radiogroup" aria-label="Application theme">
                  {themes.map((t) => {
                    const isActive = settings.theme === t.value;
                    return (
                      <div
                        key={t.value}
                        role="radio"
                        aria-checked={isActive}
                        tabIndex={0}
                        onClick={() => updateSettings({ theme: t.value })}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            updateSettings({ theme: t.value })
                          }
                        }}
                        className={`theme-option-card${isActive ? ' active' : ''}`}
                      >
                        <span className="theme-swatch" style={{ background: t.bg }}>
                          <span
                            className="theme-swatch-accent"
                            style={{
                              background: t.accent,
                              boxShadow: `0 0 ${isActive ? 7 : 4}px ${t.accent}`
                            }}
                          />
                        </span>
                        {t.label}
                      </div>
                    )
                  })}
                </div>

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
                    min={10} 
                    max={24} 
                    value={settings.fontSize} 
                    onChange={(e) => handleFontSizeChange(parseInt(e.target.value, 10))}
                  />
                  <span style={{ fontSize: 18 }}>A</span>
                </div>

                <label className="preferences-label" style={{ marginTop: 16 }}>Cursor Style</label>
                <div style={{ display: 'flex', gap: 6 }}>
                  {(['block', 'underline', 'bar'] as const).map((style) => (
                    <button
                      key={style}
                      className={`cyber-btn${settings.cursorStyle === style ? ' active' : ''}`}
                      style={{ flex: 1, textTransform: 'capitalize' }}
                      onClick={() => updateSettings({ cursorStyle: style })}
                    >
                      {style}
                    </button>
                  ))}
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
                  className="cyber-btn profile-add-btn"
                  onClick={() => {
                    const isWindows = typeof navigator !== 'undefined' && /win/i.test(navigator.platform || navigator.userAgent)
                    const defaultCommand = isWindows ? 'powershell.exe' : '/bin/bash'
                    const profiles = [...(settings.profiles || []), { name: '', command: defaultCommand, args: [] }]
                    updateSettings({ profiles })
                  }}
                >
                  + Add Profile
                </button>
                <span className="profile-field-hint">
                  The first profile is used by default for new terminals. The command should be an absolute path to a shell executable.
                </span>
              </div>
            )}
          </div>

          <div className="preferences-dialog-footer">
            <button className="cyber-btn" onClick={onClose}>
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
