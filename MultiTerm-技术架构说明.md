# MultiTerm 技术与架构说明

本文档用于说明 MultiTerm 这个 Electron 多终端工具的主要技术栈、整体架构、模块划分、运行流程和后续可扩展方向，方便后续维护、二次开发或打包发布时查阅。

---

## 一、整体技术栈

MultiTerm 是一个桌面端多终端管理器，核心技术栈如下：

| 技术 | 用途 |
| --- | --- |
| Electron | 构建 Windows 桌面应用、创建窗口、调用系统能力、打包 exe |
| React | 构建前端界面 |
| TypeScript | 提供类型安全，降低大型前端/主进程代码维护成本 |
| Tailwind CSS | 快速编写统一 UI 样式 |
| Zustand | 管理前端状态，如终端列表、布局、AI 状态、指令库 |
| xterm.js | 在界面中渲染终端 |
| node-pty | 在主进程中创建真实系统终端进程 |
| Monaco Editor | 输入暂存区的多行命令编辑器 |
| electron-store | 本地保存设置、指令库、AI 配置、历史对话等 |
| electron-vite | Electron + Vite 构建工具 |
| electron-builder | 打包生成 Windows exe 安装包 |
| lucide-react | 图标库 |

---

## 二、Electron 三层架构

Electron 应用分为三层：

```text
Main Process      主进程
Preload Script    预加载桥接层
Renderer Process  渲染进程，也就是 React 前端界面
```

整体结构如下：

```text
┌────────────────────────────────────────────┐
│                Electron App                │
├────────────────────────────────────────────┤
│ Main Process 主进程                         │
│ ├─ 创建 BrowserWindow                       │
│ ├─ 管理 node-pty 终端进程                   │
│ ├─ 管理 electron-store 本地数据             │
│ ├─ 管理 AI 请求                             │
│ ├─ 管理菜单、主题、文件夹选择等系统能力      │
│ └─ 注册 IPC handlers                        │
├────────────────────────────────────────────┤
│ Preload 预加载层                            │
│ ├─ 使用 contextBridge                       │
│ ├─ 暴露 window.multiterm                    │
│ └─ 隔离 Renderer 和 Node/Electron 权限       │
├────────────────────────────────────────────┤
│ Renderer 渲染进程 React                     │
│ ├─ 顶部菜单栏                               │
│ ├─ 左侧终端会话和指令库                     │
│ ├─ 中间终端显示区                           │
│ ├─ 底部输入暂存区                           │
│ ├─ 右侧 AI 模块                             │
│ └─ Zustand 状态管理                         │
└────────────────────────────────────────────┘
```

---

## 三、主要目录与文件

```text
src/
├─ main/
│  ├─ index.ts          Electron 主进程入口
│  ├─ pty-manager.ts    node-pty 终端管理
│  ├─ storage.ts        本地存储管理
│  └─ ai-service.ts     AI 请求、流式输出、过滤逻辑
│
├─ preload/
│  └─ index.ts          contextBridge 安全 API 暴露
│
├─ shared/
│  └─ types.ts          主进程、预加载层、渲染进程共享类型
│
└─ renderer/
   ├─ App.tsx           React 应用根组件
   ├─ i18n.ts           中英文翻译
   ├─ styles/
   │  └─ globals.css    全局样式、主题变量
   ├─ stores/           Zustand 状态管理
   └─ components/       UI 组件
```

---

## 四、主进程架构

主进程入口：

```text
src/main/index.ts
```

主进程负责所有系统级能力。

### 1. 创建窗口

主进程通过 `BrowserWindow` 创建桌面窗口：

```ts
mainWindow = new BrowserWindow({
  width: 1280,
  height: 820,
  minWidth: 960,
  minHeight: 640,
  title: 'MultiTerm',
  webPreferences: {
    preload: path.join(__dirname, '../preload/index.mjs'),
    contextIsolation: true,
    nodeIntegration: false,
    sandbox: false
  }
})
```

### 2. 注册 IPC 接口

主进程通过 `ipcMain.handle(...)` 提供接口给前端调用，例如：

```text
terminal:create
terminal:write
terminal:resize
terminal:close
storage:getSettings
storage:saveSettings
ai:sendMessage
system:selectDirectory
system:invokeMenuAction
```

