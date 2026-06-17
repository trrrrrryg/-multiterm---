# MultiTerm

MultiTerm 是一个面向开发者和运维人员的桌面端多终端管理器第一版实现。

## 功能

- Electron + React + TypeScript 桌面应用
- 多终端会话创建、切换、重命名、关闭
- xterm.js 渲染真实 shell，node-pty 管理进程
- 单独模式和平铺模式
- 每个终端独立输入暂存区，支持发送执行/仅粘贴
- 本地 JSON 指令库、搜索、占位符填写、保存暂存内容为指令
- 危险命令关键词确认

## 开发

```bash
npm install
npm run dev
```

> Windows 上安装 `node-pty` 可能需要 Visual Studio Build Tools。若 Electron 版本变化，可能需要重新构建原生模块。

## 构建

```bash
npm run build
npm run dist
```
