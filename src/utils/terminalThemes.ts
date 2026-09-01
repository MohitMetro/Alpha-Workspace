import type { ITheme } from '@xterm/xterm'

type AppTheme = 'midnight' | 'carbon' | 'graphite' | 'dracula' | 'tokyo' | 'nord' | 'githubDark' | 'light'

function hexToRgba(hex:string, a:number){
  const r=parseInt(hex.slice(1,3),16), g=parseInt(hex.slice(3,5),16), b=parseInt(hex.slice(5,7),16)
  return `rgba(${r},${g},${b},${a})`
}

export function getTerminalTheme(theme: AppTheme, accent: string): ITheme {
  const selection = hexToRgba(accent, 0.28)
  const cursor = accent

  const palettes: Record<AppTheme, ITheme> = {
    midnight: {
      background: '#0C0E14',
      foreground: '#C9D1D9',
      cursor, selectionBackground: selection,
      black: '#151821', red: '#D65C5C', green: '#5FB27A', yellow: '#D9B066', blue: '#6B8FE0', magenta: '#B07AD6', cyan: '#5EB9C6', white: '#C9D1D9',
      brightBlack: '#2A2E3B', brightRed: '#E07A7A', brightGreen: '#7AC99A', brightYellow: '#E5C27A', brightBlue: '#8AA9F0', brightMagenta: '#C195E6', brightCyan: '#7ACCD6', brightWhite: '#E6E8EE',
    },
    carbon: {
      background: '#0F1215',
      foreground: '#D1D5DB',
      cursor, selectionBackground: selection,
      black: '#1A1E24', red: '#CC6B6B', green: '#6CB88A', yellow: '#D4B06B', blue: '#6F8FD6', magenta: '#A97AC9', cyan: '#63BFC5', white: '#D1D5DB',
      brightBlack: '#2E333E', brightRed: '#DB8A8A', brightGreen: '#8ACCA8', brightYellow: '#E2C48A', brightBlue: '#8DA8E8', brightMagenta: '#C29ADF', brightCyan: '#7FCCE0', brightWhite: '#E6E8EE',
    },
    graphite: {
      background: '#191A1C',
      foreground: '#E2E3E6',
      cursor, selectionBackground: selection,
      black: '#242527', red: '#C87A7A', green: '#7ABF8E', yellow: '#C9B07A', blue: '#7A90C6', magenta: '#B08ACA', cyan: '#6AB6C0', white: '#E2E3E6',
      brightBlack: '#333437', brightRed: '#D99595', brightGreen: '#9ACFAA', brightYellow: '#D9C49A', brightBlue: '#9AADE0', brightMagenta: '#C5A0E0', brightCyan: '#8AC9D0', brightWhite: '#F2F2F4',
    },
    dracula: {
      background: '#0F0F1E',
      foreground: '#E0E0F0',
      cursor, selectionBackground: selection,
      black: '#1A1A2E', red: '#E06B6B', green: '#6FC68A', yellow: '#E5C07B', blue: '#7AA2F7', magenta: '#BD93F9', cyan: '#7AC6C0', white: '#E0E0F0',
      brightBlack: '#3A3A52', brightRed: '#FF8A8A', brightGreen: '#8AD9A8', brightYellow: '#F0D08A', brightBlue: '#9AB8FF', brightMagenta: '#D0A8FF', brightCyan: '#8ED8D0', brightWhite: '#FFFFFF',
    },
    tokyo: {
      background: '#0B0F1E',
      foreground: '#C8D3E8',
      cursor, selectionBackground: selection,
      black: '#141A2E', red: '#D65E5E', green: '#6FBF8A', yellow: '#D9B66D', blue: '#7AA2F7', magenta: '#AD8AE5', cyan: '#5EBCB8', white: '#C8D3E8',
      brightBlack: '#2E334E', brightRed: '#E57A7A', brightGreen: '#8AD3A0', brightYellow: '#E6C98A', brightBlue: '#9AB6FF', brightMagenta: '#C0A0FF', brightCyan: '#7AD0C8', brightWhite: '#E8EEFF',
    },
    nord: {
      background: '#10171E',
      foreground: '#D8DEE9',
      cursor, selectionBackground: selection,
      black: '#1C242E', red: '#BF6B6B', green: '#7ABF96', yellow: '#C9B07A', blue: '#7FA8D7', magenta: '#B18ED6', cyan: '#6FC0C0', white: '#D8DEE9',
      brightBlack: '#2E3A4A', brightRed: '#D68A8A', brightGreen: '#9AD3B0', brightYellow: '#D9C5A0', brightBlue: '#9ABBE8', brightMagenta: '#C5A8E8', brightCyan: '#8BD0D0', brightWhite: '#ECEFF4',
    },
    githubDark: {
      background: '#010409',
      foreground: '#E6EDF3',
      cursor, selectionBackground: selection,
      black: '#151B23', red: '#E05A5A', green: '#5CB57A', yellow: '#D9B44A', blue: '#5A8AC6', magenta: '#B080E0', cyan: '#5EBFC0', white: '#E6EDF3',
      brightBlack: '#2D333B', brightRed: '#FF8A8A', brightGreen: '#7ACD9A', brightYellow: '#E6C96A', brightBlue: '#7AA8E0', brightMagenta: '#C49CFF', brightCyan: '#7AD4D0', brightWhite: '#FFFFFF',
    },
    light: {
      background: '#F6F8FA',
      foreground: '#24292F',
      cursor, selectionBackground: selection,
      black: '#24292F', red: '#C05050', green: '#2A7A4A', yellow: '#9A6B00', blue: '#0A60C2', magenta: '#8250DF', cyan: '#1B7C83', white: '#F6F8FA',
      brightBlack: '#57606A', brightRed: '#E06A6A', brightGreen: '#3AA66B', brightYellow: '#B48A00', brightBlue: '#2A7AE8', brightMagenta: '#9A6CE8', brightCyan: '#2DA8B0', brightWhite: '#FFFFFF',
    },
  }
  return palettes[theme] ?? palettes.midnight
}
