"""Request-scoped Google managed Agent interactions (never execute tools locally)."""
import base64
import json
import re
import threading
import time
from urllib.parse import quote, urlsplit

import requests
from gemini_live import safe_live_error

AGENT = "antigravity-preview-09-2026"
ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/interactions"
ENV_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/environments"
TOKEN_BUDGET = 50_000
TOOLS = ("code_execution", "google_search", "url_context")


def is_google_agent(base_url, model):
    parsed = urlsplit(base_url or "")
    return (parsed.scheme == "https" and parsed.hostname == "generativelanguage.googleapis.com"
            and parsed.port in (None, 443) and not parsed.username and not parsed.password
            and parsed.path.rstrip("/") in {"/v1beta/openai", "/v1beta/openai/v1"}
            and str(model or "").removeprefix("models/") == AGENT)


def agent_payload(messages):
    steps = []
    for message in messages:
        role = message.get("role")
        if role not in {"user", "assistant"}:
            raise ValueError("Agent 指导应先转换为普通用户文本")
        content = message.get("content")
        blocks = []
        for part in ([{"type": "text", "text": content}] if isinstance(content, str) else content or []):
            if part.get("type") == "text" and isinstance(part.get("text"), str):
                blocks.append({"type": "text", "text": part["text"]})
            elif part.get("type") == "image_url":
                image = part.get("image_url") or {}
                match = re.fullmatch(r"data:(image/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)", image.get("url", ""))
                if not match:
                    raise ValueError("Agent 仅接受已上传的 PNG/JPEG/WebP 图片，不代取外部图片")
                try:
                    base64.b64decode(match[2], validate=True)
                except ValueError:
                    raise ValueError("Agent 图片编码无效") from None
                blocks.append({"type": "image", "mime_type": match[1], "data": match[2]})
            else:
                raise ValueError("Agent 当前仅支持文字、已提取文字的附件及图片")
        steps.append({"type": "model_output" if role == "assistant" else "user_input", "content": blocks})
    if not steps or steps[-1]["type"] != "user_input":
        raise ValueError("Agent 请求必须以用户输入结束")
    body = {"agent": AGENT, "input": steps, "environment": "remote", "stream": True, "background": True, "store": True,
            "agent_config": {"type": "antigravity", "max_total_tokens": str(TOKEN_BUDGET)},
            "tools": [{"type": name} for name in TOOLS]}
    if len(json.dumps(body, ensure_ascii=False).encode("utf-8")) > 12_000_000:
        raise ValueError("Agent 本次上下文和图片过大，请先切换普通模型压缩上下文")
    # Always request a fresh Google environment; never mount/reuse local files or credentials.
    return body


def sse_packets(response):
    data = []
    size = 0
    name = ""
    for raw in response.iter_lines(chunk_size=64, decode_unicode=True):
        line = raw.decode("utf-8") if isinstance(raw, bytes) else raw
        if line.startswith("event:"):
            name = line[6:].strip()
        elif line.startswith("data:"):
            value = line[5:].lstrip()
            size += len(value)
            if size > 4_000_000:
                raise RuntimeError("Agent 单个事件过大，已停止接收")
            data.append(value)
        elif not line and data:
            value = "\n".join(data)
            if value == "[DONE]":
                return
            packet = json.loads(value)
            if not isinstance(packet, dict):
                raise RuntimeError("Agent 返回无效事件")
            packet.setdefault("event_type", name)
            yield packet
            data, size, name = [], 0, ""
    if data:
        value = "\n".join(data)
        if value != "[DONE]":
            packet = json.loads(value)
            if not isinstance(packet, dict):
                raise RuntimeError("Agent 返回无效事件")
            packet.setdefault("event_type", name)
            yield packet


