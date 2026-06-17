from docx import Document
from docx.shared import Pt, RGBColor, Cm
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
from pathlib import Path

OUT = Path(r'D:\terminaltools\docs\MultiTerm_需求分析与架构设计.docx')
OUT.parent.mkdir(parents=True, exist_ok=True)


def font(run, name='微软雅黑', size=None, bold=None, color=None):
    run.font.name = name
    rpr = run._element.get_or_add_rPr()
    rfonts = rpr.find(qn('w:rFonts'))
    if rfonts is None:
        rfonts = OxmlElement('w:rFonts')
        rpr.append(rfonts)
    rfonts.set(qn('w:eastAsia'), name)
    rfonts.set(qn('w:ascii'), name)
    rfonts.set(qn('w:hAnsi'), name)
    if size is not None:
        run.font.size = Pt(size)
    if bold is not None:
        run.bold = bold
    if color is not None:
        run.font.color.rgb = color


def h(doc, text, level=1):
    sizes = {0: 22, 1: 17, 2: 14, 3: 12}
    p = doc.add_paragraph()
    if level == 0:
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run(text)
    font(r, size=sizes.get(level, 11), bold=True, color=RGBColor(31, 58, 95))


def p(doc, text, bold=False):
    para = doc.add_paragraph()
    r = para.add_run(text)
    font(r, size=11, bold=bold)


def b(doc, text):
    para = doc.add_paragraph(style='List Bullet')
    r = para.add_run(text)
    font(r, size=11)


def code(doc, text):
    para = doc.add_paragraph()
    r = para.add_run(text)
    r.font.name = 'Consolas'
    r.font.size = Pt(10)
    ppr = para._p.get_or_add_pPr()
    shd = OxmlElement('w:shd')
    shd.set(qn('w:val'), 'clear')
    shd.set(qn('w:fill'), 'F4F4F4')
    ppr.append(shd)


def table(doc, headers, rows):
    t = doc.add_table(rows=1 + len(rows), cols=len(headers))
    t.style = 'Light Grid Accent 1'
    for i, x in enumerate(headers):
        c = t.rows[0].cells[i]
        c.text = ''
        r = c.paragraphs[0].add_run(x)
        font(r, size=11, bold=True)
    for ri, row in enumerate(rows, 1):
        for ci, x in enumerate(row):
            c = t.rows[ri].cells[ci]
            c.text = ''
            r = c.paragraphs[0].add_run(str(x))
            font(r, size=10)


doc = Document()
style = doc.styles['Normal']
style.font.name = '微软雅黑'
style.font.size = Pt(11)
style.element.rPr.rFonts.set(qn('w:eastAsia'), '微软雅黑')
for s in doc.sections:
    s.top_margin = Cm(2.2)
    s.bottom_margin = Cm(2.2)
    s.left_margin = Cm(2.4)
    s.right_margin = Cm(2.4)

h(doc, '终端管理软件 MultiTerm', 0)
para = doc.add_paragraph()
para.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = para.add_run('需求分析与架构设计文档')
font(r, size=16, bold=True, color=RGBColor(85, 85, 85))
para = doc.add_paragraph()
para.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = para.add_run('版本 v1.0    日期 2026-06-01')
font(r, size=12, color=RGBColor(136, 136, 136))
doc.add_page_break()

h(doc, '第一部分  需求分析', 0)
h(doc, '一、项目概述', 1)
h(doc, '1.1 项目名称', 2)
p(doc, 'MultiTerm（多终端管理器，暂定名）')
h(doc, '1.2 项目定位', 2)
p(doc, '一款面向开发者、运维人员的桌面端多终端管理工具。核心价值是降低多终端并行操作的认知负担，让用户在一个简洁界面里同时管理多个 shell 会话，并通过指令库和输入暂存区减少重复输入与误操作。')
h(doc, '1.3 解决的核心痛点', 2)
for x in ['系统自带终端通常只能开多个独立窗口，切换时上下文丢失。', '长命令直接在终端中编辑时光标移动困难，无法多行修改。', '高频命令需要反复输入或翻历史记录。', '多终端并排查看时窗口排布混乱、互相遮挡。']:
    b(doc, x)