前端不能直接访问 Node.js 或 Electron，只能通过这些受控接口调用系统能力。

### 3. 安全发送 Renderer 事件

关闭窗口时，终端进程可能仍然输出内容。如果继续向已销毁的 `webContents` 发送消息，会导致：

```text
TypeError: Object has been destroyed
```

因此主进程需要先判断窗口是否还存在：

```ts
function getLiveWindow(): BrowserWindow | undefined {
  if (!mainWindow || mainWindow.isDestroyed() || mainWindow.webContents.isDestroyed()) return undefined
  return mainWindow
}
```

---

## 五、Preload 桥接层

文件：

```text
src/preload/index.ts
```

Electron 中为了安全，Renderer 不能直接访问 Node.js 和 Electron API。

所以使用：

```ts
contextBridge.exposeInMainWorld('multiterm', api)
```

向前端暴露：

```ts
window.multiterm
```

主要 API 包括：

```text
window.multiterm.terminal
window.multiterm.storage
window.multiterm.system
window.multiterm.ai
```

例如前端创建终端：

```ts
window.multiterm.terminal.create({ cwd })
```

实际会通过 IPC 到主进程执行。

---

## 六、终端系统架构

终端系统由两部分组成：

```text
node-pty   负责真实终端进程
xterm.js   负责前端终端显示
```

相关文件：

```text
src/main/pty-manager.ts
src/renderer/components/TerminalView.tsx
```

### 1. 创建终端流程

```text
用户点击新建终端
↓
Renderer 调用 window.multiterm.system.selectDirectory()
↓
主进程打开文件夹选择框
↓
用户选择目录
↓
Renderer 调用 window.multiterm.terminal.create({ cwd })
↓
主进程 PtyManager 创建 node-pty 进程
↓
返回 TerminalSession
↓
React 添加到 Zustand 状态
↓
xterm.js 显示终端
```

### 2. 输入命令流程

```text
用户在 xterm 中输入
↓
xterm.js onData
↓
window.multiterm.terminal.write(id, data)
↓
ipcRenderer.invoke('terminal:write')
↓
主进程 PtyManager.write()
↓
node-pty 写入真实 PowerShell / Shell
```

### 3. 终端输出流程

```text
node-pty child.onData(data)
↓
PtyManager emit('data')
↓
主进程发送 terminal:data
↓
preload 转发给 Renderer
↓
TerminalView 调用 xterm.write(data)
↓
界面显示终端输出
```

### 4. 终端 resize 优化

终端视图使用 `FitAddon` 和 `ResizeObserver` 自动计算大小。

为避免切换终端时 TUI 程序频繁重绘，做了优化：

- 副终端预览不触发 PTY resize
- 主终端切换动画结束后再 resize
- 单独模式切换时重新挂载对应终端视图

---

## 七、布局系统

布局状态由 Zustand 管理，主要支持两种模式：

```text
单独模式
平铺模式
```

相关文件：

```text
src/renderer/components/SingleLayout.tsx
src/renderer/components/TileLayout.tsx
src/renderer/components/TerminalView.tsx
src/renderer/stores/layout.ts
```

### 1. 单独模式

单独模式只显示当前选中的终端。

为避免 xterm DOM 被复用导致多个终端堆叠，使用：

```tsx
<TerminalView key={active.id} ... />
```

### 2. 平铺模式

平铺模式中：

- 1 到 2 个终端使用普通分屏布局
- 3 个及以上终端使用类似 macOS 台前调度的布局

效果：

```text
左侧：副终端卡片
右侧：主终端大窗口
点击副终端后，副终端放大并移动到主区域
```

---

## 八、指令库系统

相关文件：

```text
src/renderer/components/CommandLibrary.tsx
src/renderer/stores/commands.ts
src/shared/types.ts
```

支持功能：

- 添加指令
- 修改指令
- 删除指令
- 添加文件夹
- 嵌套文件夹
- 删除文件夹时递归删除内部指令和子文件夹
- 搜索指令
- 搜索文件夹名称
- 拖拽指令到文件夹
- 文件夹默认折叠

数据结构：

```ts
interface CommandGroup {
  id: string
  name: string
  parentId?: string
}

interface CommandItem {
  id: string
  title: string
  content: string
  description?: string
  groupId: string
}
```

