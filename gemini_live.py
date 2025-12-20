"""Server-side Gemini Live bridge: text/image context in, speech transcript out.

Audio is consumed but never retained or forwarded to the browser. No model
substitution, retries or client-visible API credentials are used.
"""
import base64
from contextlib import contextmanager
import json
import re
import socket
import ssl
import time
from urllib.parse import quote, urlsplit

import certifi
from wsproto import ConnectionType, WSConnection
from wsproto.events import AcceptConnection, BytesMessage, CloseConnection, Ping, RejectConnection, Request, TextMessage
from wsproto.utilities import RemoteProtocolError

HOST = "generativelanguage.googleapis.com"
LIVE_MODELS = {"gemini-3.8-live", "gemini-3.8-live-extended-thinking"}
MAX_MESSAGE_BYTES = 4 * 1024 * 1024
MAX_REQUEST_BYTES = 12 * 1024 * 1024
MAX_TEXT_CHARS = 1_000_000


def safe_live_error(value, api_key=""):
    """Keep upstream diagnostics useful without exposing credentials or URLs."""
    text = str(value or "")
    if api_key:
        for secret in (api_key, quote(api_key, safe="")):
            text = text.replace(secret, "[已隐藏]")
    text = re.sub(r"(?:https?|wss?)://[^\s<>\"']+", "[地址已隐藏]", text, flags=re.I)
    text = re.sub(r"(?i)\bbearer\s+[A-Za-z0-9._~+/=-]+", "Bearer [凭据已隐藏]", text)
    text = re.sub(r"(?i)\b(?:key|api[-_ ]?key|access[-_ ]?token|authorization)[\"']?\s*[:=]\s*[\"']?[^\s,;\"']+",
                  "[凭据已隐藏]", text)
    text = re.sub(r"\b(?:AIza[\w-]{20,}|sk-[\w-]{20,}|gh[pousr]_[\w-]{20,})", "[凭据已隐藏]", text)
    return re.sub(r"[\x00-\x1f\x7f]+", " ", text).strip()[:600]


def is_google_live(base_url, model):
    parsed = urlsplit(base_url or "")
    return (parsed.scheme == "https" and parsed.hostname == HOST
            and parsed.port in (None, 443) and not parsed.username and not parsed.password
            and parsed.path.rstrip("/") in {"/v1beta/openai", "/v1beta/openai/v1"}
            and str(model or "").removeprefix("models/") in LIVE_MODELS)


def live_request(messages, model, effort=""):
    name = model.removeprefix("models/")
    if name not in LIVE_MODELS:
        raise ValueError("不支持此 Gemini Live 模型")
    # Extended Thinking requires an explicit level, including for old clients
    # and internal context-compression calls that do not send reasoning_effort.
    if name == "gemini-3.8-live-extended-thinking" and not effort:
        effort = "low"
    if effort and (name != "gemini-3.8-live-extended-thinking" or effort not in {"low", "medium", "high"}):
        raise ValueError("当前 Live 模型不支持此思考程度，请选择自动或支持的档位")
    system = []
    turns = []
    for message in messages:
        role = message.get("role")
        content = message.get("content")
        if role == "system" and isinstance(content, str):
            system.append(content)
            continue
        if role not in {"user", "assistant"}:
            raise ValueError("Gemini Live 暂不支持此历史消息类型")
        parts = []
        for part in ([{"type": "text", "text": content}] if isinstance(content, str) else content or []):
            if part.get("type") == "text" and isinstance(part.get("text"), str):
                if part["text"]:
                    parts.append({"text": part["text"]})
            elif part.get("type") == "image_url":
                image = part.get("image_url") or {}
                url = image.get("url", "") if isinstance(image, dict) else ""
                match = re.fullmatch(r"data:(image/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)", url)
                if not match:
                    raise ValueError("Gemini Live 仅接受已上传的 PNG/JPEG/WebP 图片，不会代取外部图片地址")
                try:
                    base64.b64decode(match[2], validate=True)
                except ValueError:
                    raise ValueError("Gemini Live 输入图片编码无效") from None
                parts.append({"inlineData": {"mimeType": match[1], "data": match[2]}})
            else:
                raise ValueError("Gemini Live 暂不支持此附件类型，请使用文字或图片")
        if parts:
            live_role = "model" if role == "assistant" else "user"
            if turns and turns[-1]["role"] == live_role:
                turns[-1]["parts"].extend(parts)
            else:
                turns.append({"role": live_role, "parts": parts})
    if not turns or turns[-1]["role"] != "user":
        raise ValueError("Gemini Live 请求必须以用户消息结束")
    generation = {"responseModalities": ["AUDIO"]}
    if effort:
        generation["thinkingConfig"] = {"thinkingLevel": effort.upper()}
    setup = {"model": f"models/{name}", "generationConfig": generation, "outputAudioTranscription": {}}
    if system:
        setup["systemInstruction"] = {"parts": [{"text": "\n\n".join(system)}]}
    return {"setup": setup}, {"clientContent": {"turns": turns, "turnComplete": True}}