h(doc, '二、目标用户', 1)
table(doc, ['用户类型', '典型场景'], [
    ['后端 / 全栈开发者', '同时跑前端、后端、数据库、日志等多个终端'],
    ['运维 / SRE', '同时连接多台服务器执行、查看、监控任务'],
    ['嵌入式 / 算法开发者', '训练任务、监控、调试、日志并行运行'],
    ['学习者', '教程操作与实操终端对照']
])

h(doc, '三、功能需求', 1)
h(doc, '3.1 终端会话管理（核心）', 2)
for x in ['F1.1 新建终端：可自由打开任意数量的终端会话，每个会话拥有独立 shell 进程与历史记录。', 'F1.2 关闭终端：关闭前如进程仍在运行，需要二次确认。', 'F1.3 终端命名 / 重命名：用户可为每个终端设置自定义标题。', 'F1.4 会话状态可视化：通过颜色或图标标识空闲、运行中、有未读输出、出错等状态。', 'F1.5 会话持久化：软件重启后可选恢复上次终端布局与名称（不强制恢复进程）。']:
    b(doc, x)

h(doc, '3.2 指令快捷输入库（核心）', 2)
for x in ['F2.1 指令分组：按项目 / 主题创建分组，例如 Git、Docker、服务器 A。', 'F2.2 指令增删改查，支持搜索过滤。', 'F2.3 指令字段包括标题、内容、说明备注、所属分组。', 'F2.4 一键发送：点击指令后可选择发送到当前终端、指定终端或所有终端。', 'F2.5 占位符支持：指令中可使用 {{变量}}，发送前弹出表单填写。', 'F2.6 本地持久化：初期使用 JSON 文件存储，后期可升级 SQLite。', 'F2.7 导入 / 导出指令库，便于备份和迁移。']:
    b(doc, x)

h(doc, '3.3 输入暂存区（核心）', 2)
for x in ['F3.1 每个终端配备输入暂存框，支持多行编辑。', 'F3.2 暂存框支持撤销 / 重做、自动换行、可选行号、可选 shell 语法高亮。', 'F3.3 发送方式包括：发送到终端并执行、仅粘贴到终端输入行、快捷键 Ctrl/Cmd + Enter 发送。', 'F3.4 暂存内容可一键保存为快捷指令。', 'F3.5 危险命令提醒：包含 rm -rf、sudo 等关键词时弹出确认。']:
    b(doc, x)

h(doc, '3.4 显示模式（核心）', 2)
p(doc, 'F4.1 单独模式（Single）', True)
for x in ['同一时刻只显示一个终端输出区域。', '通过侧边栏或 Tab 列表切换终端，未显示终端继续后台运行。']:
    b(doc, x)
p(doc, 'F4.2 平铺模式（Tile）', True)
for x in ['所有终端同时显示，按网格或分栏排布。', '排布不重叠、不超出主窗口区域，自动根据终端数量计算布局。', '拖拽分隔线可调整相邻终端尺寸，相邻终端联动伸缩。', '支持水平、垂直、自定义网格等布局扩展。', '模式切换时保留每个终端的历史输出和滚动位置。', '建议支持“聚焦”功能，临时放大某个终端。']:
    b(doc, x)

h(doc, '3.5 界面与交互', 2)
p(doc, '主界面分区建议：', True)
for x in ['顶部：菜单、模式切换、全局操作。', '左侧：终端列表 + 指令库，可折叠。', '中部：终端显示区域，按当前模式渲染。', '底部或浮动区域：输入暂存区，贴附当前活跃终端。']:
    b(doc, x)
table(doc, ['功能', '快捷键建议'], [['新建终端', 'Ctrl/Cmd + T'], ['关闭终端', 'Ctrl/Cmd + W'], ['切换模式', 'Ctrl/Cmd + Shift + L'], ['发送暂存内容', 'Ctrl/Cmd + Enter'], ['终端间循环', 'Ctrl/Cmd + Tab']])

