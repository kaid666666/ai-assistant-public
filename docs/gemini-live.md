# Gemini Live 文字桥接设计

## 范围与协议

仅识别 Google 官方 HTTPS 443 `/v1beta/openai`（兼容多余的 `/v1`）下的 `gemini-3.8-live` 和 `gemini-3.8-live-extended-thinking`。服务端直连固定 Google WSS 地址，保持原模型 ID。其他接口和模型沿用原 OpenAI 请求路径。

每次提问建立独立连接：TLS 校验 → WebSocket 握手 → setup → setupComplete → 发送已有系统指令、用户/助手历史及本轮文字/图片 → 接收文字转录 → 结束并关闭。无需常驻会话映射，Render 单进程 Gunicorn threading 可沿用；跨次上下文仍由现有数据库保存。Extended Thinking 依据 `interactionStatus=IDLE` 结束，不把某次 `turnComplete` 当作整次任务完成。

## 安全边界

- 认证和管理员模型选择仍由现有 Socket.IO 入口检查，前端不获得管理员 API key 或后台 URL。Live 密钥仅出现在服务端对 Google 的 TLS 握手参数，不写日志、不放进浏览器，也不跟随重定向。
- 固定目的域名、端口和路径，强制 TLS 验证；不根据模型名绕过第三方中转直连 Google。
- 用户图片仅接受已校验的 base64 PNG/JPEG/WebP，不代取任意外部图片地址，不执行客户端工具。不自动添加联网工具，不默默重试计费请求。
- 复用既有 `wsproto` 协议实现（显式固定为直接依赖），没有额外接收线程或不受限任务队列。连接/TLS/握手限时，接收轮询检查取消；setup 20 秒、单次请求 300 秒，单个消息包 4 MiB、发送包 12 MiB、文字 100 万字符上限。
- 音频包仅解析后丢弃，不解码、播放、落盘或向浏览器转发。退出、异常、取消和超时均关闭连接；不会持久化原生会话和密钥。请求结束后的 JSON 事件进入原有批量流式、Markdown 渲染、上下文用量及历史存储链路。

## 已知限制与验证

发生关闭错误时，界面显示关闭码、`setup` 初始化或 `clientContent` 对话阶段，以及脱敏后的上游关闭原因。1007 表示无效消息内容/请求，不应仅凭此码认定为密钥权限或额度不足。原始原因中的密钥、Bearer、凭据字段及 URL 在展示和日志前删除；不为了探错自动重试、换模型、改 API 版本或移除用户选择的思考参数。若 Google 只返回泛化原因，仍需要进一步对比该项目的实际响应，不能把错误展示改进当作上游拒绝原因已经修复。

2026-12-09 用户提供的上游原文已确认：Extended Thinking 缺少思考级别时在 setup 阶段关闭并返回 `Thinking level must be specified for this model.`。因此该模型的前端不提供“自动”，未选择时显示并发送 low，保留已选 medium/high；后端也对省略级别的旧客户端、刷新和内部压缩请求使用 LOW。显式不支持的档位仍报错，不静默覆盖用户选择。普通 Live 继续不发送 thinkingConfig，其他接口的“自动”逻辑不变。

Google 可能按音频输出计算额度；文字转录不是通用文本模型的等价替代，代码、公式等排版精度不保证。音频仍须从上游传到服务端，可能增加带宽和等待时间。地域、项目权限、免费配额及 Render 休眠/部署均可能导致中断。此版不提供麦克风、语音播放、原生搜索工具或音频文件上传。

`test_gemini_live.py` 包含请求转换、TLS/目标地址、真实 WebSocket 二进制分片/ping-pong、累计用量、IDLE 生命周期、取消/断开/超时/大小限制、错误脱敏、Socket.IO 鉴权和两轮历史持久化回归。上游均离线模拟，不使用真实密钥、不产生 Google 费用；Render 和用户 Google 项目的端到端调用仍需上线后验证。