class _Cancelled(Exception):
    pass


class _LiveSocket:
    """Bounded synchronous WSS client; runs inside the existing chat worker."""
    def __init__(self, sock, api_key=""):
        self.sock = sock
        self.ws = WSConnection(ConnectionType.CLIENT)
        self.pending = iter(())
        self.fragments = []
        self.message_bytes = 0
        self.accepted = False
        self.api_key = api_key
        self.stage = "WebSocket 握手"

    def send_event(self, event):
        previous_timeout = self.sock.gettimeout()
        self.sock.settimeout(10)
        try:
            self.sock.sendall(self.ws.send(event))
        finally:
            self.sock.settimeout(previous_timeout)

    def send_json(self, value):
        text = json.dumps(value, ensure_ascii=False)
        if len(text.encode("utf-8")) > MAX_REQUEST_BYTES:
            raise ValueError("Gemini Live 本轮上下文及图片过大，请先压缩上下文或减少图片")
        if "setup" in value:
            self.stage = "会话初始化 setup（尚未提交提问）"
        elif "clientContent" in value:
            self.stage = "对话生成 clientContent（已提交提问及历史）"
        self.send_event(TextMessage(data=text))

    def receive(self, deadline, cancelled):
        while True:
            if cancelled():
                raise _Cancelled()
            if time.monotonic() >= deadline:
                raise TimeoutError("Gemini Live 等待超时，请稍后重试")
            event = next(self.pending, None)
            if event is None:
                try:
                    data = self.sock.recv(64 * 1024)
                except socket.timeout:
                    continue
                if not data:
                    raise RuntimeError("Gemini Live 连接提前断开，回复尚未完成（未自动重试）")
                self.ws.receive_data(data)
                self.pending = self.ws.events()
                continue
            if isinstance(event, AcceptConnection):
                self.accepted = True
                return None
            if isinstance(event, RejectConnection):
                raise RuntimeError(f"Gemini Live WebSocket 握手失败（HTTP {event.status_code}），请检查密钥权限及网络")
            if isinstance(event, Ping):
                self.send_event(event.response())
            elif isinstance(event, CloseConnection):
                reason = safe_live_error(event.reason, self.api_key)
                hint = (
                    "上游拒绝了请求配置或内容，不能仅凭此状态判断为额度不足"
                    if event.code == 1007 else "连接被上游关闭，请根据原始原因排查"
                )
                detail = f"；上游原因：{reason}" if reason else "；上游未提供详细原因"
                raise RuntimeError(f"Gemini Live 连接提前关闭（状态 {event.code}；阶段：{self.stage}）：{hint}{detail}（未自动重试）")
            elif isinstance(event, (TextMessage, BytesMessage)):
                data = event.data.encode("utf-8") if isinstance(event.data, str) else event.data
                self.message_bytes += len(data)
                if self.message_bytes > MAX_MESSAGE_BYTES:
                    raise ValueError("Gemini Live 单个响应包过大，已停止接收")
                self.fragments.append(data)
                if event.message_finished:
                    try:
                        value = json.loads(b"".join(self.fragments))
                    except (ValueError, UnicodeError):
                        raise RuntimeError("Gemini Live 返回了无效数据") from None
                    self.fragments.clear()
                    self.message_bytes = 0
                    if not isinstance(value, dict):
                        raise RuntimeError("Gemini Live 返回了无效消息结构")
                    return value