h(doc, '四、非功能需求', 1)
table(doc, ['维度', '要求'], [
    ['性能', '同时运行 10 个以上终端时保持可用；大量输出时需要 IPC 合并和渲染节流。'],
    ['启动时间', '冷启动目标小于 2 秒。'],
    ['可用性', '主功能 3 步内可达，新用户无需长文档即可上手。'],
    ['跨平台', '优先 Windows，技术栈可扩展到 macOS 和 Linux。'],
    ['安全', '指令库本地存储，含敏感信息的指令后期可加密，不主动上传终端数据。'],
    ['可维护', '模块化分层：UI、终端进程、指令库、配置、IPC。']
])

h(doc, '五、风险与待确认', 1)
for x in ['是否只做本地终端，还是 V1 就支持 SSH？', '是否需要广播输入，即一次输入发送到多个终端？', '是否需要云同步或团队共享指令库？', '是否允许终端拖出为独立窗口？', '是否需要导出终端日志或录制会话？']:
    b(doc, x)

h(doc, '六、版本规划', 1)
table(doc, ['版本', '目标内容'], [['V0.1 MVP', '单终端 + 输入暂存区 + 简单指令库 + 单独模式'], ['V0.2', '多终端 + Tab 切换 + 终端命名与状态提示'], ['V1.0', '平铺模式、布局联动、主题系统、设置页、占位符、危险命令提醒'], ['V1.1+', '导入导出、SSH、广播输入、云同步等扩展']])

doc.add_page_break()
h(doc, '第二部分  架构设计', 0)
h(doc, '一、最终技术栈', 1)
table(doc, ['层级', '技术', '用途'], [['框架', 'Electron 30+', '桌面应用容器'], ['UI', 'React 18 + TypeScript', '界面构建'], ['样式', 'Tailwind CSS', '样式系统'], ['状态', 'Zustand', '轻量状态管理'], ['终端', 'xterm.js + @xterm/addon-fit + @xterm/addon-web-links', '终端渲染、尺寸适配、链接识别'], ['PTY', 'node-pty', '创建真实 shell 进程'], ['布局', 'react-resizable-panels', '平铺联动伸缩'], ['编辑器', 'Monaco Editor', '输入暂存区多行编辑'], ['存储', 'electron-store + JSON 文件', '配置与指令库存储'], ['打包', 'electron-builder', '生成安装包'], ['脚手架', 'electron-vite', '开发热更新与构建']])

h(doc, '二、选型原因', 1)
for x in ['开发者更熟悉 JavaScript，Electron + React 的开发效率最高。', 'Electron + node-pty + xterm.js 是成熟终端桌面应用组合，底层风险较低。', '核心难点在 UI 交互：平铺联动、输入暂存区、指令库，Web 技术实现效率高。', 'Monaco Editor 能直接提供接近 VS Code 的长文本编辑体验。', '后期如需要更小体积，可考虑迁移到 Tauri，前端代码大部分可复用。']:
    b(doc, x)

h(doc, '三、系统整体架构', 1)
code(doc, '''Electron 主进程（Node.js）
  ├─ pty-manager：管理 node-pty 进程
  ├─ storage：指令库 / 配置持久化
  └─ ipc：进程间通信
Preload 预加载脚本
  └─ 通过 contextBridge 暴露白名单 API
React 渲染进程
  ├─ components：界面组件
  ├─ stores：Zustand 状态
  ├─ hooks：复用逻辑
  └─ styles：样式''')

h(doc, '四、推荐目录结构', 1)
code(doc, '''multiterm/
├── package.json
├── electron.vite.config.ts
├── src/
│   ├── main/
│   │   ├── index.ts
│   │   ├── pty-manager.ts
│   │   └── storage.ts
│   ├── preload/
│   │   └── index.ts
│   ├── shared/
│   │   └── types.ts
│   └── renderer/
│       ├── App.tsx
│       ├── components/
│       │   ├── TerminalView.tsx
│       │   ├── SingleLayout.tsx
│       │   ├── TileLayout.tsx
│       │   ├── Sidebar.tsx
│       │   ├── InputBuffer.tsx
│       │   └── CommandLibrary.tsx
│       ├── stores/
│       │   ├── terminals.ts
│       │   ├── layout.ts
│       │   └── commands.ts
│       └── styles/
│           └── globals.css''')