文件夹树通过 `parentId` 表示，而不是直接嵌套数组。

---

## 九、输入暂存区

相关文件：

```text
src/renderer/components/InputBuffer.tsx
```

功能：

- 多行编辑命令
- 发送执行
- 仅粘贴到终端
- 保存为指令
- 危险命令提醒

输入暂存区使用 Monaco Editor，发送命令时：

```text
输入内容
↓
window.multiterm.terminal.write(activeTerminalId, content + '\r')
↓
终端执行
```

如果选择“仅粘贴”，则不追加回车。

---

## 十、AI 模块架构

相关文件：

```text
src/main/ai-service.ts
src/main/storage.ts
src/renderer/components/AiPanel/
src/renderer/stores/ai.ts
src/shared/types.ts
```

AI 模块由以下部分组成：

```text
AiPanel
├─ 顶部标题栏
├─ 当前模型状态
├─ 历史对话按钮
├─ 设置按钮
├─ 收起按钮
├─ 消息列表
├─ 输入区
└─ 设置弹窗
```

### 1. 模型配置

用户可以配置：

```text
API URL
API Key
模型名称
```

支持：

- 测试
- 添加
- 应用
- 修改
- 删除

配置通过 `electron-store` 保存在本地。

### 2. OpenAI-compatible API

AI 请求兼容 OpenAI Chat Completions 格式。

用户输入简略 URL 时，会自动补全：

```text
/chat/completions
```

例如：

```text
https://api.example.com/v1
```

会变成：

```text
https://api.example.com/v1/chat/completions
```

### 3. 终端问题限制

AI 有两层限制：

#### 前置关键词过滤

只有包含终端、Shell、脚本、开发环境、命令等关键词的问题才会发送给模型。

否则直接返回固定内容：

```text
我只能回答与终端命令、Shell、脚本执行、开发环境操作相关的问题。
```

#### 系统提示词限制

发送给模型时还会附加系统提示词，要求模型只能回答终端命令相关问题。

### 4. 流式输出

主进程请求模型时使用：

```ts
stream: true
```

主进程读取 SSE 数据后，通过 IPC 发送给 Renderer：

```text
ai:stream-delta
ai:stream-done
ai:stream-error
```

前端逐步显示 AI 回复。

### 5. AI 历史记录

历史对话保存三天。

启动时执行清理：

```ts
pruneAiConversations()
```

过期历史会被删除。

---

## 十一、状态管理

前端使用 Zustand 管理状态。

### 1. 终端状态

```text
src/renderer/stores/terminals.ts
```

管理：

- sessions
- activeTerminalId
- 添加终端
- 删除终端
- 更新终端状态

### 2. 布局状态

```text
src/renderer/stores/layout.ts
```

管理：

- 单独模式 / 平铺模式
- 左侧栏是否收起

### 3. 指令库状态

```text
src/renderer/stores/commands.ts
```

管理：

- commands
- groups
- 添加/修改/删除指令
- 添加/删除文件夹
- 拖拽归类

### 4. AI 状态

```text
src/renderer/stores/ai.ts
```

管理：

- AI 设置
- 历史对话列表
- 当前对话
- 输入草稿
- 流式输出内容
- 当前请求 ID
- 当前请求所属会话
- 错误状态

为了避免切换历史时流式内容显示到错误会话，增加了：

```text
streamingConversationId
errorConversationId
```

---

## 十二、主题系统

主题通过根节点的 `data-theme` 控制：

```tsx
<div data-theme={settings.theme}>
```

全局样式中定义 CSS 变量：

```css
[data-theme='light'] {
  --app-bg: #f3faef;
  --surface: rgba(255, 255, 255, 0.88);
  --border: rgba(134, 173, 115, 0.62);
  --text: #3b2a1d;
  --accent: #86ad73;
}

[data-theme='dark'] {
  --app-bg: #050505;
  --surface: rgba(18, 18, 18, 0.9);
  --border: rgba(169, 213, 143, 0.34);
  --text: #f4f4f4;
  --accent: #a9d58f;
}
```

组件使用语义化 class：

```text
theme-surface
theme-card
theme-border
theme-text
theme-muted
theme-stage
```

这样切换主题时，整个软件界面会同步变化。

主进程也会同步 Electron 原生主题：

