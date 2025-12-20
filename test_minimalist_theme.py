from pathlib import Path


def demo():
    html = Path("templates/index.html").read_text(encoding="utf-8")
    style_css = Path("static/style.css").read_text(encoding="utf-8")
    css = Path("static/minimalist.css").read_text(encoding="utf-8")
    app_js = Path("static/app.js").read_text(encoding="utf-8")
    source = html + "\n" + app_js
    render_blueprint = Path("render.yaml").read_text(encoding="utf-8")
    env_example = Path(".env.example").read_text(encoding="utf-8")
    prompt = Path("system_prompt.txt").read_text(encoding="utf-8")
    backend = Path("app_tecent.py").read_text(encoding="utf-8")
    requirements = Path("requirements.txt").read_text(encoding="utf-8").splitlines()
    for secure_pin in (
        "flask==3.1.3", "Werkzeug==3.1.9", "flask-socketio==5.6.1", "python-socketio==5.16.2",
        "python-engineio==4.13.2", "requests==2.33.0", "urllib3==2.8.0",
        "certifi==2026.10.19", "idna==3.15", "pypdf==6.21.1", "Pillow==13.0.0",
    ):
        assert secure_pin in requirements
    assert "/dompurify/3.4.17/purify.min.js" in html
    assert 'integrity="sha384-P0JNneQf81HOl9VwNXK76cQ9VMD6Nfsnepxb0cCOg8+UzEdzgPHAPV4wVQrvYQSx" crossorigin="anonymous"' in html
    assert Path(".python-version").read_text(encoding="utf-8").strip() == "3.13"
    assert "minimalist.css" in source
    assert "button:hover {\n    transform: translateY(-2px);\n    box-shadow: none;\n}" in style_css
    assert "color: transparent;\n    animation: gradientText" not in style_css
    assert ".assistant-content h1," in css
    assert "-webkit-text-fill-color: currentColor;" in css
    assert ".assistant-section-body h1" in css
    assert "app.js" in html
    assert "window.APP_BOOTSTRAP" in html
    assert "onclick=" not in html and "onsubmit=" not in html
    assert html.count('nonce="{{ csp_nonce }}"') == 3
    assert "Content-Security-Policy" in Path("app_tecent.py").read_text(encoding="utf-8")
    assert "data-tab-target" in source and "addEventListener('submit'" in app_js
    assert "get_openai_models', { ...openAIRequestProfile(), auth_token: authToken }" in app_js
    assert "get_pollinations_models', { auth_token: authToken }" in app_js
    assert "appBootstrap.server_models" in app_js
    assert "transports: ['websocket']" not in app_js
    assert "reconnectionAttempts: Infinity" in app_js
    assert "timeout: 15000" in app_js
    assert "function beginResponseRecovery()" in app_js
    assert "socket.emit('resume_response'" in app_js
    assert "socket.on('response_resumed'" in app_js
    assert "data?.snapshot === true" in app_js
    assert ".assistant-message.connection-recovering::after" in css
    assert "{{ server_models" not in app_js
    assert "v=static_version" in html
    assert html.index("</style>") < html.index("minimalist.css")
    for token in ["--ui-bg", ".sidebar", ".chat-container", ".user-message", ".assistant-message", ".loading-message", "assistant-loading-spin", ".main-content-expanded"]:
        assert token in css
    assert ".chat-container {\n    width: 100%;" in css
    assert "max-width: none;" in css
    assert "margin: 0;" in css
    assert ".main-content {\n    margin-left: 280px;\n    padding: 0;" in css
    assert 'id="sidebar-toggle"' in source and 'aria-expanded="true"' in source
    sidebar_js = Path("static/sidebar.js").read_text(encoding="utf-8")
    assert "filename='sidebar.js'" in html and "window.initialLoad" not in app_js
    assert "matchMedia('(max-width: 768px)')" in sidebar_js
    assert "sidebar.inert" in sidebar_js and 'aria-controls="chat-sidebar"' in html
    assert "sidebar.inert = mobile.matches && !drawer" in sidebar_js
    assert '<svg class="sidebar-toggle-icon" aria-hidden="true" viewBox="0 0 20 20" focusable="false">' in source
    assert '<path d="M12.5 4.5 7 10l5.5 5.5"></path>' in source
    assert "width: 14px;\n    height: 14px;\n    flex: 0 0 14px;" in css
    assert ".sidebar-toggle.collapsed .sidebar-toggle-icon {\n    transform: rotate(180deg);" in css
    assert ".sidebar-toggle {\n    left: 280px;" in css
    assert "top: 50%;" in css
    assert "border-radius: 0 12px 12px 0;" in css
    assert ".sidebar-toggle.collapsed {\n    left: 0;" in css
    assert ".sr-only" in Path("static/style.css").read_text(encoding="utf-8")
    assert "position: relative;" in css
    assert "bottom: auto;" in css
    assert "flex-shrink: 0;" in css
    assert 'id="input-resize-handle"' in source
    assert "initInputResizeHandle" in source
    assert "setInputHeight" in source
    assert "#user-input:hover," in css and "#user-input:focus {" in css
    assert "border: 0;" in css and "box-shadow: none;" in css
    assert "pointerdown" in source
    assert "input-resizing" in css
    assert "cursor: ns-resize;" in css
    assert "resize: none;" in css
    assert "initSearchableSelects" in source
    assert "select.id === 'api-type' || select.dataset.nativeSelect === 'true'" in source
    assert 'class="api-type-native-select"' in source
    assert "searchableSelects" in source
    assert "searchable-select-input" in css
    assert "searchable-select-options" in css
    assert "Mobile layout v2: compact, aligned, and overlay-safe" in css
    assert "height: 100dvh;" in css
    assert "width: min(86vw, 320px);" in css
    assert "bottom: calc(10px + env(safe-area-inset-bottom));" in css
    assert ".searchable-select-options {" in css and "position: fixed;" in css
    assert "min-height: 44px;" in css and "max-height: 34dvh;" in css
    assert "font-size: 16px;" in css
    assert "grid-template-columns: 40px minmax(0, 1fr) 44px;" in css
    assert ".input-wrapper {\n        grid-column: 2;\n        width: auto;" in css
    assert "#send-button {\n        grid-column: 3;" in css
    assert "font-size: clamp(13px, 3.8vw, 15px);" in css
    assert "height: 44px;\n        min-height: 44px;" in css
    assert "padding: 10px 12px;\n        font-size: clamp(13px, 3.8vw, 15px);\n        line-height: 22px;" in css
    assert "openai-api-settings-backdrop" in source
    assert "close-openai-api-settings" in source
    assert "closeOpenAISettings" in source
    assert "openaiApiSettingsBackdrop?.addEventListener('click', closeOpenAISettings)" in source
    assert "grid-row: 1;" in css and "grid-row: 3;" in css
    assert "position: fixed;" in css and "z-index: 3100;" in css
    assert "setMobileSidebarOpen" in source
    assert "function showLoginPrompt" in source
    assert "setMobileSidebarOpen(true);" in source
    assert "if (!authToken) showLoginPrompt();" in source
    assert "auth-panel-attention" in source and ".auth-panel-attention" in css
    assert "登录后即可开始对话" in source
    assert "item.addEventListener('pointerdown'" in source
    assert "if (event.pointerType !== 'mouse') return;" in source
    assert "item.addEventListener('click', () => choose(option));" in source
    assert "touch-action: pan-y;" in css and "-webkit-overflow-scrolling: touch;" in css
    assert 'id="image-file-input" class="sr-only"' in source and 'accept="image/*' in source
    assert ".m,.js" in source and ".py,.pyw" in source
    assert 'id="image-upload-button"' in source and ".image-upload-btn" in css
    assert "添加附件" in source
    assert "maxAttachedFiles" not in source and "maxAttachedImages" not in source
    assert "max_total_attachment_bytes" in source
    assert "imageFileInput?.addEventListener('change'" in source
    assert "let scrollToBottomFrame = 0;" in source
    assert "function renderAssistantStreamMessage(messageDiv, final = false)" in source
    assert "renderAssistantStreamMessage(currentResponseDiv, true);" in source
    assert "function wrapAssistantTables(root)" in source
    assert "wrapAssistantTables(messageDiv);" in source
    assert ".assistant-table-scroll" in css
    assert 'id="conversation-timeline"' in source
    assert "initConversationTimeline" in source
    assert "new MutationObserver(scheduleRebuild).observe(messagesDiv, { childList: true })" in source
    assert "message.scrollIntoView({ behavior: 'smooth', block: 'center' })" in source
    assert "button.title = fullText" not in source
    assert "跳到压缩节点" in source and "第 ${userRound} 轮" in source
    assert "compression-node" in source and ".conversation-timeline-node.compression-node" in css
    assert ".conversation-timeline:hover .conversation-timeline-label" in css
    assert 'id="conversation-timeline-preview"' not in source
    assert ".conversation-timeline-node.active" in css
    assert "function deleteTimelineRound(userMessageDiv)" in source
    assert "conversation-timeline-delete" in source and ".conversation-timeline-delete" in css
    assert "确定删除第 ${userRound} 轮吗？" in source
    assert "chat.messages?.[userIndex + 1]?.role === 'assistant'" in source
    assert "conversation-timeline-confirm" in source and "conversation-timeline-cancel" in source
    assert "conversation-timeline-select" in source and ".conversation-timeline-select" in css
    assert "toggleTimelineRoundSelection(message)" in source
    assert "function timelineRoundIndexes(chat, userIndex)" in source
    assert "entry.classList.toggle('round-selected', selected);" in source
    assert "已选择 ${count} 条消息 · ${roundCount} 轮" in source
    assert ".conversation-timeline-entry.round-selected .conversation-timeline-marker" in css
    assert "conversationTimeline.addEventListener('mouseleave'" in source
    assert "entry.classList.remove('confirm-delete');" in source
    assert 'id="context-usage"' in source
    assert 'id="context-compress-button"' in source
    assert "function renderContextUsage(data = null)" in source
    assert "socket.emit('compact_context'" in source
    assert "socket.on('context_compaction'" in source
    assert "data?.status === 'skipped'" in source
    assert "function renderContextCompressionMessage" in source
    assert "context_summary" in source and ".context-compression-message" in css
    assert "offerCompressedHistoryArchive" in source
    assert "/compressions/${encodeURIComponent(markerId)}/archive" in source
    assert "当前界面不会切换" in source and "点击压缩节点即可查看" in source
    assert "data.archive_chat_id" in source and "openArchivedChat" in source
    assert "orderChatsForSidebar" in source and "archived-chat-item" in source
    assert ".context-compression-message.has-history-link" in css
    assert "contextCompressionTriggerTokens" in source and "255_000" in source
    assert "·实测" in source and "usage.token_source === 'api'" in source
    assert "data.after_response" in source and "本轮回复已使上下文达到阈值" in source
    assert ".context-compress-btn {\n    display: inline-flex;\n    align-items: center;\n    justify-content: center;" in css
    assert ".context-compress-icon {\n    display: block;" in css
    assert "function showContextUsagePopover()" in source
    assert "function positionContextUsagePopover()" in source
    assert "context-usage-popover-close" in source and ".context-usage-popover-close" in css
    assert "close.textContent = '×'" in source
    assert "--context-popover-arrow-left" in source and "--context-popover-arrow-left" in css
    assert "width: min(520px, calc(100vw - 24px));" in css
    assert ".app-toast {\n    width: 100%;\n    min-width: 0;\n    max-width: 100%;" in css
    assert "white-space: normal;\n    overflow-wrap: anywhere;\n    word-break: break-word;" in css
    assert '.context-usage[data-level="danger"]' in css
    assert ".chat-scroll-region.timeline-visible #chat-messages" in css
    assert ".conversation-timeline::before" not in css
    assert ".user-message.timeline-jump-target" in css
    assert "const visible = messages.length > 0;" in source
    assert "minimumRounds" not in source
    assert ".assistant-content {\n    white-space: normal;\n    line-height: 1.45;\n    max-width: 100%;\n    min-width: 0;\n    overflow-x: hidden;" in css
    assert "function openImagePreview(src)" in source
    assert "img.addEventListener('dblclick', () => openImagePreview" in source
    assert ".image-preview-overlay" in css and ".image-preview-full" in css
    assert "@media (min-width: 769px) and (hover: none) and (pointer: coarse)" in css
    assert 'id="login-button"' in source
    assert 'id="register-button"' in source
    assert "button.disabled = !registrationEnabled" not in source
    assert "button.setAttribute('aria-disabled', registrationEnabled ? 'false' : 'true');" in source
    assert "showLoginPrompt('管理员已暂停新用户注册');" in source
    assert "loginButton.classList.add('auth-button-loading');" in source
    assert ".auth-actions .auth-button-loading::after" in css
    assert ".header > .api-selection .searchable-select-toggle {\n        top: 1px;\n        right: 1px;\n        width: 40px;\n        height: 40px;" in css
    assert ".sidebar-overlay {\n        z-index: 3100;\n        left: min(86vw, 320px);" in css
    assert "background: #ebe6dc;\n        backdrop-filter: none;\n        -webkit-backdrop-filter: none;\n        filter: none;" in css
    assert "searchable-select-toggle" in source and ".searchable-select-toggle" in css
    assert "input.addEventListener('focus'" in source and "input.select();" in source
    assert "toggle.addEventListener('pointerdown'" in source
    assert "const selectedIndex = matches.findIndex(option => option.value === select.value);" in source
    assert "item.setAttribute('aria-selected', selected ? 'true' : 'false');" in source
    assert ".searchable-select-option.selected" in css
    assert "keepOpenOnBlur = true" in source and "input.blur();" in source
    assert "positionSearchableOptions" in source
    assert "--app-viewport-height" in source and "var(--app-viewport-height, 100dvh)" in css
    assert "--app-viewport-top" in source and "window.visualViewport.offsetTop" in source
    assert "interactive-widget=resizes-content" in source
    assert "navigator.virtualKeyboard.overlaysContent = false" in source
    assert ".mobile-keyboard-active .input-container" in css
    assert "function renderEmptyChatState" in source
    assert "function promoteChat(chatId)" in source
    assert "chats = orderChatsForSidebar(chats)" in source
    assert "const newestGroupActivity = item =>" in source
    assert "activity = Math.max(activity, newestGroupActivity(child));" in source
    assert "chats.unshift(newChat)" in source
    assert "touchChatOnServer(chatId)" in source
    assert "{ method: 'POST', keepalive: true }" in source
    assert "今天想一起解决什么？" in source
    assert "梳理复杂知识点" in source and "根据图片回答" in source
    assert ".chat-empty-state" in css and ".chat-empty-prompts" in css
    assert ".chat-empty-prompts button {\n    display: flex;\n    align-items: center;\n    justify-content: center;" in css
    assert "输入您的问题..." in source
    assert 'lang="zh-CN"' in source and 'name="description"' in source
    assert 'role="log" aria-live="polite"' in source
    assert 'aria-label="聊天消息" enterkeyhint="send"' in source
    assert 'autocomplete="username"' in source and 'autocomplete="current-password"' in source
    assert 'label for="openai-model-select"' in source
    assert ".chat-empty-state h1" in css and "font-family: inherit;" in css
    assert 'rel="manifest"' in source and 'rel="apple-touch-icon"' in source
    assert 'property="og:title"' in source and 'name="twitter:card"' in source
    assert 'type="application/ld+json"' in source and '"@type": "SoftwareApplication"' in source
    assert '<link rel="canonical" href="https://your-domain.example/">' in source
    assert "const socketClientAvailable = typeof window.io === 'function';" in source
    assert "实时连接组件加载失败" in source and ".dependency-warning" in css
    assert source.count('rel="preconnect"') >= 3
    assert html.count("<script defer src=") >= 6
    assert 'id="delete-account-dialog"' in source and "function deleteCurrentAccount" in source
    assert ".account-dialog" in css and ".danger-button" in css
    assert 'id="admin-users-button"' in source and 'id="admin-users-dialog"' in source
    assert 'id="update-notice-dialog"' in source and 'id="update-notice-list"' in source
    assert "function maybeShowUpdateNotice()" in source
    assert ".slice(0, 3)" in source
    assert "localStorage.setItem(key, latest.id)" in source
    assert '"latest_updates": LATEST_UPDATES[:3]' in backend
    assert source.count("maybeShowUpdateNotice();") == 3
    assert ".update-notice-dialog" in css and ".update-notice-close" in css
    assert "function openAdminUsersDialog" in source and "function renderAdminUsers" in source
    assert "apiJson('/api/admin/users')" in source
    assert "/sessions/revoke" in source
    assert ".admin-users-dialog" in css and ".admin-user-row" in css
    assert ".admin-user-actions" in css and ".admin-user-delete" in css
    assert "function formatAdminCount(value, compact = false)" in source
    assert "createAdminMetric(label, value, primary = false)" in source
    assert ".admin-user-metric-primary" in css and ".admin-user-last-used" in css
    assert "grid-template-columns: repeat(5, minmax(0, 1fr));" in css
    assert "grid-template-columns: repeat(2, minmax(0, 1fr));" in css
    assert 'id="admin-api-form"' in source and 'data-admin-tab="apis"' in source
    assert "loadAdminApiConfigs" in source and "renderAdminApiConfigs" in source
    assert "/api/admin/api-configs" in source and "/model-selections" in source
    assert "API Key" in source and "api_key_hint" in source
    assert ".auth-user .admin-users-trigger" in css and "justify-content: center;" in css
    assert ".admin-api-card" in css and ".admin-api-models" in css
    assert "groupAdminApiModels" in source and "admin-api-model-group" in source
    assert "modelName.textContent = model" in source
    assert ".admin-api-model-options" in css and "text-transform: none;" in css
    assert "admin-api-model-toggle" in source and "models.hidden = !expandedAdminApiConfigIds.has(config.id)" in source
    assert '.admin-api-models[hidden]' in css and 'aria-expanded' in source
    assert "/model-selections" in source and "保存模型用途" in source
    assert "chatRadio.type = 'checkbox'" in source and "chat_model_id: openaiApi.chat_model_id || ''" in source
    assert "currentOpenAIProfileId = `managed:${configId}`;" in source
    assert "apiTypeSelect.dispatchEvent(new Event('change', { bubbles: true }));" in source
    assert "模型用途已保存，已切换到该接口的对话模型" in source
    assert "admin-api-model-search" in source and "搜索模型名称" in source
    assert ".admin-api-model-search" in css and ".admin-api-model-option[hidden]" in css
    assert ".admin-api-model-search {\n    position: relative;" in css
    assert ".admin-api-model-results {" in css and "results.appendChild(section)" in app_js
    assert "if (event.target === adminUsersDialog) adminUsersDialog.close()" not in app_js
    assert "normalizeManagedOpenAIProfiles" in source and "appBootstrap.chat_api_profiles" in source
    assert "imageRadio.type = 'checkbox'" in source and "image_model_id: selectedImageGenerationModelId" in source
    assert "openSearchModelPicker('image')" in source and ".admin-model-selections-save-bar" in css
    assert "updateWebSearchButton" in source and "selectWebSearchModel" not in source
    assert "apiJson('/api/auth/logout', { method: 'POST' })" in source
    assert "await logoutUser(false);" in source
    assert 'role="progressbar"' in source and "setAttribute('aria-valuenow'" in source
    assert source.count('role="dialog" aria-modal="true"') >= 2
    assert "healthCheckPath: /healthz" in render_blueprint
    assert "gunicorn --bind 0.0.0.0:$PORT" in render_blueprint
    assert "generateValue: true" in render_blueprint and "sync: false" in render_blueprint
    assert "ALLOW_PRIVATE_API_URLS=0" in env_example
    assert "ADMIN_USERNAMES=" in env_example
    assert "SOCKETIO_MAX_BUFFER_BYTES=12000000" in env_example
    assert 'max_http_buffer_size=socketio_max_buffer_bytes' in Path("app_tecent.py").read_text(encoding="utf-8")
    assert "function showToast" in source and ".toast-region" in css
    assert "function positionToastRegion" in source and "region.children.length >= 3" in source
    assert "alert(" not in app_js
    assert "function confirmAction" in source and 'id="action-confirm-dialog"' in source
    assert "confirm(" not in app_js
    assert 'aria-label="打开对话列表" aria-expanded="false"' in source
    assert ".searchable-select-toggle span" in css
    assert 'content: "⌄"' not in css
    assert "text.includes(q)" in source
    assert "toggleExpandInput" not in source
    assert "fullscreen-textarea" not in source
    assert "expand-btn" not in source
    assert 'id="api-settings-overlay" class="api-settings-overlay" aria-hidden="true"' in source
    assert 'id="api-settings-backdrop"' in source
    assert 'id="api-settings-close"' in source
    assert 'role="dialog" aria-modal="true"' in source
    assert 'id="api-summary-bar"' in source
    assert ".image-upload-bar-btn:hover {\n    color: var(--ui-text);\n    background: var(--ui-accent-soft);" in css
    assert '.api-summary-bar[aria-expanded="true"] {\n    background: var(--ui-accent-soft);' in css
    assert ".assistant-tool-activities:not([open]) .assistant-tool-list {\n    display: none;" in css
    assert ".generated-image-gallery.single-image-gallery" in css
    assert "--single-generated-image-width" in css
    assert html.index('id="api-summary-bar"') > html.index('class="input-mode-bar"')
    assert html.index('id="api-summary-bar"') < html.index('class="input-wrapper"')
    assert "header-collapse-toggle" not in source
    assert ".api-settings-overlay {" in css and "z-index: 3300;" in css
    assert ".api-settings-overlay.is-open {\n    display: grid;" in css
    assert ".api-settings-overlay .header {" in css
    assert "width: min(800px, calc(100vw - 48px));" in css
    assert "place-items: end stretch;" in css
    assert "border-radius: 20px 20px 0 0;" in css
    assert ".api-settings-overlay #general-api-selection label" in css
    assert ".api-settings-overlay #general-api-selection .searchable-select" in css
    assert "padding-left: 0;" in css
    assert ".api-summary-ready .api-summary-status" in css
    assert "API_LABELS" in source and "MODEL_SELECT_BY_API" in source
    assert "overlay.classList.toggle('is-open', open);" in source
    assert "document.body.classList.toggle('api-settings-open', open);" in source
    assert "new MutationObserver(updateSummary).observe(header" in source
    assert "event.key !== 'Tab'" in source
    assert "text-overflow: ellipsis;" in css
    assert "formatOllamaAvailabilityProgress" in source
    assert "正在检测模型可用性（${percent}%）" in source
    assert "setOllamaStatus(message, true);" in source
    assert "正在检测模型 {model} 在 {server} 上的可用性" not in Path("app_tecent.py").read_text(encoding="utf-8")
    assert 'id="xiaohongshu-openai-options"' in source
    assert 'id="xiaohongshu-openai-model-select"' in source
    assert 'id="xiaohongshu-pollinations-options"' in source
    assert 'id="xiaohongshu-pollinations-model-select"' in source
    assert "updateXiaohongshuApiModelOptions" in source
    assert "copySelectOptions(openaiModelSelect, xiaohongshuOpenAIModelSelect);" in source
    assert "copySelectOptions(textModelSelect, xiaohongshuPollinationsModelSelect);" in source
    assert "model = xiaohongshuOpenAIModelSelect.value;" in source
    assert "model = xiaohongshuPollinationsModelSelect.value;" in source
    assert 'id="xiaohongshu-mode-button"' in source
    assert 'data-api-type="xiaohongshu-style"' in source
    assert html.index('id="xiaohongshu-mode-button"') > html.index('class="input-mode-bar"')
    assert html.index('id="xiaohongshu-mode-button"') < html.index('class="input-wrapper"')
    assert 'id="toolbox-button"' in source
    assert 'class="toolbox-grid-icon"' in source
    assert 'id="toolbox-panel" class="toolbox-panel" role="menu"' in source
    assert html.index('id="toolbox-panel"') > html.index('id="toolbox-button"')
    assert 'class="mode-toggle-btn toolbox-option"' in source
    assert ".filter(button => !['context-compress-button', 'toolbox-button', 'reasoning-mode-button'].includes(button.id))" in source
    assert "function openToolbox()" in source and "function closeToolbox()" in source
    assert ".toolbox-panel[hidden]" in css
    assert "grid-template-columns: repeat(3, minmax(88px, 1fr));" in css
    assert 'id="reasoning-mode-button"' in source
    assert 'id="reasoning-mode-label">推理 自动</span>' in source
    assert 'data-mode-tag="[深度思考]"' not in source
    assert ".reasoning-mode-btn:disabled" in css
    assert '.assistant-message.loading-message[data-loading-kind^="search-"]' in css
    assert 'class="xiaohongshu-style-btn"' not in source
    assert '.xiaohongshu-style-btn' not in css
    assert "setXiaohongshuModeActive" in source
    assert "active ? showApiType(xiaohongshuApiType) : showGeneralChat();" in source
    assert "content === '正在生成回复...' && !reasoningContent" in source
    assert "setActiveResponseLoading();\n                return;" in source
    assert ".api-settings-overlay .api-selection > .xiaohongshu-options:not([style*=\"display: none\"])" in css
    assert ".api-settings-overlay .api-selection #xiaohongshu-ollama-options:not([style*=\"display: none\"])" in css
    assert "grid-template-columns: repeat(2, minmax(0, 1fr));" in css
    assert ".api-type select {\n    max-width: 240px;" in css
    assert "openaiOptions.style.display = 'flex';" in source
    assert 'id="openai-api-profile-select"' in source
    assert 'id="openai-api-settings"' in source
    assert "管理自定义 API" in source
    assert "使用自定义API" not in source
    assert "API设置" not in source
    assert 'id="openai-api-base-url"' in source
    assert 'id="openai-api-key"' in source
    assert "openAIProfilesStorageKey" in source
    assert "saveCurrentOpenAIProfile" in source
    assert "deleteCurrentOpenAIProfile" in source
    assert "openAIRequestProfile()" in source
    assert "openai_base_url: openaiApi.base_url || ''" in source
    assert "openai_api_key: openaiApi.api_key || ''" in source
    assert ".api-settings-overlay .openai-api-settings-fields" in css
    assert "position: static;" in css
    assert ".api-settings-overlay #openai-api-base-url" in css
    assert "grid-column: 1 / -1;" in css
    assert ".api-settings-overlay #openai-api-base-url {\n    grid-column: 1 / -1;\n    grid-row: 2;\n    width: 100%;\n    max-width: none;" in css
    assert ".api-settings-overlay .openai-api-settings-backdrop" in css
    assert "display: none !important;" in css
    assert "ollamaOptions.style.display = 'flex';" in source
    assert "pollinationsTextOptions.style.display = 'flex';" in source
    assert "pollinationsImageOptions.style.display = 'flex';" in source
    assert "document.getElementById('xiaohongshu-style-options').style.display = 'flex';" in source
    assert "subject-specialized" not in source
    assert "subject_specialized" not in source
    assert "学科专精" not in source
    for stale_class in ("education-options", "subject-selection", "api-selection-edu"):
        assert stale_class not in source
        assert stale_class not in css
    assert "document.getElementById('general-api-selection').style.display = 'flex';" in source
    assert "max-width: 96%;" in css
    assert ".user-message,\n.assistant-message {\n    width: fit-content;" in css
    assert "min-width: 120px;" in css
    assert "min(76%, 760px)" not in css
    assert "line-height: 1.45;" in css
    assert "white-space: normal;" in css
    assert "margin-bottom: 0.45em;" in css
    assert "assistantSectionKind" in source
    assert "cleanAssistantSectionText" in source
    assert "stripAssistantModeTip" in source
    assert "fromFormalAnswer: kind === 'answer'" in source
    assert "!sections.some(section => section.fromFormalAnswer)" in source
    assert "text.replace(markerRegex, '\\n')" in source
    assert "assistant-section-thinking" in css
    assert "assistant-section-answer" in css
    assert "^\\s*(?:```\\s*)?(?:\\[|【)(正在思考|思考过程|推理过程|正式回答)" in source
    assert "$/gmu" in source
    assert "input-mode-bar" in source
    assert "mode-toggle-btn" in source
    assert 'id="web-search-mode-button"' in source
    assert 'class="mode-toggle-btn web-search-mode-btn"' in source
    assert 'id="x-search-mode-button"' in source
    assert 'class="mode-toggle-btn x-search-mode-btn"' in source
    assert "使用 ${webSearchModel} 联网搜索" in source
    assert "activateWebSearchMode" in source and "deactivateWebSearchMode" in source
    assert "activateXSearchMode" in source and "deactivateXSearchMode" in source
    assert "web_search: webSearchModeButton" in source
    assert "search_mode: xSearchModeButton" in source
    assert ".web-search-mode-btn" in css
    assert ".x-search-mode-btn" in css
    assert html.index('id="web-search-mode-button"') > html.index('class="input-mode-bar"')
    assert html.index('id="web-search-mode-button"') < html.index('class="input-wrapper"')
    assert "selectedModeTags" in source
    assert "messageWithModes" in source
    assert "requestMessage" in source
    assert 'id="image-attachments"' in source
    assert "userVisionContent" in source
    assert "userRichContent" in source and "parseUserRichContent" in source
    assert "attachImageFile" in source and "attachSelectedFile" in source
    assert "uploadTextAttachment" in source and "/api/attachments/extract" in source
    assert "userInput.addEventListener('paste'" in source
    assert "images: requestImages" in source and "files: requestFiles" in source
    assert "display_type: userMessageType" in source
    assert ".image-attachments" in css
    assert ".image-attachment" in css and ".file-attachment" in css
    assert ".user-image-grid" in css and ".user-file-list" in css
    assert 'data-mode-tag="[二维码生成]"' in source
    assert "qrCodeImageUrl" in source
    assert "api.qrserver.com/v1/create-qr-code" in source
    assert "activeModeTags.filter(tag => tag !== qrModeTag)" in source
    assert "saveAssistantMessage(qrImage, 'image', false, requestChatId);" in source
    assert "若用户输入[二维码生成]" in prompt
    assert "不要输出隐藏推理、完整思维链或内部草稿" in prompt
    assert "凡是输出 [正在思考]，必须同时输出非空的 [正式回答]" in prompt
    assert ".mode-toggle-btn.active" in css
    assert "flex-wrap: wrap;" in css
    assert "addUserMessageActions" in source
    assert "addAssistantMessageActions" in source
    assert "regenerateAssistantResponse" in source
    assert source.count("regenerateAssistantResponse(messageDiv, messageIndex)") == 2
    assert source.count("重新生成此轮回复，并清空后续对话") == 2
    assert "sourceRole === 'user' ? answerIndex : -1" in source
    assert "editedIndex: userIndex" in source
    assert "chat.messages = chat.messages.slice(0, editedIndex);" in source
    assert "renderAssistantTextMessage" in source
    assert "renderAssistantImageMessage" in source
    assert "syncSingleGeneratedImageWidth" in source
    assert "single-image-gallery" in source
    assert "normalizeAssistantMarkdown" in source
    assert "separateBareUrlsFromCjk" in source
    assert "text.slice(Math.max(0, offset - 2), offset) === ']('" in source
    assert "closeUnclosedMarkdownFence" in source
    assert "return openMarker ? `${text}${text.endsWith('\\n') ? '' : '\\n'}${openMarker}` : text;" in source
    assert "replace(/\\uFFFD+/g, '')" in source
    assert "cdn.jsdelivr.net/npm/mathjax@3/es5/tex-chtml.js" in source
    assert "inlineMath: [['\\\\(', '\\\\)']]" in source
    assert "displayMath: [['\\\\[', '\\\\]']]" in source
    assert "inlineMath: [['$', '$']" not in source
    assert "normalizeLatexDelimiters" in source
    assert "stashMathBlocks" in source
    assert "restoreMathBlocks" in source
    assert "markdownCodeRanges" in source
    assert "isInMarkdownCode" in source
    assert "if (openFence !== null) ranges.push([openFence, (text || '').length]);" in source
    assert "normalizeMathBlock" in source
    assert "isLikelyInlineMath" in source
    assert "MATH_BLOCK_" in source
    assert "@@MATH_BLOCK_" not in source
    assert "if (isInMarkdownCode(offset, codeRanges)) return match;" in source
    assert "if (inlineBody !== undefined && !isLikelyInlineMath(inlineBody)) return match;" in source
    assert "if (match[1] !== undefined && !isLikelyInlineMath(source)) continue;" in source
    assert "typesetMathIn(messageDiv);" in source
    assert "MathJax.typesetPromise([root])" in source
    assert "const looseBlock = new RegExp" in source
    assert "if (isInMarkdownCode(offset, codeRanges)) return match;" in source
    assert "longrightarrow" in source
    assert "if (!window.MathJax?.typesetPromise) replaceInlineMath(holder);" in source
    assert "replaceInlineMath(holder);" in source
    assert "replaceResidualStrongMarkdown(holder);" in source
    assert "const blockSelector = 'p, li, blockquote, td, th, h1, h2, h3, h4, h5, h6';" in source
    assert "const excludedSelector = 'pre, code, strong, script, style, textarea, .mermaid';" in source
    assert "strong.appendChild(range.extractContents());" in source
    assert "range.insertNode(strong);" in source
    assert "block.normalize();" in source
    assert "latexToReadableText" in source
    assert "assistant-inline-math" in source
    assert r"\\rightarrow|\\to" in source
    assert "messageRawContent" in source
    assert "assistant-copy-btn" in source
    assert "assistant-content" in source
    assert '<div class="message-content">${renderMarkdownSafely(content)}</div>' not in source
    assert "cdn.jsdelivr.net/npm/mermaid@10/dist/mermaid.min.js" in source
    assert "mermaid.initialize({ startOnLoad: false" in source
    assert "prepareMermaidBlocks" in source
    assert "const html = DOMPurify.sanitize(marked.parse(mathSafe.text), { USE_PROFILES: { html: true } });" in source
    assert "return prepareMermaidBlocks(restoreMathBlocks(html, mathSafe.blocks), text);" in source
    assert "isMermaidDefinition" in source
    assert "extractMermaidSources" in source
    assert "normalizeMermaidSource" in source
    assert "const fenceRegex = /(```|~~~)([^\\n]*)\\n([\\s\\S]*?)\\1/g;" in source
    assert "const renderedSource = normalizeMermaidSource(code.textContent || '');" in source
    assert "renderMermaidIn(messageDiv);" in source
    assert "mermaid.run({ nodes:" in source
    assert "diagram.dataset.mermaidSource = source;" in source
    assert "addMermaidCopyButtons(root)" in source
    assert "mermaid-copy-btn" in source
    assert "复制 Mermaid 代码" in source
    assert "copyUserMessage(diagram.dataset.mermaidSource || '', button);" in source
    assert "node.replaceChildren();" in source
    assert "Mermaid 图表渲染失败，已显示原始代码" in source
    assert "mermaid-fallback-source" in source
    assert "node.textContent = node.textContent || 'Mermaid 图表渲染失败';" not in source
    assert "fixMermaidSvgBreaks(root)" in source
    assert "isMermaidTitleText" in source
    assert "Array.from(element.classList).some(name => /title/i.test(name))" in source
    assert "splitMermaidLabelLines" in source
    assert "mermaidTextWidth(line) <= 22" in source
    assert "<br\\s*\\/?>|&lt;br\\s*\\/?&gt;|\\r?\\n" in source
    assert "createElementNS('http://www.w3.org/2000/svg', 'tspan')" in source
    assert "timeline|quadrantChart|requirementDiagram" in source
    assert "```mermaid" in prompt
    assert "renderAssistantTextMessage(currentResponseDiv, currentResponse);" in source
    assert "renderAssistantImageMessage(currentResponseDiv, image, prompt);" in source
    assert "currentReasoning" in source
    assert "reasoning_content" in source
    assert "stripUnrenderedCitations" in source
    assert "turn\\d+search\\d+" in source
    assert "[ \\t]+([，。！？,.!?；;])" in source
    assert "[ \\t]+([，。！？,.!?；;：:])" not in source
    assert "【turn0search14】" in prompt
    assert "renderAssistantStreamMessage" in source
    assert "currentAssistantDisplayText" in source
    assert "shouldClearReasoningForReplacement" in source
    assert "copyUserMessage" in source
    assert "const copiedButtonKeys = new Set();" in source
    assert "function showCopiedButton(button)" in source
    assert "copiedButtonKeys.add(button.dataset.copyButtonKey);" in source
    assert "已复制，点击可再次复制" in source
    assert "if (ok)" in source and "showCopiedButton(button);\n                    return;" in source
    assert ".code-copy-btn.message-action-success" in css and ".mermaid-copy-btn.message-action-success" in css
    assert 'id="selection-followup-button"' in source
    assert 'id="selection-followup-reference"' in source
    assert "function showSelectionFollowup()" in source
    assert "messagesDiv.contains(anchor)" in source
    assert "function buildFollowupMessage(quote, question, source = null)" in source
    assert "function parseFollowupMessage(text)" in source
    assert "setFollowupQuote(selectedFollowupText, selectedFollowupSource);" in source
    assert "anchorMessage !== focusMessage" in source
    assert "encodeURIComponent(JSON.stringify(source))" in source
    assert "messageDiv.dataset.messageId = messageMeta.id" in source
    assert "messageDiv.dataset.messagePosition = String(messagePosition(chat, messageIndex))" in source
    assert "async function jumpToFollowupSource(source)" in source
    assert "while (!target && chat?._hasMore)" in source
    assert "jumpToFollowupSource(followup.source)" in source
    assert "function jumpToMessage(message)" in source
    assert ".assistant-message.timeline-jump-target" in css
    assert ".user-followup-quote-link" in css
    assert ".selection-followup-button" in css
    assert ".selection-followup-reference" in css
    assert ".user-followup-quote" in css
    assert "function addCodeCopyButtons(root)" in source
    assert "root?.querySelectorAll?.('.assistant-content pre')" in source
    assert "copyUserMessage(code.textContent || '', button);" in source
    assert source.count("addCodeCopyButtons(messageDiv);") == 3
    assert ".assistant-message .assistant-code-block" in css
    assert ".assistant-message .code-copy-btn" in css
    assert "resendUserMessage" not in source
    assert "editUserMessage" in source
    assert "const messageActionIcons" in source
    assert "setMessageActionIcon(copyButton, 'copy'" in source
    assert source.count("setMessageActionIcon(regenerateButton, 'retry'") == 2
    assert "setMessageActionIcon(editButton, 'edit'" in source
    assert "setMessageActionIcon(deleteButton, 'delete'" in source
    assert "copyButton.textContent = '复制'" not in source
    assert "editButton.textContent = '编辑'" not in source
    assert ".message-action-btn svg" in css
    assert ".assistant-message .message-delete-btn" in css
    assert "editingMessageIndex" not in source
    assert "chat.messages = chat.messages.slice(0, editedIndex);" in source
    assert "function editUserMessage(messageDiv, editButton, messageIndex" in source
    assert "editButton.replaceWith(sendButton);" in source
    assert "setMessageActionIcon(sendButton, 'send'" in source
    assert "setMessageActionIcon(cancelButton, 'cancel'" in source
    assert "async function sendMessage(editRequest = null)" in source
    assert "行内编辑不会触碰用户尚未发送的草稿" in source
    assert ".inline-message-edit-textarea" in css and ".message-inline-editing" in css
    inline_edit_block = app_js.split("function editUserMessage", 1)[1].split("async function regenerateAssistantResponse", 1)[0]
    assert "userInput.value" not in inline_edit_block
    assert "auth-panel" in source
    assert "chatAuthToken" in source
    assert "setAttachedContent([], []);" in source
    assert "restoreSession()" in source
    assert "if (error.status === 401)" in source
    assert "scheduleSessionRestore()" in source
    assert "setSessionRestoringState" in source
    assert "window.addEventListener('online'" in source
    assert "document.addEventListener('visibilitychange'" in source
    assert ".auth-form.auth-restoring" in css
    assert "apiJson('/api/chats')" in source
    assert "loadChatMessages" in source
    assert "chatMessagePageSize = 50" in source
    assert "加载更早消息" in source
    assert ".load-more-messages-btn" in css
    assert "const maxEdge = 1024;" in source
    assert "toDataURL('image/jpeg', 0.76)" in source
    assert "loadMessageImages" in source
    assert "/images" in source
    assert "/files" in source and "loadMessageFiles" in source
    assert "加载图片" in source
    assert ".deferred-image-btn" in css
    assert "auth_token: authToken" in source
    assert "truncate_from: truncateFrom" in source
    assert "persistLocalMessages" in source
    assert "chat-delete-btn" in source
    assert "chat-edit-btn" in source
    assert "beginRenameChat(chat.id)" in source
    assert "finishRenameChat(chat, title, true)" in source
    assert "chat-rename-input" in source
    assert "prompt('请输入新的对话名称'" not in source
    assert "confirm('确定删除这个对话吗？'" not in source
    assert "beginDeleteChat(chat.id)" in source
    assert "cancelDeleteChat(chat.id)" in source
    assert "chat-delete-confirm-btn" in source
    assert "确定删除吗？" in source
    assert "确定删除这个对话？" not in source
    assert "chat-delete-cancel-btn" in source
    assert "message-delete-bar" in source
    assert html.index('id="message-delete-bar"') < html.index('class="input-mode-bar"')
    assert 'id="voice-input-button"' not in source
    assert 'id="image-generation-mode-button"' in source
    assert 'id="managed-image-options"' in source
    assert 'id="image-count-select"' in source
    assert '<option value="4">4 张</option>' in source
    assert html.index('id="image-generation-mode-button"') < html.index('class="input-wrapper"')
    assert "/model-selections`" in app_js
    assert "socket.emit('managed_image'" in app_js
    assert "apiType === imageGenerationApiType\n                ? baseMessage" in app_js
    assert ".admin-api-model-option" in css
    assert ".admin-api-model-roles" in css
    assert html.index('class="input-wrapper"') < html.index('id="send-button"')
    assert "SpeechRecognition" not in source
    assert ".voice-input-btn" not in css
    assert "grid-template-columns: 40px minmax(0, 1fr) 44px;" in css
    assert 'id="move-selected-messages"' in source
    assert "moveSelectedMessages" in source
    assert "moveChatMessagesToNewChat" in source
    assert "/messages/move" in source
    assert "转移到新对话" in source
    assert "不会再作为原对话上下文发送给模型" in source
    assert "message-delete-btn" in source
    assert "deleteSelectedMessages" in source
    assert "deleteChatMessages(currentChatId, chatAbsoluteIndexes(chat, indexes), selectedMessageIds(chat, indexes))" in source
    assert "message_ids: messageIds" in source
    assert "不会再作为上下文发送给模型，且无法恢复" in source
    assert 'id="send-button"' in source
    assert "sendOrStop()" in source
    assert "stopResponse()" in source
    assert "response_id" in source
    assert "ollama-model-status" in source
    assert "autoLoadOllamaModels" in source
    assert ".message-actions" in css
    assert ".auth-panel" in css
    assert ".chat-delete-btn" in css
    assert ".chat-edit-btn" in css
    assert ".chat-rename-input" in css
    assert ".chat-delete-confirm-btn" in css
    assert ".chat-delete-cancel-btn" in css
    assert ".message-delete-bar" in css
    assert ".message-move-confirm-btn" in css
    assert ".message-delete-btn.active" in css
    assert ".message-delete-selected" in css
    assert ".message-action-btn" in css
    assert ".assistant-message .message-action-btn" in css
    assert ".assistant-content" in css
    assert ".assistant-content {\n    white-space: normal;\n    line-height: 1.45;\n    max-width: 100%;" in css
    assert ".assistant-message .assistant-content table" in css
    assert ".assistant-inline-math" in css
    assert "width: max-content;" in css
    assert "min-width: 100%;" in css
    assert "max-width: none;" in css
    assert "overflow-x: auto;" in css
    assert "overflow-wrap: anywhere;" in css
    assert "vertical-align: top;" in css
    assert ".assistant-message .mermaid-diagram" in css
    assert ".assistant-message .mermaid-copy-btn" in css
    assert "position: absolute;" in css
    assert ".assistant-message .mermaid-diagram svg" in css
    assert ".assistant-message mjx-container" in css
    assert 'mjx-container[display="true"]' in css
    assert ".assistant-message .mermaid-fallback" in css
    assert ".assistant-message .mermaid-fallback-title" in css
    assert ".assistant-message .mermaid-fallback-source" in css
    assert ".assistant-message.generated-image-message" in css
    assert ".generated-image-gallery" in css
    assert "grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr));" in css
    assert "messageDiv.classList.remove('loading-message', 'connection-recovering')" in app_js
    assert "placeGeneratedImageMessage(messageDiv)" in app_js
    assert "max-height: min(56vh, 560px);" in css
    assert "max-height: min(52dvh, 420px);" in css
    assert ".search-model-picker {" in css
    assert "grid-template-rows: auto minmax(0, 1fr) auto;" in css
    assert ".search-model-picker-options {" in css and "overflow-y: auto;" in css
    assert "img.title = '点击查看原图'" in app_js
    assert "img.addEventListener('click', () => openImagePreview(content))" in app_js
    assert ".send-btn.send-btn-stopping" in css
    assert ".stop-btn" not in css
    assert "查看学习进度" not in source
    assert "learning-progress-btn" not in source
    assert "learning_progress" not in source
    assert ".sidebar .chat-item" in css
    assert "font-size: 14px;" in css
    assert ".stopped-message" in css
    assert "retry:" in source
    assert "background: transparent;" in css
    assert "border: 0;" in css
    assert "#3498db" not in css
    assert "ff2442" not in css.lower()
    assert "ff2442" not in source.lower()


if __name__ == "__main__":
    demo()
    print("minimalist theme checks ok")