class AgentRun:
    def __init__(self, key, notify=None):
        self.headers = {"x-goog-api-key": key, "Content-Type": "application/json", "Accept": "text/event-stream"}
        self.key = key
        self.id = ""
        self.environment_id = ""
        self.requested = False
        self.terminal = False
        self.cancel_attempted = False
        self.cancel_confirmed = False
        self.warned = set()
        self.lock = threading.RLock()
        self.notify = notify or (lambda message: None)

    def warning(self, message):
        with self.lock:
            if message in self.warned:
                return
            self.warned.add(message)
        self.notify(message)

    def created(self, interaction_id):
        if not isinstance(interaction_id, str) or not re.fullmatch(r"[A-Za-z0-9_-]{1,512}", interaction_id):
            raise RuntimeError("Agent 返回无效任务 ID，无法安全管理任务")
        with self.lock:
            if self.id and self.id != interaction_id:
                raise RuntimeError("Agent 流中任务 ID 意外变化")
            self.id = interaction_id
            requested = self.requested
        if requested:
            self.cancel()

    def cancel(self):
        with self.lock:
            self.requested = True
            if self.terminal or not self.id:
                return True
            if self.cancel_attempted:
                return self.cancel_confirmed
            self.cancel_attempted = True
            try:
                response = requests.post(ENDPOINT + "/" + quote(self.id, safe="") + "/cancel",
                                         headers=dict(self.headers, Accept="application/json"), timeout=(5, 5), allow_redirects=False)
                try:
                    self.cancel_confirmed = response.ok and response.json().get("status") == "cancelled"
                finally:
                    response.close()
            except Exception:
                self.cancel_confirmed = False
            if not self.cancel_confirmed:
                self.warning("Agent 上游取消未确认，任务可能继续消耗额度，请由接口持有人检查 AI Studio 任务记录。")
            return self.cancel_confirmed

    def observe_environment(self, environment_id):
        if not environment_id:
            return
        if not isinstance(environment_id, str) or not re.fullmatch(r"[A-Za-z0-9_-]{1,512}", environment_id):
            raise RuntimeError("Agent 返回无效环境 ID，无法安全回收环境")
        with self.lock:
            if self.environment_id and self.environment_id != environment_id:
                raise RuntimeError("Agent 流中环境 ID 意外变化，已停止任务")
            self.environment_id = environment_id

    def discover_environment(self):
        response = None
        try:
            response = requests.get(ENDPOINT + "/" + quote(self.id, safe=""),
                                    headers=dict(self.headers, Accept="application/json"),
                                    stream=True, timeout=(5, 5), allow_redirects=False)
            if not response.ok:
                return
            data = bytearray()
            for chunk in response.iter_content(chunk_size=64 * 1024):
                data.extend(chunk)
                if len(data) > 4_000_000:
                    return
            resource = json.loads(data)
            if isinstance(resource, dict) and resource.get("id", self.id) == self.id:
                self.observe_environment(resource.get("environment_id"))
        except Exception:
            return
        finally:
            if response is not None:
                response.close()

    def delete_resource(self, url):
        response = None
        try:
            response = requests.delete(url, headers=dict(self.headers, Accept="application/json"),
                                       timeout=(5, 5), allow_redirects=False)
            return response.ok or response.status_code == 404
        except Exception:
            return False
        finally:
            if response is not None:
                response.close()

    def cleanup(self):
        if self.id and not self.terminal:
            self.cancel()
        if self.id and (self.terminal or self.cancel_confirmed):
            if not self.environment_id:
                self.discover_environment()
            if not self.environment_id:
                self.warning("Agent 未返回可验证的环境 ID，未删除云端任务记录；请接口持有人检查并回收本次环境。")
                return
            if not self.delete_resource(ENV_ENDPOINT + "/" + quote(self.environment_id, safe="")):
                self.warning("Agent 云端环境回收未确认，已保留任务记录；请接口持有人在 AI Studio 检查环境。")
                return
            if not self.delete_resource(ENDPOINT + "/" + quote(self.id, safe="")):
                self.warning("Agent 环境已回收，但临时交互记录删除未确认，请按需在 AI Studio 管理记录。")


def _usage(value):
    if not isinstance(value, dict) or "total_tokens" not in value:
        return None
    return {"prompt_tokens": value.get("total_input_tokens", 0),
            "completion_tokens": value.get("total_output_tokens", 0), "total_tokens": value["total_tokens"],
            "cached_tokens": value.get("total_cached_tokens", 0), "reasoning_tokens": value.get("total_thought_tokens", 0)}