```ts
nativeTheme.themeSource = theme
```

---

## 十三、菜单栏架构

最开始使用 Electron 原生菜单：

```ts
Menu.buildFromTemplate(...)
```

但原生菜单栏很难自定义颜色和边框。

因此改为：

```text
隐藏 Electron 原生菜单
使用 React 自定义顶部菜单栏
```

主进程中：

```ts
Menu.setApplicationMenu(null)
```

前端组件：

```text
src/renderer/components/AppMenuBar.tsx
```

菜单项包括：

```text
文件 / 编辑 / 视图 / 窗口 / 帮助
```

点击菜单项后，通过：

```ts
window.multiterm.system.invokeMenuAction(action)
```

通知主进程执行对应操作，例如：

```text
quit
reload
toggleDevTools
minimize
closeWindow
```

这样菜单栏可以完全使用 CSS 控制样式，包括浅色模式下的绿色描边。

---

## 十四、本地存储

本地存储使用：

```text
electron-store
```

主要保存：

- 应用设置
- 主题和语言
- 是否恢复终端布局
- 终端布局
- 指令库
- AI 模型配置
- AI 面板状态
- AI 历史对话

相关文件：

```text
src/main/storage.ts
```

---

## 十五、安全设计

### 1. Renderer 不直接访问 Node

Electron 窗口配置：

```ts
nodeIntegration: false
contextIsolation: true
```

这样 React 页面不能直接访问文件系统或系统命令能力。

### 2. 通过 preload 暴露有限 API

只暴露需要的接口：

```text
terminal
storage
system
ai
```

### 3. AI 请求由主进程完成

AI API Key 存储和请求都在主进程侧处理。

虽然当前根据需求采用明文保存 API Key，但仍然避免 Renderer 直接发起模型请求。

### 4. 危险命令提醒

输入暂存区会对一些高风险命令做提醒，避免误执行。

---

## 十六、打包架构

项目使用：

```text
electron-vite
electron-builder
```

开发运行：

```bash
npm run dev
```

构建：

```bash
npm run build
```

打包：

```bash
npm run dist
```

输出目录：

```text
release/
```

常见输出：

```text
release/win-unpacked/MultiTerm.exe
release/MultiTerm Setup 0.1.0.exe
```

如果在国内网络环境打包，需要设置 Electron 镜像：

```powershell
$env:ELECTRON_MIRROR = "https://npmmirror.com/mirrors/electron/"
npm run dist
```

如果遇到符号链接权限问题，可以使用管理员 PowerShell，或开启 Windows 开发者模式。

---

## 十七、常见问题和修复经验

### 1. 关闭软件时报 `Object has been destroyed`

原因：窗口已销毁，但终端或 AI 流仍在发送 IPC。

修复：发送前检测窗口和 webContents 是否销毁。

### 2. AI 报 `window is not defined`

原因：主进程没有浏览器环境的 `window` 对象。

修复：主进程使用全局 `setTimeout`，不要使用 `window.setTimeout`。

### 3. 切换终端时 TUI 重绘或出现空行

原因：切换动画期间频繁 resize PTY。

修复：副终端预览不 resize，主终端延迟 resize。

### 4. Electron 打包下载失败

原因：GitHub 网络不稳定。

修复：设置 Electron 镜像。

```powershell
$env:ELECTRON_MIRROR = "https://npmmirror.com/mirrors/electron/"
```

---

## 十八、后续可扩展方向

后续可以继续增强：

1. 自定义软件图标
2. 安装包代码签名
3. 自动更新
4. AI 读取当前终端输出并解释报错
5. AI 一键发送生成命令到终端
6. 多工作区支持
7. 指令库插件化
8. 更完善的权限控制
9. 终端会话导出/导入
10. 更完善的安装包配置

---

## 十九、总结

MultiTerm 的核心架构可以概括为：

```text
Electron 提供桌面能力
React 负责界面
node-pty 创建真实终端
xterm.js 显示终端
electron-store 保存本地数据
OpenAI-compatible API 提供 AI 助手能力
preload + IPC 连接前端和主进程
```

整体上，这是一个典型的 Electron 桌面应用架构：

```text
系统能力放在主进程
界面逻辑放在 Renderer
安全桥接放在 Preload
数据结构放在 Shared Types
```
