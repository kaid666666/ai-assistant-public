# AI Assistant · 多模型流式对话工作台

[![Python](https://img.shields.io/badge/Python-3.11%2B-3776AB?logo=python&logoColor=white)](https://www.python.org/)
[![Flask](https://img.shields.io/badge/Flask-3.1-000000?logo=flask&logoColor=white)](https://flask.palletsprojects.com/)
[![License](https://img.shields.io/badge/License-MIT-2f6b49.svg)](LICENSE)

[**一款开源的ai-assistant**](https://github.com/kaid666666/ai-assistant-public)

一个面向学习、开发与内容创作场景的开源 AI 对话产品。统一接入 **OpenAI 兼容 API、Ollama、Pollinations**，支持流式回复、多模态图片、文档/代码附件、Markdown / Mermaid / LaTeX 渲染和用户级持久化历史。

**[立即在线体验（请自行部署）](https://your-domain.example)** · [快速部署](#免费部署建议) · [参与贡献](CONTRIBUTING.md) · [隐私说明](PRIVACY.md)

> 如果这个项目对你有帮助，欢迎点一个 ⭐ Star。它会直接帮助项目被更多同学和开发者看到。

## 项目简介
这是一个基于 Flask 和 Socket.IO 的 AI 对话助手，强调低部署成本、模型自由切换和移动端体验，可作为个人 AI 工作台，也适合部署后分享给小规模团队或同学使用。

### 为什么选择它

- **Antigravity Agent 独立通道**：Google 官方渠道的 `antigravity-preview-09-2026`（支持 `models/` 前缀）在下拉框标为 **Agent**，使用原 Key 直接走 `/v1beta/interactions` 的 `agent` 字段，不再走 OpenAI 聊天端点或作为普通模型重试。支持多轮文字/图片、托管 Google 搜索/网页读取/代码执行过程及 Token 用量；不执行本机或 Render 命令，不接入账号、MCP、自定义客户端工具或持久文件环境，暂不下载云端文件。Agent自行规划，不接受普通聊天推理强度；提示词的自动联网接力不会把已选Agent偷偷换成其它模型。系统指导和压缩摘要保留为普通文本，不宣称原生系统指令优先级。

  模型设置中展示费用/数据提示：适用Google免费额度或计费规则，可能消耗大量Token/工具额度；单次50,000 Token软预算（单步可超出），最长约5分钟。每次显式传入必填`environment: "remote"`，由Google新建隔离环境并自动提供云端文件工具，不挂载本机文件/仓库/账号。使用原生后台任务支持取消；结束后先尝试销毁本轮环境，再删除Interaction记录。环境回收未确认时保留任务记录供接口持有人核查，不承诺删除平台日志或训练数据；不复用跨轮环境或其它用户任务ID，不自动继续/重试。Agent不用于后台压缩，需切回普通模型压缩历史。详情见[Agent设计与安全说明](docs/google-agent.md)。官方参考：[Antigravity Agent](https://aistudio.google.com/docs/antigravity-agent)、[云端环境](https://aistudio.google.com/docs/agent-environment)、[SSE事件](https://aistudio.google.com/docs/streaming)（2026-12-09核验）。预览期环境计算本身免费，但Token/工具并非无限免费。

  Gemini Live 如报关闭码 **1007**，新版会同时展示是 `setup` 初始化还是 `clientContent` 对话阶段，以及已隐藏凭据和 URL 的 Google 原始关闭原因。此码表示消息内容/请求无效，不能直接归因为额度不足；请依据具体原因排查。参见[WebSocket 关闭码说明](https://developer.mozilla.org/en-US/docs/Web/API/CloseEvent/code)（2026-12-09 核验）。

  **Extended Thinking 必须显式指定思考程度**：此模型不再提供“自动”，初次使用及原先未选择时默认低 `low`，已选 medium/high 保持不变。后端同时为旧客户端或内部请求补充 `thinkingLevel: LOW`，防止漏选导致初始化1007；普通 Live 和其他模型不受影响。

- **Gemini Live 文字桥接**：管理员仍使用 Google 官方 `https://generativelanguage.googleapis.com/v1beta/openai/` 地址和原 Key，勾选 `gemini-3.8-live` / `gemini-3.8-live-extended-thinking` 为对话模型即可。后端自动改走 Google 原生 `bidiGenerateContent` WSS，传递同一会话的文字、图片及系统指令，流式展示语音的文字转录，不播放/保存音频、不更换模型、不自动重试。Extended Thinking 的 low/medium/high 转为原生 `thinkingConfig.thinkingLevel`，等待 `interactionStatus=IDLE` 才结束，避免第一段语音结束就截断回答；普通 Live 不发送思考级别。请求可中止，连接在结束/错误/超时后释放。**即使只显示文字，Google 仍可能按音频输出消耗额度**；文本转录不保证代码、公式等精确排版，长篇文字建议用普通对话模型。仅适配这两个官方模型；第三方中转地址继续遵循原 OpenAI 协议，不擅自绕过中转直连 Google。搜索按钮继续使用管理员配置的搜索模型，不为 Live 添加未经配置的工具。

  Render 现有 Python Web Service + threading/Gunicorn 即可运行：这是后端向 Google 443 端口发起的出站 WSS，不需要新端口、额外服务、语音依赖或新增环境变量。`wsproto` 原本由现有 Socket.IO 依赖引入，现在作为直接依赖固定，复用现有环境；部署时沿用 `pip install -r requirements.txt`。免费实例休眠、重部署、Google 地域/账户权限及配额仍可能中断请求，不保证平台或上游永久在线。参考：[Render WebSocket](https://render.com/docs/websocket)、[Gemini Live](https://ai.google.dev/gemini-api/docs/live-api)、[Live 协议](https://ai.google.dev/api/live)（2026-12-08 核验）。

- **Google AI Studio 思考程度**：管理员使用 `https://generativelanguage.googleapis.com/v1beta/openai/` 添加接口、勾选对话模型后，用户选择对应渠道的 Gemini 思考模型时，模型右侧会显示自动 / low / medium / high 单选面板；手机端显示在模型下方。选择按渠道和模型记忆，并与输入栏推理按钮同步；自动不发送参数，其余通过 `reasoning_effort` 发送，不修改模型名、不叠加 `thinking_config`。Gemini 3 Pro 仅显示 low / high；已知图片、语音、嵌入和旧非思考模型不显示面板。兼容误填的官方 `/v1beta/openai/v1` 地址，其他中转渠道不改动。参考：[Google OpenAI 兼容文档](https://ai.google.dev/gemini-api/docs/openai)（2026-12-07 核验）。

- **接口不绑死**：支持 New API 等 OpenAI 兼容网关，也支持 Ollama 与 Pollinations。
- **真实推理强度控制**：输入栏可选择自动、低、中、高；聊天接口发送 `reasoning_effort`，Responses 搜索接口发送 `reasoning.effort`，并独立展示返回的 `reasoning_content` 与 `reasoning_tokens`。可直接用于管理后台配置的 CPA、New API、grok2api 等兼容接口；自动模式不会附加推理字段。
- **自动搜索接力与原生 X 搜索**：自动联网采用保守规则，仅识别“联网搜索……”“搜一下……”“查一下……”“帮我搜索……”等明确请求，不再按单个“搜/查”字触发；“图像查询”“检查代码”“搜索算法”、普通时效性词汇以及引用、代码块、附件里的检索字样不会单独触发。含本地资料分析语义的模糊请求保留当前模型，需要外部资料时请明确写“联网搜索”或手动开启联网按钮。符合条件时仅在本轮临时调用管理员排序第一的联网模型；界面明确展示搜索接力模型，原模型选择不会改变。搜索回复会写回同一会话，下一轮恢复原模型并携带这轮结果继续对话；如果管理员尚未配置联网模型，支持原生搜索的当前 Grok 才会回退到自身接口的 `/v1/responses` `web_search`。非 Web 路由的 Grok 还可手动使用 `x_search`，本轮也可用“不要搜”“不要查”或“不要联网”关闭自动搜索；手动开启联网/X 搜索按钮仍按用户选定的搜索模型执行。已适配 grok2api v3.1.2 的搜索完成事件、来源注解与 `server_side_tool_usage`，工具调用过程会在最终回答开始输出时统一折叠；只有上游返回真实工具调用证据时才展示答案，并在回复末尾列出去重后的安全参考链接。
- **多搜索模型**：管理员可同时勾选多个联网/X 搜索模型，勾选先后即用户端默认顺序；用户点击搜索按钮后可选择本轮模型，后台接口也可自由上下排序。
- **后台共享对话模型**：管理员可把任意后台接口模型勾选为“对话”，登录用户会在“API 配置”中直接看到对应管理员接口和模型；真实 API Key 始终留在服务端。后台模型列表支持按名称即时搜索。
- **后台配置 AI 画图**：管理员可批量勾选多个兼容接口画图模型，用户可从输入栏选择本轮模型并直接生成图片；粘贴或上传图片并输入描述时，自动通过 `/v1/images/edits` 编辑图片（需上游模型支持），没有图片则继续使用 `/v1/images/generations`。支持多张参考图，不带历史上下文；画图模式只接受图片，不接受文档或代码附件。单图按实际比例紧凑展示，多图自动排列为画廊。
- **真正可持续使用**：每位用户的会话独立保存，历史按需分页加载，图片和附件正文按需获取。
- **上下文用量可控**：优先读取 New API、CPA、OpenAI Responses 与 Ollama 返回的实测 token，用量缺失时自动回退估算；达到 255K 自动压缩，也可手动压缩。
- **流式但省流量**：WebSocket 直连，小块合并后发送，兼顾响应感和带宽成本。
- **内容渲染完整**：Markdown、代码高亮、Mermaid、LaTeX、图片粘贴，以及 PDF、Office、MATLAB/Python 等文档和代码附件。
- **移动端优先**：触屏侧边栏、可搜索模型框、软键盘视口适配、紧凑消息布局。

## 功能列表
1. **多API支持**
   - OpenAI 兼容 API（默认 api.example.com，可实时获取模型）
   - `grok-4.20-fast` 联网搜索快捷模式，以及 Grok 文本模型的原生联网/X 搜索工具
   - Ollama API
   - Pollinations文本和图像API

2. **流式输出**
   - 实时显示AI回复，提供更好的用户体验
   - 支持Markdown格式渲染
   - 支持代码高亮显示
   - 支持 Mermaid 图表与 LaTeX 公式
   - 支持中止生成、复制、重发和行内编辑历史消息；复制成功后勾选状态保持到页面刷新
   - 选中任意对话文字后可直接引用追问，并继续沿用当前会话上下文
   - 右侧轮次导航支持快速定位，并可经二次确认删除整轮提问与回复
   - 显示当前会话 token 用量并区分“实测/估算”；上下文不再按消息条数截断，达到阈值时自动压缩

3. **小红书风格知识素材生成**
   - 将知识点转化为小红书风格的内容
   - 支持多种领域：学术知识、生活技巧、科技数码等
   - 多种内容风格：详细讲解型、步骤拆解型、问答解析型等
   - 自动添加emoji、标题、小标题等小红书特色元素

4. **服务器和模型管理**
   - 服务器可用性检测
   - 模型列表获取
   - 模型可用性检测
   - 管理员可在“管理后台 → API 配置”中添加、排序多个 OpenAI 兼容接口，自动获取并搜索模型、按模型前缀分类，连续勾选多个对话/联网/X 搜索/AI 画图模型后一次性保存，无需修改代码或重新部署；勾选为“对话”的模型会按接口分组出现在用户端 API 配置中；配置 `ADMIN_API_ENCRYPTION_KEY` 后，API Key 使用 Fernet 加密保存在后端数据库，管理接口只返回掩码

5. **用户界面优化**
   - 响应式设计，支持移动设备
   - 侧边栏可折叠
   - 输入框字数限制和实时计数
   - 输入栏以四宫格“工具箱”收纳彩蛋模式、二维码和小红书素材，并提供自动、低、中、高真实推理强度选择
   - 用户登录后按人隔离保存聊天记录，支持刷新恢复和删除对话；长时间闲置、Render 休眠或短暂断网后会保留登录凭据并自动恢复，只有服务端明确返回 401 才要求重新登录
   - 支持粘贴图片并与文字一起发送
   - 支持 PDF、DOCX、PPTX、XLSX、TXT/Markdown 及常见代码文件（包括 MATLAB .m、Python .py）
   - 附件在本站后端提取文字后发送给模型，原文件不永久保存；扫描版 PDF 需先 OCR
   - 上下文达到约 255K tokens 时会在发送前或回复完成后自动生成高保真摘要，也可点击“压缩上下文”手动触发；低于约 4K tokens 或摘要未能缩小时不会替换现有上下文。自动压缩后可选择把更早内容归档为当前会话下方的独立历史会话，并从压缩节点一键跳转查看
   - 支持桌面、平板和手机端自适应布局

## 技术栈
- 前端：HTML, CSS, JavaScript
- 后端：Flask, Socket.IO, Python
- API：OpenAI API, Ollama API, Pollinations API

## 安装和运行
需要 Python 3.11 或以上；推荐使用与 Render / CI 一致的 Python 3.13。已有项目 `.venv` 时直接复用，不必重新创建。

1. 创建并启用虚拟环境（推荐）：
```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

2. 安装依赖：
```
pip install -r requirements.txt
```

3. 配置API密钥（推荐使用环境变量或本地配置文件）：

- 方式A：环境变量（Windows PowerShell 示例）
```
$env:OPENAI_API_KEY="YOUR_API_KEY"
$env:OPENAI_BASE_URL="https://api.example.com/v1"
$env:OPENAI_MODEL="gpt-5.5"
$env:FLASK_SECRET_KEY="CHANGE_ME_TO_A_RANDOM_LONG_STRING"
$env:ADMIN_USERNAMES="你的管理员用户名"
$env:ADMIN_API_ENCRYPTION_KEY="Fernet.generate_key() 生成的密钥"
$env:ALLOW_REGISTRATION="1"
$env:SOCKETIO_CORS_ALLOWED_ORIGINS="https://your-domain.example"
# 部署时推荐配置 PostgreSQL（例如 Aiven），本地不配则使用 chat_history.db
$env:DATABASE_URL="your-postgresql-connection-string"
# 可选（Pollinations）
$env:POLLINATIONS_TOKEN=""
```

- 方式B：本地配置文件
将 `config_local.py.example` 复制为 `config_local.py` 并填写（`config_local.py` 已加入 `.gitignore`，不要提交密钥）。

> 如果你曾经把密钥提交到 Git 历史里，请立即作废/轮换密钥。

4. 运行应用：
```
python app_tecent.py
```

5. 访问应用：
在浏览器中打开 http://127.0.0.1:5000

可选：安装 `eventlet` 可提升 Socket.IO 性能（若安装失败可忽略，程序会回退到 threading 模式）：
```
pip install eventlet
```

## Windows 桌面版（无需手动打开浏览器）

桌面版在后台仅监听本机地址，并使用原有界面打开原生窗口；线上 Render 部署和浏览器调试方式不受影响。首次构建时执行：

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements-desktop.txt
.\build_desktop.ps1
```

完成后直接双击 `desktop-dist\AI Assistant\AI Assistant.exe`。用户对话、本地模型缓存和窗口浏览数据保存到 `%LOCALAPPDATA%\AI Assistant`；Windows 需要 Microsoft Edge WebView2 Runtime（多数 Windows 10/11 设备已自带）。

## 使用说明
1. 选择API类型和相应选项
2. 在输入框中输入问题
3. 可通过“添加附件”同时上传图片、文档或代码文件
4. 点击发送按钮或按Enter键发送
5. 查看AI回复

API 选择：
- OpenAI 兼容 API：需要 `OPENAI_API_KEY`，默认接口为 环境变量 `OPENAI_BASE_URL`（聊天请求实际走 `/chat/completions`）；选择该类型后会自动获取最新模型。
- 推理等级：选择 OpenAI 兼容 API 后，可在输入栏“推理”按钮中选择自动、低、中、高。普通聊天使用标准 `reasoning_effort` 字段，原生搜索的 Responses 请求使用 `reasoning.effort`；自动模式不发送额外字段，适合不支持推理参数的上游。CPA/New API 可直接使用该字段；CPA 的 `grok-4.5(high)` 和 grok2api 开启 `allowModelAliases` 后提供的 `grok-4.5-high` 等模型别名也会原样保留兼容。
- 工具过程：通过 grok2api Responses 接口执行联网搜索或 X 搜索时，回复区会实时展示工具名称、搜索词及进行中/已完成/失败状态；短暂断线恢复后也会补回当前工具状态。
- Ollama：选择该类型后会并发检测服务器和模型，并在下拉框中展示可用项。
- Pollinations 文本/图像：可直接使用；如需 token，配置 `POLLINATIONS_TOKEN`。
- 后台 AI 画图：管理员添加兼容接口并刷新模型后，可批量勾选多个模型的“画图”角色并统一保存；用户点击输入栏“AI 画图”后选择本轮模型，并可单次生成 1 至 4 张。服务端调用 `POST <Base URL>/images/generations`，发送 `model`、`prompt`、`aspect_ratio`、`resolution`、`n=1..4`、`response_format=b64_json` 和 `stream=false`。画图请求始终只使用当前输入的描述，不发送该会话的历史消息或追问引用；上游返回可重试的 502/503/504 时会给出简洁的等待与重新生成提示，无需新建会话。生成图默认按屏幕高度缩略展示，多张图会在同一响应区按可用宽度自动排满后换行，点击图片可查看完整原图。单张返回图片最大 8 MB，API Key 不会下发给普通用户。

## 免费部署建议

- 代码放 GitHub，Render 免费 Web Service 运行本项目。
- 数据库用 Aiven 免费 PostgreSQL，把连接串填到 Render 环境变量 `DATABASE_URL`。
- 每个同学在网页左侧用“用户名 + PIN”注册/登录；后端用数据库按用户隔离保存 `chats` / `messages`，刷新页面会恢复自己的历史。
- 本地开发可以不配置 `DATABASE_URL`，程序会使用 `.gitignore` 中排除的 `chat_history.db`。

仓库已提供 [`render.yaml`](render.yaml)。在 Render 中创建 Blueprint 并连接本仓库后，至少补充 `DATABASE_URL` 和 `OPENAI_API_KEY`；如启用下述数据库心跳，再增加 `DB_HEARTBEAT_TOKEN`。这些值都只放在部署平台，不要提交到仓库。

Render 建议配置：

- Build Command：
```
pip install -r requirements.txt
```

- Start Command：
```
gunicorn --bind 0.0.0.0:$PORT -w 1 --threads 100 app_tecent:app
```

- Health Check Path：`/healthz`

- 环境变量至少配置：
```
HOST=0.0.0.0
FLASK_DEBUG=0
SOCKETIO_ASYNC_MODE=threading
SOCKETIO_CORS_ALLOWED_ORIGINS=https://你的域名
SOCKETIO_MAX_BUFFER_BYTES=12000000
SOCKETIO_PING_TIMEOUT=30
ALLOW_PRIVATE_API_URLS=0
FLASK_SECRET_KEY=一串很长的随机字符串
ADMIN_USERNAMES=你的管理员用户名
ALLOW_REGISTRATION=1
DATABASE_URL=your-postgresql-connection-string
DB_HEARTBEAT_TOKEN=另一串独立的随机长密钥
OPENAI_API_KEY=你的key
OPENAI_BASE_URL=https://api.example.com/v1
OPENAI_MODEL=gpt-5.5
```

说明：本地调试仍使用 `python app_tecent.py`；Render 使用 Gunicorn 生产服务器后，不再使用 Flask 自带开发服务器。

### Aiven 免费 PostgreSQL 心跳

`POST /internal/db-heartbeat` 是独立于 `/healthz` 的数据库心跳接口：仅在 `DB_HEARTBEAT_TOKEN` 配置正确且当前确实使用 PostgreSQL 时，更新 `app_settings.database_heartbeat`；不会不断新增记录。请求必须携带：

```http
Authorization: Bearer 你的DB_HEARTBEAT_TOKEN
```

建议在 Cloudflare Workers 中创建带 `scheduled()` 处理器的 Worker，把相同密钥保存为 Secret，并用 Cron 表达式 `17 */6 * * *` 每 6 小时向 `https://你的域名/internal/db-heartbeat` 发送一次 POST。可先手动验证：

```powershell
Invoke-RestMethod -Method Post -Uri "https://你的域名/internal/db-heartbeat" -Headers @{ Authorization = "Bearer 你的DB_HEARTBEAT_TOKEN" }
```

正常返回 `{"ok":true,"storage":"postgresql"}`；401 表示密钥不一致，503 表示心跳未配置、当前不是 PostgreSQL 或数据库暂不可达。此心跳只能降低免费服务被判定闲置的概率，不能替代 Aiven 的付费可用性保证。

管理员功能通过数据库中的 `users.is_admin` 角色控制，不再在每次鉴权时只比较用户名。`ADMIN_USERNAMES` 仅用于把已有同名账户或首次注册的同名账户初始化为管理员；多个名称可用英文逗号分隔。管理员账户不能在网页中自助删除，也不能被其他管理员删除。管理员可在“用户管理”中随时开启或暂停新用户注册（`ALLOW_REGISTRATION` 仅设置数据库尚未保存开关时的初始默认值），查看每位用户的对话、搜索、画图、压缩调用次数及输入/输出/缓存/推理 Token；大数字会以万/亿紧凑显示，悬停可看精确值。还可封禁、解除封禁、强制退出或永久删除普通用户。封禁会立即撤销该用户全部登录会话；PostgreSQL 用量计数使用 `BIGINT`，可长期累计。

生产部署应设置独立的 `ADMIN_API_ENCRYPTION_KEY`。应用启动时会自动把管理员后台已有的明文 API Key 迁移为 Fernet 密文，以后仅在服务器内存中临时解密调用；密钥必须是 URL-safe base64 编码的 32 字节 Fernet 密钥。请同时保存在 Render 环境变量和密码管理器中，不要提交 GitHub，也不要在未完成密钥轮换迁移前直接更换或删除，否则已有接口配置将无法解密并使健康检查失败。可用以下命令生成：

```powershell
python -c "import base64,secrets; print(base64.urlsafe_b64encode(secrets.token_bytes(32)).decode())"
```

前端 Socket.IO 会优先完成兼容性更高的连接协商并持续自动重连；服务端心跳容忍时间为 30 秒。生成期间发生短暂断线时，服务端会临时保留当前回复，重连后补发已生成内容并继续推送，避免瞬时网络波动直接把回复改成“连接失败”。
模型流式文本在后端按 100ms 或累计 32 个字符合并发送；思考内容与正式回答分别合并，结束和异常时会立即发送剩余内容。

Socket.IO 默认只接受约 1 MB 的单条消息，而图文混合请求可能超过该值。项目将上限显式设为 12 MB，并在业务层继续限制单图和总图像传输大小；图片与普通文件均不限制附件数量，单次消息合计最多 5 GB。普通文件通过受登录保护的 HTTP 接口逐个上传，单文件最多 30 MB，提取文字总量最多 80,000 字。原文件不永久保存，历史接口默认省略附件正文，仅在编辑或重发时按需加载；如自行调整，请同时考虑上下文、内存与 DoS 风险。

生产环境默认限制 Socket.IO 为同源连接；公网部署应把 `SOCKETIO_CORS_ALLOWED_ORIGINS` 设置为完整 HTTPS 来源（本站为 `https://your-domain.example`），更换自定义域名时同步修改。登录接口会按“来源地址 + 用户名”限制连续失败次数，并返回基础浏览器安全响应头。

普通对话、OpenAI/Pollinations 模型目录、Pollinations 生成和小红书素材等会调用服务器端接口的 Socket.IO 事件均要求有效登录令牌；未登录客户端不能通过绕过页面直接消耗服务器 API Key。页面使用 nonce CSP 并移除内联 JavaScript 事件处理器，服务器密钥不会下发到普通用户前端。新注册 PIN 至少 6 位；升级前已有的短 PIN 仍可登录，建议后续迁移为更强凭据。

安全响应头默认关闭摄像头、麦克风和定位权限。

为避免公开部署实例被自定义 API 地址利用进行 SSRF，默认拒绝 localhost、内网、链路本地和保留地址。仅在完全可信的本地环境确有需要时，才设置 `ALLOW_PRIVATE_API_URLS=1`。

### 安全依赖升级与 Render 重部署

2026-10-23 已针对已知公告更新 Flask、Werkzeug、Socket.IO 底层、HTTP/TLS 依赖和 PDF/图片解析器，并固定这些依赖的已核验版本。Flask-SocketIO 同步更新至 5.6.1，以兼容 Flask 3.1.3 的会话上下文变更。前端 DOMPurify 更新至 3.4.17，使用 SRI 校验 CDN 脚本；不要恢复旧版净化器或绕过 HTML 清洗。

仓库 `.python-version` 指定 `3.13`，Render 在构建时选用该分支最新补丁版本，CI 同步验证 Python 3.13。若 Render 已设置 `PYTHON_VERSION`，它会优先于此文件；请检查该变量是否仍固定在旧补丁版本，必要时移除该变量，让仓库文件生效。已运行的实例不会仅因文件修改就自动更换运行时，必须成功重新部署。

此次更新不迁移数据库，不删除会话，也不要求更换 `DATABASE_URL`、`FLASK_SECRET_KEY`、`ADMIN_API_ENCRYPTION_KEY` 或心跳密钥。GitHub 推送后检查 Render 构建和健康检查；若未开启自动部署，手动部署最新提交。平台环境、Aiven 服务端和线上实际安装版本仍需从各平台控制台核对，依赖公告核验不代表完整安全审计。

参考：[Flask 会话缓存公告](https://github.com/pallets/flask/security/advisories/GHSA-68rp-wp8r-4726)、[DOMPurify 安全公告](https://github.com/cure53/DOMPurify/security/advisories)、[PyPI 版本漏洞数据](https://docs.pypi.org/api/json/)、[Render Python 版本配置](https://render.com/docs/python-version)。

## 验证清单
- 侧边栏放大镜（或 Ctrl / ⌘ + K）打开历史搜索；按标题及聊天正文检索当前账号全部已保存、未删除的会话，包含未加载的旧消息。支持中文、字面关键词、匹配片段高亮、分页、键盘选择和移动端滚动；图片二进制和附件正文不在检索范围。不会调用模型或返回整段历史。
- 启动后首页可打开。
- `/healthz` 返回 `200` 且 `ok: true`。
- 普通聊天可流式输出。
- Pollinations 文本和图像能返回结果。
- Ollama 服务器检测、模型检测、模型可用性检测可完成。
- 断开连接或接口失败时，页面不会一直停留在“正在生成”状态。
- 注册/登录后新建对话、发送消息、刷新页面，历史对话仍在；删除对话后刷新不再出现。

## 注意事项
- 需要有效的API密钥才能使用相应的API服务
- Ollama API需要本地或远程Ollama服务器支持
- 聊天记录已持久化保存；生产部署请配置 `DATABASE_URL`。

## 开源与贡献

- 提交代码前请阅读 [CONTRIBUTING.md](CONTRIBUTING.md)。
- 安全问题请按 [SECURITY.md](SECURITY.md) 私下报告，不要直接公开敏感漏洞。
- 数据保存与自定义 API 凭据处理方式见 [PRIVACY.md](PRIVACY.md)。
- 本项目采用 [MIT License](LICENSE)。
