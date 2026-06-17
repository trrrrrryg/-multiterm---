import { Columns2, Languages, Moon, PanelLeftClose, PanelLeftOpen, SquareTerminal, Sun } from 'lucide-react'
import type { AppSettings, Language, LayoutMode } from '../../shared/types'
import type { Translation } from '../i18n'
import { modeLabel } from '../i18n'

interface TopBarProps {
  t: Translation
  mode: LayoutMode
  language: Language
  theme: AppSettings['theme']
  sidebarCollapsed: boolean
  hideSidebarToggle?: boolean
  onToggleMode: () => void
  onToggleSidebar: () => void
  onLanguageChange: (language: Language) => void
  onThemeChange: (theme: AppSettings['theme']) => void
}

export default function TopBar({
  t,
  mode,
  language,
  theme,
  sidebarCollapsed,
  hideSidebarToggle,
  onToggleMode,
  onToggleSidebar,
  onLanguageChange,
  onThemeChange
}: TopBarProps): JSX.Element {
  return (
    <header className="theme-surface cjk-font flex h-12 shrink-0 items-center justify-between border-b px-3 shadow-sm">
      <div className="theme-muted flex items-center gap-2 text-sm">
        {!hideSidebarToggle ? (
          <button className="icon-btn" onClick={onToggleSidebar}>{sidebarCollapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}</button>
        ) : null}
        {!hideSidebarToggle ? <span className="theme-soft">|</span> : null}
        <span>{t.currentMode}：{modeLabel(mode, t)}</span>
      </div>
      <div className="flex items-center gap-2">
        <button className="btn-secondary" onClick={onToggleMode}>
          {mode === 'single' ? <Columns2 size={16} /> : <SquareTerminal size={16} />}
          {t.switchTo} {mode === 'single' ? t.tileMode : t.singleMode}
        </button>

        <div className="theme-card flex items-center gap-1.5 rounded-xl border px-2 py-1 text-sm">
          <Languages size={15} className="text-[#86ad73]" />
          <select
            className="theme-text cjk-font bg-transparent text-sm font-semibold outline-none"
            value={language}
            onChange={(event) => onLanguageChange(event.target.value as Language)}
          >
            <option value="zh-CN">{t.chinese}</option>
            <option value="en-US">{t.english}</option>
          </select>
        </div>

        <button className="btn-secondary" onClick={() => onThemeChange(theme === 'light' ? 'dark' : 'light')}>
          {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
          {theme === 'light' ? t.dark : t.light}
        </button>
      </div>
    </header>
  )
}
