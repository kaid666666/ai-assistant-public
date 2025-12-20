# 参与贡献

感谢你愿意改进 AI Assistant。

## 开始之前

1. 先搜索现有 Issue，避免重复工作。
2. Bug 请附复现步骤、设备/浏览器、预期与实际结果；界面问题请附截图。
3. 新功能请先说明使用场景，优先保持项目轻量、易部署。

## 本地开发

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python app_tecent.py
```

访问 `http://127.0.0.1:5000`。密钥请放在环境变量或未跟踪的 `config_local.py`，不要提交真实凭据。

## 提交前检查

```powershell
node --check static\app.js
python test_minimalist_theme.py
python test_openai_compatible_api.py
python test_persistent_chats.py
python test_model_detection_logic.py
python test_pollinations_models.py
python test_server_addresses.py
```

- 保持 UTF-8 编码。
- 修改手机端布局时至少检查 `360×640`、`390×844` 和 `768×1024`。
- 提交信息请简洁描述行为变化。

## Pull Request

PR 请包含：改动原因、主要变化、验证方式；涉及 UI 时请提供前后截图。
