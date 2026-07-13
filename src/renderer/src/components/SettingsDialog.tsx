import { useWorkspaceStore } from '../store/workspaceStore'
import { ThemeType } from '../types'

interface SettingsDialogProps {
  open: boolean
  onClose: () => void
}

export default function SettingsDialog({ open, onClose }: SettingsDialogProps) {
  const { settings, updateSettings } = useWorkspaceStore()

  if (!open) return null

  const themes: { value: ThemeType; label: string }[] = [
    { value: 'neon-noir', label: 'Neon Noir' },
    { value: 'dracula', label: 'Dracula' },
    { value: 'oceanic', label: 'Oceanic' },
    { value: 'monokai', label: 'Monokai' },
    { value: 'cyberpunk', label: 'Cyberpunk' },
    { value: 'light', label: 'Light' }
  ]

  return (
    <div 
      className="confirm-overlay" 
      onClick={onClose}
      style={{ 
        backdropFilter: 'blur(8px)', 
        backgroundColor: 'rgba(0,0,0,0.4)',
        animation: 'fadeIn 0.2s ease-out'
      }}
    >
      <div 
        className="confirm-dialog" 
        style={{ 
          minWidth: 500, 
          padding: 32,
          borderRadius: 20,
          background: 'linear-gradient(to bottom, var(--bg-window), var(--bg-elevated))',
          boxShadow: 'var(--shadow-elevated), 0 0 0 1px var(--glass-border-strong)',
          transform: 'translateY(0)',
          animation: 'slideUp 0.3s var(--ease-spring)'
        }} 
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 32 }}>
          <div style={{ 
            width: 40, 
            height: 40, 
            borderRadius: 12, 
            background: 'var(--accent-gradient)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#fff',
            fontSize: 20,
            boxShadow: 'var(--shadow-glow)'
          }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="3"></circle>
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
            </svg>
          </div>
          <div>
            <h3 style={{ fontSize: 20, fontWeight: 700, margin: 0, color: 'var(--label)' }}>Preferences</h3>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--label-secondary)' }}>Customize your Antigravity IDE experience</p>
          </div>
        </div>
        
        <div style={{ display: 'flex', flexDirection: 'column', gap: 32 }}>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--label)' }}>
              Application Theme
            </label>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              {themes.map((t) => {
                const isActive = settings.theme === t.value;
                return (
                  <div 
                    key={t.value} 
                    onClick={() => updateSettings({ theme: t.value })}
                    style={{ 
                      flex: '1 1 calc(33.333% - 8px)',
                      padding: '12px',
                      borderRadius: 12,
                      border: `1px solid ${isActive ? 'var(--accent)' : 'var(--separator)'}`,
                      backgroundColor: isActive ? 'var(--accent-soft)' : 'var(--bg-inset)',
                      color: isActive ? 'var(--accent)' : 'var(--label-secondary)',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: isActive ? 600 : 500,
                      transition: 'all 0.2s var(--ease-out-soft)',
                      fontSize: 13,
                      boxShadow: isActive ? 'var(--shadow-glow)' : 'none',
                      transform: isActive ? 'scale(1.02)' : 'scale(1)',
                    }}
                    onMouseEnter={(e) => {
                      if (!isActive) {
                        e.currentTarget.style.borderColor = 'var(--label-tertiary)';
                        e.currentTarget.style.color = 'var(--label)';
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (!isActive) {
                        e.currentTarget.style.borderColor = 'var(--separator)';
                        e.currentTarget.style.color = 'var(--label-secondary)';
                      }
                    }}
                  >
                    {t.label}
                  </div>
                )
              })}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
              <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--label)' }}>
                Terminal Font Size
              </label>
              <div style={{ 
                background: 'var(--bg-inset)', 
                padding: '4px 12px', 
                borderRadius: 20, 
                fontSize: 12, 
                fontWeight: 600, 
                color: 'var(--accent-1)' 
              }}>
                {settings.fontSize}px
              </div>
            </div>
            
            <div style={{ 
              display: 'flex', 
              alignItems: 'center', 
              gap: 16, 
              background: 'var(--bg-inset)',
              padding: '16px 20px',
              borderRadius: 12,
              border: '1px solid var(--separator)'
            }}>
              <span style={{ fontSize: 10, color: 'var(--label-secondary)', fontWeight: 600 }}>A</span>
              <input 
                type="range" 
                min={10} 
                max={24} 
                value={settings.fontSize} 
                onChange={(e) => updateSettings({ fontSize: parseInt(e.target.value, 10) })}
                style={{ 
                  flex: 1, 
                  accentColor: 'var(--accent)',
                  cursor: 'pointer'
                }}
              />
              <span style={{ fontSize: 18, color: 'var(--label-secondary)', fontWeight: 600 }}>A</span>
            </div>
          </div>
        </div>

        <div style={{ marginTop: 40, display: 'flex', justifyContent: 'flex-end' }}>
          <button 
            onClick={onClose}
            style={{ 
              background: 'var(--accent)', 
              color: '#fff', 
              border: 'none', 
              padding: '10px 24px', 
              borderRadius: 8, 
              fontSize: 14, 
              fontWeight: 600, 
              cursor: 'pointer',
              boxShadow: 'var(--shadow-glow)',
              transition: 'all 0.2s var(--ease-out-soft)'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-1px)';
              e.currentTarget.style.boxShadow = 'var(--shadow-glow), 0 4px 12px rgba(0,0,0,0.2)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.boxShadow = 'var(--shadow-glow)';
            }}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  )
}