@contextmanager
def _connect(api_key, cancelled):
    # Fixed, validated Google TLS origin; no redirects, arbitrary hosts, or key logging.
    raw = None
    connection = None
    try:
        if cancelled():
            raise _Cancelled()
        raw = socket.create_connection((HOST, 443), timeout=10)
        context = ssl.create_default_context(cafile=certifi.where())
        raw = context.wrap_socket(raw, server_hostname=HOST)
        raw.settimeout(1)
        connection = _LiveSocket(raw, api_key)
        path = "/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=" + quote(api_key, safe="")
        connection.send_event(Request(host=HOST, target=path))
        deadline = time.monotonic() + 10
        while not connection.accepted:
            connection.receive(deadline, cancelled)
        yield connection
    finally:
        if raw is not None:
            if connection and connection.accepted:
                try:
                    connection.send_event(CloseConnection(code=1000, reason=""))
                except Exception:
                    pass
            raw.close()


def live_stream_events(messages, model, api_key, effort="", cancelled=None):
    cancelled = cancelled or (lambda: False)
    setup, content = live_request(messages, model, effort)
    deadline = time.monotonic() + 300
    transcript_seen = False
    fallback = []
    text_size = 0
    usage = None
    completed = False
    extended = model.removeprefix("models/") == "gemini-3.8-live-extended-thinking"
    try:
        with _connect(api_key, cancelled) as connection:
            connection.send_json(setup)
            ready = False
            setup_deadline = min(deadline, time.monotonic() + 20)
            while not completed:
                packet = connection.receive(deadline if ready else setup_deadline, cancelled)
                if packet is None:
                    continue
                if packet.get("error"):
                    error = packet["error"]
                    message = error.get("message", "请求被拒绝") if isinstance(error, dict) else "请求被拒绝"
                    raise RuntimeError("Gemini Live：" + safe_live_error(message, api_key))
                if "setupComplete" in packet:
                    if not ready:
                        connection.send_json(content)
                        ready = True
                    continue
                metadata = packet.get("usageMetadata")
                if isinstance(metadata, dict):
                    # Live counts are cumulative for this request-scoped session, not deltas.
                    usage = {"prompt_tokens": metadata.get("promptTokenCount", 0),
                             "completion_tokens": metadata.get("responseTokenCount", 0),
                             "total_tokens": metadata.get("totalTokenCount", 0),
                             "cached_tokens": metadata.get("cachedContentTokenCount", 0),
                             "reasoning_tokens": metadata.get("thoughtsTokenCount", 0)}
                server = packet.get("serverContent") or {}
                if not ready:
                    continue
                if server.get("interrupted"):
                    raise RuntimeError("Gemini Live 回复被上游中断，请重试")
                transcription = server.get("outputTranscription") or {}
                text = transcription.get("text")
                if isinstance(text, str) and text:
                    transcript_seen = True
                    text_size += len(text)
                    if text_size > MAX_TEXT_CHARS:
                        raise ValueError("Gemini Live 文字回复过长，已停止接收")
                    yield {"type": "content", "content": text}
                for part in (server.get("modelTurn") or {}).get("parts", []):
                    text = part.get("text")
                    if isinstance(text, str) and text:
                        text_size += len(text)
                        if text_size > MAX_TEXT_CHARS:
                            raise ValueError("Gemini Live 文字回复过长，已停止接收")
                        if part.get("thought"):
                            yield {"type": "reasoning", "content": text}
                        elif not transcript_seen:
                            fallback.append(text)
                    # Deliberately discard inlineData audio without decoding or storing it.
                if packet.get("toolCall"):
                    raise RuntimeError("Gemini Live 返回了未配置的工具调用，已停止（不执行客户端工具）")
                status = server.get("interactionStatus") or server.get("interaction_status")
                completed = status == "IDLE" or (not extended and status != "IN_PROGRESS" and server.get("turnComplete") is True)
                if packet.get("goAway") and not completed:
                    raise RuntimeError("Gemini Live 会话即将关闭，回复未完成（未自动重试）")
            if not transcript_seen:
                if fallback:
                    yield {"type": "content", "content": "".join(fallback)}
                else:
                    raise RuntimeError("Gemini Live 未返回文字转录，请确认此模型的转录权限和额度")
            if usage:
                yield {"type": "usage", "usage": usage}
    except _Cancelled:
        return
    except (OSError, RemoteProtocolError):
        raise RuntimeError("Gemini Live 网络连接失败或超时，请检查 Google API 访问及额度（未自动重试）") from None