h(doc, '五、核心模块设计', 1)
h(doc, '5.1 多终端管理', 2)
p(doc, '主进程通过 node-pty 维护多个独立终端进程，每个终端拥有唯一 terminalId，并与渲染进程中的一个 xterm 实例对应。')
code(doc, '''const terminals = new Map<string, pty.IPty>()

createTerminal(id, cwd)  // 创建终端
write(id, data)          // 写入输入
resize(id, cols, rows)   // 同步尺寸
kill(id)                 // 关闭终端''')

h(doc, '5.2 单独模式与平铺模式', 2)
for x in ['单独模式：只显示当前激活终端，其余终端在后台运行。', '平铺模式：全部终端同时展示，使用网格或分栏布局避免重叠。', '切换模式时不销毁 xterm 实例，只切换显示状态，保留历史输出。']:
    b(doc, x)

h(doc, '5.3 平铺联动缩放', 2)
p(doc, '使用 react-resizable-panels 构建可拖拽面板。面板尺寸变化后调用 xterm fit addon 重新计算 cols/rows，并通过 IPC 同步给主进程 PTY。')

h(doc, '5.4 输入暂存区', 2)
for x in ['每个终端可拥有独立输入缓存。', '使用 Monaco Editor 提供多行编辑、撤销重做、语法高亮。', '支持“发送执行”和“仅粘贴不回车”两种发送方式。', '支持将当前暂存内容保存到快捷指令库。']:
    b(doc, x)

h(doc, '5.5 指令库', 2)
p(doc, '初期使用 JSON 文件即可，路径可放在 Electron app.getPath("userData") 下。发送前扫描 {{变量}} 占位符，若存在则弹窗让用户填写。')
code(doc, '''{
  "groups": [
    {
      "id": "git",
      "name": "Git 常用",
      "commands": [
        { "id": "c1", "title": "查看状态", "content": "git status" },
        { "id": "c2", "title": "提交", "content": "git commit -m \"{{msg}}\"" }
      ]
    }
  ]
}''')

h(doc, '六、开发路线建议', 1)
table(doc, ['阶段', '任务', '验收标准'], [['Day 1-2', '使用 electron-vite 搭建项目骨架并跑通单终端', '能打开一个终端并执行命令'], ['Day 3-4', '实现多终端管理和单独模式切换', '能创建 3 个终端并自由切换'], ['Day 5-6', '实现输入暂存区和发送逻辑', '长命令可在编辑器中修改并发送执行'], ['Day 7-8', '实现快捷指令库', '保存命令可搜索、编辑、点击发送'], ['Day 9-10', '实现平铺模式与联动缩放', '多个终端可同时显示并拖拽调整大小'], ['Day 11-12', '补充主题、设置页、危险命令提醒', '整体体验可内部试用'], ['Day 13-14', '打包发布', '产出可安装版本']])

h(doc, '七、风险与实现注意事项', 1)
for x in ['node-pty 是原生模块，安装时可能依赖本机编译工具链。', 'Electron 与 node-pty 版本需要兼容，升级 Electron 后可能需要重新构建。', 'xterm 在隐藏状态下计算尺寸容易出错，切换显示模式时要谨慎处理。', 'Windows 默认编码可能导致中文乱码，需要验证 UTF-8 方案。', '大量输出时需要控制 IPC 推送节奏，否则会影响渲染性能。', 'preload 只暴露白名单 API，渲染进程应关闭 nodeIntegration 并开启 contextIsolation。']:
    b(doc, x)

h(doc, '八、结论', 1)
p(doc, '该项目非常适合从 Electron + React + TypeScript 技术栈切入。建议先做 MVP：单终端 + 输入暂存区 + 指令库 + 单独模式，再逐步扩展到多终端和平铺联动模式。这样既能快速验证核心想法，也能降低一次性开发过多功能带来的复杂度。')
para = doc.add_paragraph()
para.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = para.add_run('— 文档结束 —')
font(r, size=11, color=RGBColor(170, 170, 170))

doc.save(OUT)
print(str(OUT))
