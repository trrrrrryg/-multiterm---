import type { AppMenuAction } from '../../shared/types'
import type { Translation } from '../i18n'

export type RendererMenuAction = 'changeBackground'

interface AppMenuBarProps {
  t: Translation
  onRendererAction?: (action: RendererMenuAction) => void
}

interface MenuItem {
  label: string
  action?: AppMenuAction
  rendererAction?: RendererMenuAction
  danger?: boolean
  separator?: boolean
}

function buildMenus(t: Translation): Array<{ label: string; items: MenuItem[] }> {
  return [
    {
      label: '文件',
      items: [
        { label: '退出', action: 'quit', danger: true }
      ]
    },
    {
      label: '编辑',
      items: [
        { label: '撤销', action: 'undo' },
        { label: '重做', action: 'redo' },
        { label: '', separator: true },
        { label: '剪切', action: 'cut' },
        { label: '复制', action: 'copy' },
        { label: '粘贴', action: 'paste' },
        { label: '全选', action: 'selectAll' }
      ]
    },
    {
      label: '视图',
      items: [
        { label: '重新加载', action: 'reload' },
        { label: '强制重新加载', action: 'forceReload' },
        { label: '开发者工具', action: 'toggleDevTools' },
        { label: '', separator: true },
        { label: '实际大小', action: 'resetZoom' },
        { label: '放大', action: 'zoomIn' },
        { label: '缩小', action: 'zoomOut' },
        { label: '', separator: true },
        { label: '切换全屏', action: 'toggleFullscreen' }
      ]
    },
    {
      label: '窗口',
      items: [
        { label: '最小化', action: 'minimize' },
        { label: '缩放', action: 'zoomWindow' },
        { label: '', separator: true },
        { label: '更换背景', rendererAction: 'changeBackground' },
        { label: '', separator: true },
        { label: '关闭', action: 'closeWindow' }
      ]
    },
    {
      label: '帮助',
      items: [
        { label: `关于 ${t.appName}`, action: 'about' }
      ]
    }
  ]
}

export default function AppMenuBar({ t, onRendererAction }: AppMenuBarProps): JSX.Element {
  const menus = buildMenus(t)
  const invoke = (item: MenuItem) => {
    if (item.rendererAction) {
      onRendererAction?.(item.rendererAction)
      return
    }
    if (item.action) {
      window.multiterm.system.invokeMenuAction(item.action).catch(console.error)
    }
  }

  return (
    <nav className="theme-native-menu cjk-font flex h-7 shrink-0 items-center gap-0.5 border px-1 text-[13px]" aria-label="应用菜单">
      {menus.map((menu) => (
        <div key={menu.label} className="group relative h-full" role="none">
          <button className="menu-root-button h-full px-2" type="button">{menu.label}</button>
          <div className="theme-menu-popup invisible absolute left-0 top-full z-50 min-w-36 rounded-xl border py-1 opacity-0 shadow-xl transition group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
            {menu.items.map((item, index) => item.separator ? (
              <div key={`${menu.label}-${index}`} className="my-1 border-t border-[var(--border-soft)]" />
            ) : (
              <button
                key={item.label}
                className={`menu-item-button w-full px-3 py-1.5 text-left ${item.danger ? 'text-[#c86f5d]' : ''}`}
                type="button"
                onClick={() => invoke(item)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      ))}
    </nav>
  )
}