def agent_stream_events(messages, key, cancelled=None, register_cancel=None, notify=None):
    body = agent_payload(messages)
    cancelled = cancelled or (lambda: False)
    run = AgentRun(key, notify)
    if register_cancel:
        register_cancel(run.cancel)
    response = None
    state = {}
    tool_map = {}
    completed = False
    deadline = time.monotonic() + 300
    sent_text = 0
    started = False
    labels = {"google_search": "Google 搜索", "code_execution": "云端代码执行", "url_context": "网页读取"}
    try:
        if cancelled() or run.requested:
            return
        started = True
        response = requests.post(ENDPOINT, headers=run.headers, json=body, stream=True,
                                 timeout=(10, 30), allow_redirects=False)
        response.encoding = "utf-8"
        if not response.ok:
            started = False
            try:
                error = response.json()
                error = error[0] if isinstance(error, list) and error else error
                error = error.get("error", error) if isinstance(error, dict) else {}
                message = error.get("message", "请求被拒绝") if isinstance(error, dict) else "请求被拒绝"
            except Exception:
                message = "请求被拒绝"
            raise RuntimeError(f"Agent Interactions API {response.status_code}：" + safe_live_error(message, key))
        count = 0
        for packet in sse_packets(response):
            count += 1
            if count > 20_000:
                raise RuntimeError("Agent 事件过多，已停止任务")
            interaction = packet.get("interaction") or {}
            event = packet.get("event_type")
            if event == "interaction.completed" and interaction.get("status") in {
                "completed", "failed", "cancelled", "incomplete", "requires_action"
            }:
                run.terminal = True
            if interaction.get("id"):
                run.created(interaction["id"])
            run.observe_environment(interaction.get("environment_id") or packet.get("environment_id"))
            if cancelled() or run.requested:
                run.cancel()
                return
            if time.monotonic() >= deadline:
                raise RuntimeError("Agent 已达到本次 5 分钟任务时限，已请求停止")
            if event == "error" or packet.get("error"):
                error = packet.get("error") or {}
                raise RuntimeError("Agent：" + safe_live_error(error.get("message", "上游任务失败"), key))
            index = packet.get("index")
            if event == "step.start":
                step = packet.get("step") or {}
                step_type = step.get("type", "")
                # Do not retain tool result blobs, code, or thought signatures.
                state[index] = {"type": step_type}
                if (step_type.endswith("_call") and step_type[:-5] in labels) or step_type == "function_call":
                    kind = step_type[:-5]
                    ident = str(step.get("id") or f"step-{index}")[:128]
                    state[index]["tool_id"] = ident
                    label = labels.get(kind) or ("云端工具 · " + str(step.get("name") or "文件操作")[:80])
                    tool_map[ident] = {"id": "agent-" + ident, "type": step_type, "name": label,
                                       "status": "in_progress", "detail": "等待 Google 云端工具结果；本站不执行客户端函数"}
                    yield {"type": "tool", "tool": dict(tool_map[ident])}
                elif step_type.endswith("_result"):
                    ident = str(step.get("call_id") or "")
                    state[index]["tool_id"] = ident
                    if ident in tool_map:
                        tool_map[ident]["status"] = "failed" if step.get("is_error") else "completed"
                        yield {"type": "tool", "tool": dict(tool_map[ident])}
            elif event == "step.delta":
                delta = packet.get("delta") or {}
                step = state.get(index, {})
                if step.get("type") == "model_output" and delta.get("type") == "text":
                    text = delta.get("text")
                    if isinstance(text, str) and text:
                        sent_text += len(text)
                        if sent_text > 1_000_000:
                            raise RuntimeError("Agent 文字输出过长，已停止任务")
                        yield {"type": "content", "content": text}
                elif step.get("type", "").endswith("_result") and delta.get("is_error"):
                    tool = tool_map.get(step.get("tool_id"))
                    if tool:
                        tool["status"] = "failed"
                        yield {"type": "tool", "tool": dict(tool)}
            elif event == "step.stop":
                usage = _usage(packet.get("usage"))
                if usage:
                    yield {"type": "usage", "usage": usage}
            if event == "interaction.completed":
                status = interaction.get("status")
                run.terminal = status in {"completed", "failed", "cancelled", "incomplete", "requires_action"}
                usage = _usage(interaction.get("usage"))
                if usage:
                    yield {"type": "usage", "usage": usage}
                if status == "requires_action":
                    raise RuntimeError("Agent 请求客户端工具，但本站未授权执行；本次任务已停止")
                if status not in {"completed", "incomplete"}:
                    raise RuntimeError("Agent 任务未完成：" + safe_live_error(status or "未知状态", key))
                for tool in tool_map.values():
                    if tool["status"] == "in_progress":
                        tool["status"] = "failed"
                        tool["detail"] = "任务结束，但上游未确认该工具执行结果"
                        yield {"type": "tool", "tool": dict(tool)}
                if status == "incomplete":
                    yield {"type": "content", "content": "\n\n> Agent 已达到本次任务预算，结果可能未完成；如需继续，请主动发送下一条消息。"}
                elif not sent_text:
                    yield {"type": "content", "content": "Agent 任务已结束，但未返回文字结果。此版不下载云端文件，请让 Agent 直接给出文字答案。"}
                completed = True
                break
        if not completed and not (cancelled() or run.requested):
            raise RuntimeError("Agent 连接在完成事件前中断；已请求停止，未自动重试")
    except requests.RequestException:
        raise RuntimeError("Agent 网络请求失败或超时；已请求停止，未自动重试") from None
    finally:
        if response is not None:
            response.close()
        run.cleanup()
        if started and not run.id:
            run.warning("Agent 未返回任务 ID，无法确认上游状态，请由接口持有人检查 AI Studio 任务记录。")
        if register_cancel:
            register_cancel(None)
