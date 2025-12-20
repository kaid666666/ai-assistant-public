        const socketClientAvailable = typeof window.io === 'function';
        let socket = socketClientAvailable
            ? window.io({
                reconnection: true,
                reconnectionAttempts: Infinity,
                reconnectionDelay: 700,
                reconnectionDelayMax: 5000,
                randomizationFactor: 0.5,
                timeout: 15000
            })
            : {
                connected: false,
                on() { return this; },
                emit() {
                    window.setTimeout(() => failActiveResponse('实时连接组件加载失败，请刷新页面后重试。'), 0);
                    return this;
                }
            };
        const appBootstrap = window.APP_BOOTSTRAP || {};

        const apiTypeSelect = document.getElementById('api-type');
        const openaiOptions = document.getElementById('openai-options');
        const ollamaOptions = document.getElementById('ollama-options');
        const pollinationsTextOptions = document.getElementById('pollinations-text-options');
        const pollinationsImageOptions = document.getElementById('pollinations-image-options');
        const managedImageOptions = document.getElementById('managed-image-options');
        const openaiApiProfileSelect = document.getElementById('openai-api-profile-select');
        const openaiApiNameInput = document.getElementById('openai-api-name');
        const openaiApiBaseUrlInput = document.getElementById('openai-api-base-url');
        const openaiApiKeyInput = document.getElementById('openai-api-key');
        const saveOpenAIProfileButton = document.getElementById('save-openai-api-profile');
        const deleteOpenAIProfileButton = document.getElementById('delete-openai-api-profile');
        const openaiApiSettings = document.getElementById('openai-api-settings');
        const openaiApiSettingsBackdrop = document.getElementById('openai-api-settings-backdrop');
        const closeOpenAISettingsButton = document.getElementById('close-openai-api-settings');
        const openaiModelSelect = document.getElementById('openai-model-select');
        const openaiModelStatus = document.getElementById('openai-model-status');
        const serverSelect = document.getElementById('server-select');
        const modelSelect = document.getElementById('model-select');
        const ollamaModelStatus = document.getElementById('ollama-model-status');
        const xiaohongshuApiSelect = document.getElementById('xiaohongshu-api-select');
        const xiaohongshuOpenAIOptions = document.getElementById('xiaohongshu-openai-options');
        const xiaohongshuOpenAIModelSelect = document.getElementById('xiaohongshu-openai-model-select');
        const xiaohongshuPollinationsOptions = document.getElementById('xiaohongshu-pollinations-options');
        const xiaohongshuPollinationsModelSelect = document.getElementById('xiaohongshu-pollinations-model-select');
        const xiaohongshuOllamaOptions = document.getElementById('xiaohongshu-ollama-options');
        const messagesDiv = document.getElementById('chat-messages');
        const conversationTimeline = document.getElementById('conversation-timeline');
        const contextUsage = document.getElementById('context-usage');
        const contextUsageValue = document.getElementById('context-usage-value');
        const contextCompressButton = document.getElementById('context-compress-button');
        const userInput = document.getElementById('user-input');
        const defaultUserInputPlaceholder = userInput.getAttribute('placeholder') || '';
        const imageAttachments = document.getElementById('image-attachments');
        const imageFileInput = document.getElementById('image-file-input');
        const imageUploadButton = document.getElementById('image-upload-button');
        const inputResizeHandle = document.getElementById('input-resize-handle');
        const selectionFollowupButton = document.getElementById('selection-followup-button');
        const selectionFollowupReference = document.getElementById('selection-followup-reference');
        const selectionFollowupReferenceText = document.getElementById('selection-followup-reference-text');
        const clearSelectionFollowupButton = document.getElementById('clear-selection-followup');
        const chatList = document.getElementById('chat-list');
        const sendButton = document.getElementById('send-button');
        const toolboxButton = document.getElementById('toolbox-button');
        const toolboxPanel = document.getElementById('toolbox-panel');
        const toolboxOptionButtons = Array.from(document.querySelectorAll('.toolbox-option'));
        const reasoningModeButton = document.getElementById('reasoning-mode-button');
        const reasoningModeLabel = document.getElementById('reasoning-mode-label');
        const modeToggleButtons = Array.from(document.querySelectorAll('.mode-toggle-btn'))
            .filter(button => !['context-compress-button', 'toolbox-button', 'reasoning-mode-button'].includes(button.id));
        const webSearchModeButton = document.getElementById('web-search-mode-button');
        const xSearchModeButton = document.getElementById('x-search-mode-button');
        const searchModelPicker = document.getElementById('search-model-picker');
        const searchModelPickerTitle = document.getElementById('search-model-picker-title');
        const searchModelPickerOptions = document.getElementById('search-model-picker-options');
        const imageGenerationModeButton = document.getElementById('image-generation-mode-button');
        const fallbackWebSearchModel = 'grok-4.20-fast';
        const normalizeSearchModels = (items, fallback = null) => {
            const normalized = (Array.isArray(items) ? items : []).filter(item =>
                item && typeof item.id === 'string' && typeof item.model === 'string' && item.model.trim()
            ).map(item => ({ id: item.id, model: item.model.trim(), api_name: item.api_name || '后台接口' }));
            return normalized.length ? normalized : (fallback ? [fallback] : []);
        };
        let webSearchModels = normalizeSearchModels(appBootstrap.web_search_models, {
            id: '', model: appBootstrap.web_search_model || fallbackWebSearchModel, api_name: '默认接口'
        });
        let xSearchModels = normalizeSearchModels(appBootstrap.x_search_models);
        let imageGenerationModels = normalizeSearchModels(appBootstrap.image_generation_models);
        let selectedWebSearchModelId = webSearchModels[0]?.id || '';
        let selectedXSearchModelId = xSearchModels[0]?.id || '';
        let selectedImageGenerationModelId = imageGenerationModels[0]?.id || '';
        let webSearchModel = webSearchModels[0]?.model || fallbackWebSearchModel;
        let xSearchModel = xSearchModels[0]?.model || '';
        let xSearchAvailable = xSearchModels.length > 0;
        let imageGenerationModel = imageGenerationModels[0]?.model || appBootstrap.image_generation_model || '';
        let imageGenerationAvailable = imageGenerationModels.length > 0;
        const imageGenerationApiType = 'managed-image';
        const imageGenerationModelSelect = document.getElementById('image-generation-model-select');
        const reasoningOptions = [
            { id: '', model: '自动', api_name: '不发送推理强度，由模型或上游决定' },
            { id: 'low', model: '低 · low', api_name: '更快响应，减少推理消耗' },
            { id: 'medium', model: '中 · medium', api_name: '速度与推理深度平衡' },
            { id: 'high', model: '高 · high', api_name: '更深入推理，可能更慢且消耗更多' },
            { id: 'xhigh', model: '极高 · xhigh', api_name: '超深度推理，仅部分模型支持' },
            { id: 'max', model: '最大 · max', api_name: '最大推理强度，仅部分模型支持' }
        ];
        let selectedReasoningEffort = ['low', 'medium', 'high', 'xhigh', 'max'].includes(localStorage.getItem('reasoningEffort'))
            ? localStorage.getItem('reasoningEffort')
            : '';
        const qrModeTag = '[二维码生成]';
        const followupQuoteStart = '【引用内容】';
        const followupQuoteEnd = '【引用结束】';
        const maxFollowupQuoteChars = 4000;
        const xiaohongshuApiType = 'xiaohongshu-style';
        const xiaohongshuModeButton = document.getElementById('xiaohongshu-mode-button');
        const defaultOpenAIModel = appBootstrap.openai_model || '';
        const defaultOpenAIBaseUrl = appBootstrap.openai_base_url || '';
        const openAIProfilesStorageKey = 'openaiCompatibleApiProfiles';
        const openAISelectedProfileStorageKey = 'openaiCompatibleSelectedProfile';
        const defaultOpenAIProfileId = 'default';
        const messageDeleteBar = document.getElementById('message-delete-bar');
        const messageDeleteCount = document.getElementById('message-delete-count');
        const moveSelectedMessagesButton = document.getElementById('move-selected-messages');
        const deleteSelectedMessagesButton = document.getElementById('delete-selected-messages');
        const clearMessageSelectionButton = document.getElementById('clear-message-selection');

        let currentResponseDiv = null;
        let currentResponse = '';
        let currentReasoning = '';
        let currentToolActivities = new Map();
        let currentToolActivitiesExpanded = true;
        let currentToolActivitiesAutoCollapsed = false;
        let currentResponseChatId = null;
        let currentResponseId = null;
        let currentChatId = null;
        let chats = [];
        let adminUsers = [];
        let adminApiConfigs = [];
        let registrationEnabled = appBootstrap.registration_enabled !== false;
        const expandedAdminApiConfigIds = new Set();
        let currentUser = null;
        let authToken = localStorage.getItem('chatAuthToken') || '';
        let sessionRestorePromise = null;
        let sessionRestoreRetryTimer = 0;
        let currentResponsePersistence = 'none';
        let currentRequestUserMessage = null;
        let currentRequestTruncateFrom = -1;
        let currentGeneratedImageCount = 0;
        let imagePersistenceChain = Promise.resolve();
        let responseRecoveryTimer = 0;
        let responseResumeAttempts = 0;
        let responseRecovering = false;
        let selectedMessageIndexes = new Set();
        let attachedImages = [];
        let attachedFiles = [];
        let followupQuote = '';
        let followupSource = null;
        let selectedFollowupText = '';
        let selectedFollowupSource = null;
        let selectionFollowupTimer = 0;
        let selectingChatText = false;
        let suppressMessageAutoScroll = false;
        let scrollToBottomFrame = 0;
        let ollamaAutoLoading = false;
        let ollamaAutoLoaded = false;
        let ollamaAutoStep = '';
        let openAIProfiles = [];
        let managedOpenAIProfiles = [];
        let currentOpenAIProfileId = localStorage.getItem(openAISelectedProfileStorageKey) || defaultOpenAIProfileId;
        let webSearchPreviousSelection = null;
        let imageGenerationPreviousSelection = null;
        let contextCompactionActive = false;
        const promptedCompressionArchives = new Set();
        const chatMessagePageSize = 50;
        const responseRecoveryGraceMs = 45000;
        const contextCompressionTriggerTokens = Number(appBootstrap.context_compression_trigger_tokens) || 255_000;
        const sendIcon = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
        const stopIcon = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"><rect x="7" y="7" width="10" height="10" rx="1.5" stroke-width="2"/></svg>';
        const messageActionIcons = {
            copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M15 9V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h3"/></svg>',
            retry: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.9-4M4 4v5h5M4 13a8 8 0 0 0 14.9 4M20 20v-5h-5"/></svg>',
            edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L8 18l-4 1 1-4Z"/></svg>',
            send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><path d="M22 2 11 13M22 2l-7 20-4-9-9-4Z"/></svg>',
            cancel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17"/></svg>',
            delete: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v5M14 11v5"/></svg>',
            success: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>',
            error: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17"/></svg>'
        };
        const copiedButtonKeys = new Set();
        let copyButtonSequence = 0;

        function estimatedTextTokens(text) {
            const value = String(text || '');
            return value ? Math.max(1, Math.ceil(new TextEncoder().encode(value).length / 4)) : 0;
        }

        function parseContextSummary(content) {
            try {
                const value = typeof content === 'string' ? JSON.parse(content) : content;
                return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
            } catch (_) {
                return {};
            }
        }

        function localContextUsage(chat) {
            const allMessages = Array.isArray(chat?.messages) ? chat.messages : [];
            const checkpointIndex = allMessages.findLastIndex(message => message?.type === 'context_summary');
            const messages = checkpointIndex >= 0 ? allMessages.slice(checkpointIndex) : allMessages;
            let estimatedTokens = 3;
            let historyMessages = 0;
            let imageCount = 0;
            messages.forEach(message => {
                if (message?.type === 'context_summary') {
                    estimatedTokens += estimatedTextTokens(parseContextSummary(message.content).summary);
                    return;
                }
                if (!message || !['user', 'assistant'].includes(message.role) || message.type === 'image') return;
                historyMessages += 1;
                estimatedTokens += 4;
                if (['vision', 'rich'].includes(message.type)) {
                    const rich = parseUserRichContent(message.content);
                    estimatedTokens += estimatedTextTokens(rich.text);
                    estimatedTokens += rich.files.reduce((sum, file) => (
                        sum + (Number(file.token_estimate) || estimatedTextTokens(file.text))
                    ), 0);
                    imageCount += rich.images.length || Number(message.image_count) || 0;
                    return;
                }
                let text = String(message.content || '');
                if (message.role === 'assistant' && text.includes('[正式回答]')) text = text.split('[正式回答]').slice(1).join('[正式回答]');
                estimatedTokens += estimatedTextTokens(text);
            });
            if (!historyMessages && checkpointIndex < 0) estimatedTokens = 0;
            estimatedTokens += imageCount * 1024;
            return {
                estimated_tokens: estimatedTokens,
                history_messages: historyMessages,
                image_count: imageCount,
                compression_threshold: contextCompressionTriggerTokens,
                partial: checkpointIndex < 0 && !!chat?._hasMore,
                is_estimate: true,
                token_source: 'estimate'
            };
        }

        function compactTokenCount(value) {
            const count = Math.max(0, Number(value) || 0);
            if (count < 1000) return String(Math.round(count));
            return `${(count / 1000).toFixed(count < 10_000 ? 1 : 0)}K`;
        }

        function renderContextUsage(data = null) {
            if (!contextUsage || !contextUsageValue) return;
            const supportsHistory = ['openai', 'ollama'].includes(apiTypeSelect.value);
            contextUsage.hidden = !supportsHistory;
            if (contextCompressButton) contextCompressButton.hidden = !supportsHistory;
            if (!supportsHistory) {
                dismissContextUsagePopover();
                return;
            }
            const usage = data || { estimated_tokens: 0, history_messages: 0 };
            const tokens = Math.max(0, Number(usage.estimated_tokens) || 0);
            const messages = Math.max(0, Number(usage.history_messages) || 0);
            const threshold = Math.max(1, Number(usage.compression_threshold) || contextCompressionTriggerTokens);
            const measured = usage.is_estimate === false && usage.token_source === 'api';
            contextUsageValue.textContent = measured
                ? `${compactTokenCount(tokens)}·实测`
                : `${usage.partial ? '≥' : '≈'}${compactTokenCount(tokens)}`;
            const ratio = tokens / threshold;
            contextUsage.dataset.level = ratio >= 0.9 ? 'danger' : (ratio >= 0.7 ? 'warning' : 'normal');
            const imageNote = usage.image_count ? `，含 ${usage.image_count} 张图片` : '';
            const partialNote = usage.partial ? '；当前只按已加载消息计算，发送时会按实际请求更新' : '';
            const measuredExtras = measured
                ? `${Number(usage.cached_tokens) > 0 ? `，其中缓存 ${Number(usage.cached_tokens).toLocaleString('zh-CN')}` : ''}${Number(usage.reasoning_tokens) > 0 ? `，推理 ${Number(usage.reasoning_tokens).toLocaleString('zh-CN')}` : ''}`
                : '';
            const measuredDetail = measured
                ? (usage.has_token_breakdown
                    ? `接口返回本轮实测：输入 ${(Number(usage.prompt_tokens) || 0).toLocaleString('zh-CN')}、输出 ${(Number(usage.completion_tokens) || 0).toLocaleString('zh-CN')}、合计 ${tokens.toLocaleString('zh-CN')} tokens${measuredExtras}；`
                    : `接口返回本轮实测：合计 ${tokens.toLocaleString('zh-CN')} tokens；`)
                : `预计约 ${tokens.toLocaleString('zh-CN')} tokens，共 ${messages} 条历史消息${imageNote}${partialNote}；`;
            contextUsage.title = `${measuredDetail}达到 ${compactTokenCount(threshold)} 时会在发送前或回复完成后自动压缩，也可随时手动压缩。${measured ? '接口未返回用量时会自动回退为估算。' : 'Token 为估算值，模型真实窗口上限由所选 API 决定。'}`;
            contextUsage.setAttribute('aria-label', contextUsage.title);
            const popupText = contextUsagePopover?.querySelector('.context-usage-popover-text');
            if (popupText) popupText.textContent = contextUsage.title;
        }

        function refreshContextUsageFromChat() {
            const chat = chats.find(item => item.id === currentChatId);
            renderContextUsage(chat?._contextUsage || localContextUsage(chat));
        }

        let contextUsagePopover = null;
        let contextUsagePopoverTimer = 0;

        function dismissContextUsagePopover() {
            window.clearTimeout(contextUsagePopoverTimer);
            contextUsagePopoverTimer = 0;
            contextUsagePopover?.remove();
            contextUsagePopover = null;
            contextUsage?.setAttribute('aria-expanded', 'false');
        }

        function positionContextUsagePopover() {
            if (!contextUsagePopover || !contextUsage) return;
            const anchor = contextUsage.getBoundingClientRect();
            const popup = contextUsagePopover.getBoundingClientRect();
            const viewport = window.visualViewport;
            const viewportLeft = viewport?.offsetLeft || 0;
            const viewportTop = viewport?.offsetTop || 0;
            const viewportWidth = viewport?.width || window.innerWidth;
            const viewportHeight = viewport?.height || window.innerHeight;
            const gap = 10;
            const margin = 12;
            const left = Math.min(
                viewportLeft + viewportWidth - popup.width - margin,
                Math.max(viewportLeft + margin, anchor.left + anchor.width / 2 - popup.width / 2)
            );
            const fitsAbove = anchor.top - popup.height - gap >= viewportTop + margin;
            const top = fitsAbove
                ? anchor.top - popup.height - gap
                : Math.min(viewportTop + viewportHeight - popup.height - margin, anchor.bottom + gap);
            contextUsagePopover.style.left = `${left}px`;
            contextUsagePopover.style.top = `${Math.max(viewportTop + margin, top)}px`;
            contextUsagePopover.style.setProperty(
                '--context-popover-arrow-left',
                `${Math.min(popup.width - 22, Math.max(22, anchor.left + anchor.width / 2 - left))}px`
            );
            contextUsagePopover.classList.toggle('context-usage-popover-below', !fitsAbove);
        }

        function showContextUsagePopover() {
            if (!contextUsage?.title) return;
            if (contextUsagePopover) {
                dismissContextUsagePopover();
                return;
            }
            const popover = document.createElement('div');
            popover.className = 'context-usage-popover';
            popover.setAttribute('role', 'status');
            const text = document.createElement('span');
            text.className = 'context-usage-popover-text';
            text.textContent = contextUsage.title;
            const close = document.createElement('button');
            close.type = 'button';
            close.className = 'context-usage-popover-close';
            close.textContent = '×';
            close.title = '关闭';
            close.setAttribute('aria-label', '关闭上下文提示');
            close.addEventListener('click', event => {
                event.stopPropagation();
                dismissContextUsagePopover();
            });
            popover.append(text, close);
            document.body.appendChild(popover);
            contextUsagePopover = popover;
            contextUsage.setAttribute('aria-expanded', 'true');
            positionContextUsagePopover();
            window.requestAnimationFrame(positionContextUsagePopover);
            contextUsagePopoverTimer = window.setTimeout(dismissContextUsagePopover, 10000);
        }

        contextUsage?.setAttribute('aria-expanded', 'false');
        contextUsage?.addEventListener('click', showContextUsagePopover);
        document.addEventListener('pointerdown', event => {
            if (!contextUsagePopover || contextUsagePopover.contains(event.target) || contextUsage?.contains(event.target)) return;
            dismissContextUsagePopover();
        });
        document.addEventListener('keydown', event => {
            if (event.key === 'Escape') dismissContextUsagePopover();
        });
        window.addEventListener('resize', positionContextUsagePopover);
        window.visualViewport?.addEventListener('resize', positionContextUsagePopover);
        window.visualViewport?.addEventListener('scroll', positionContextUsagePopover);

        function setContextCompactionState(active, automatic = false) {
            contextCompactionActive = active;
            if (!contextCompressButton) return;
            contextCompressButton.classList.toggle('is-loading', active);
            contextCompressButton.disabled = active || !!currentResponseChatId;
            const label = contextCompressButton.querySelector('.context-compress-label');
            if (label) label.textContent = active ? (automatic ? '自动压缩中' : '压缩中') : '压缩上下文';
            contextCompressButton.setAttribute('aria-busy', active ? 'true' : 'false');
        }

        function requestContextCompaction() {
            if (!ensureLoggedIn() || !currentChatId || contextCompactionActive) return;
            if (currentResponseChatId) {
                showToast('请等待当前回复完成后再压缩上下文');
                return;
            }
            const apiType = apiTypeSelect.value;
            if (!['openai', 'ollama'].includes(apiType)) {
                showToast('当前 API 类型不支持上下文压缩');
                return;
            }
            const payload = {
                chat_id: currentChatId,
                api_type: apiType,
                auth_token: authToken
            };
            if (apiType === 'openai') {
                const profile = openAIRequestProfile();
                Object.assign(payload, {
                    model: openaiModelSelect.value,
                    chat_model_id: profile.chat_model_id || '',
                    openai_base_url: profile.base_url || '',
                    openai_api_key: profile.api_key || ''
                });
            } else {
                Object.assign(payload, { server: serverSelect.value, model: modelSelect.value });
            }
            setContextCompactionState(true, false);
            socket.emit('compact_context', payload);
        }

        contextCompressButton?.addEventListener('click', requestContextCompaction);

        function setMessageActionIcon(button, icon, label) {
            button.innerHTML = messageActionIcons[icon];
            button.dataset.messageActionIcon = icon;
            button.title = label;
            button.setAttribute('aria-label', label);
        }

        function showCopiedButton(button) {
            button.innerHTML = button.dataset.messageActionIcon
                ? messageActionIcons.success
                : `${messageActionIcons.success}<span>已复制</span>`;
            button.classList.add('message-action-success');
            button.classList.remove('message-action-error');
            button.title = '已复制，点击可再次复制';
            button.setAttribute('aria-label', button.title);
        }

        function initializeCopyButton(button, key = '') {
            button.dataset.copyButtonKey = key || `page-copy-${++copyButtonSequence}`;
            if (copiedButtonKeys.has(button.dataset.copyButtonKey)) showCopiedButton(button);
        }

        function showToast(message, type = 'error', duration = 3800) {
            let region = document.getElementById('toast-region');
            if (!region) {
                region = document.createElement('div');
                region.id = 'toast-region';
                region.className = 'toast-region';
                region.setAttribute('aria-live', 'polite');
                document.body.appendChild(region);
            }
            while (region.children.length >= 3) region.firstElementChild?.remove();
            const toast = document.createElement('button');
            toast.type = 'button';
            toast.className = `app-toast app-toast-${type}`;
            toast.textContent = String(message || '操作未完成');
            toast.title = '点击关闭';
            const dismiss = () => {
                if (!toast.isConnected) return;
                toast.classList.add('app-toast-leaving');
                window.setTimeout(() => toast.remove(), 180);
            };
            toast.addEventListener('click', dismiss);
            region.appendChild(toast);
            positionToastRegion();
            window.requestAnimationFrame(positionToastRegion);
            window.setTimeout(positionToastRegion, 120);
            window.setTimeout(dismiss, duration);
        }

        function positionToastRegion() {
            const region = document.getElementById('toast-region');
            const composer = document.querySelector('.input-container');
            if (!region || !composer) return;
            const viewport = window.visualViewport;
            const visibleBottom = (viewport?.offsetTop || 0) + (viewport?.height || window.innerHeight);
            const composerTop = composer.getBoundingClientRect().top;
            region.style.bottom = `${Math.max(12, visibleBottom - composerTop + 10)}px`;
        }

        window.addEventListener('resize', positionToastRegion);
        window.visualViewport?.addEventListener('resize', positionToastRegion);

        function confirmAction(message, title = '确认操作', confirmLabel = '确认', danger = true) {
            const dialog = document.getElementById('action-confirm-dialog');
            const confirmButton = document.getElementById('action-confirm-button');
            document.getElementById('action-confirm-title').textContent = title;
            document.getElementById('action-confirm-message').textContent = message;
            confirmButton.textContent = confirmLabel;
            confirmButton.classList.toggle('danger-button', danger);
            confirmButton.classList.toggle('primary-confirm-button', !danger);
            dialog.returnValue = '';
            dialog.showModal();
            return new Promise(resolve => {
                dialog.addEventListener('close', () => resolve(dialog.returnValue === 'confirm'), { once: true });
            });
        }

        // 服务器模型数据
        const serverModels = normalizeModelMap(appBootstrap.server_models || {});
        const sharedAvailableModels = normalizeModelMap(appBootstrap.available_models || {});
        const initialServers = normalizeServerList(appBootstrap.servers || []);

        if (!socketClientAvailable) {
            const warning = document.createElement('div');
            warning.className = 'dependency-warning';
            warning.setAttribute('role', 'alert');
            warning.textContent = '实时连接组件加载失败，聊天发送暂不可用。请检查网络并刷新页面。';
            document.body.appendChild(warning);
        }

        // Pollinations模型数据
        let pollinationsModels = {
            text_models: [],
            image_models: []
        };

        /**
         * 自动滚动到最新消息
         * 使用多种方法确保滚动生效
         */
        function scrollToBottom() {
            if (scrollToBottomFrame) return;
            scrollToBottomFrame = requestAnimationFrame(() => {
                scrollToBottomFrame = 0;
                messagesDiv.scrollTop = messagesDiv.scrollHeight;
            });
        }

        /**
         * 更新字符计数器函数
         * 这个函数负责更新输入框的字符计数显示
         * @param {HTMLElement} inputElement - 输入框元素
         * @param {HTMLElement} counterElement - 字符计数器元素
         */
        function updateCharCount(inputElement, counterElement) {
            const maxLength = inputElement.getAttribute('maxlength');
            const currentLength = inputElement.value.length;
            if (!maxLength) {
                counterElement.textContent = currentLength ? `${currentLength}字 / 建议1394字` : '建议1394字';
                counterElement.style.color = '#888';
                return;
            }
            counterElement.textContent = `${currentLength}/${maxLength}`;

            // 当接近最大字符数时改变颜色提醒用户
            if (currentLength > maxLength * 0.9) {
                counterElement.style.color = '#e74c3c';
            } else {
                counterElement.style.color = '#888';
            }
        }

        userInput.addEventListener('input', () => updateCharCount(userInput, document.getElementById('char-counter')));
        userInput.addEventListener('paste', event => {
            const files = Array.from(event.clipboardData?.items || [])
                .filter(item => item.type?.startsWith('image/'))
                .map(item => item.getAsFile())
                .filter(Boolean);
            if (!files.length) return;
            event.preventDefault();
            files.forEach(file => attachImageFile(file).catch(error => {
                console.warn('attach image failed:', error);
                showToast(error.message || '图片粘贴失败，请换一张图重试');
            }));
        });
        imageUploadButton?.addEventListener('click', () => imageFileInput?.click());
        document.getElementById('image-upload-button-bar')?.addEventListener('click', () => imageFileInput?.click());
        imageFileInput?.addEventListener('change', async () => {
            for (const file of Array.from(imageFileInput.files || [])) {
                try {
                    await attachSelectedFile(file);
                } catch (error) {
                    console.warn('upload attachment failed:', error);
                    showToast(error.message || '附件上传失败，请重试');
                }
            }
            imageFileInput.value = '';
        });

        function setModeButtonActive(button, active) {
            if (!button) return;
            button.classList.toggle('active', active);
            button.setAttribute('aria-pressed', active ? 'true' : 'false');
            if (button.classList.contains('toolbox-option')) {
                button.setAttribute('aria-checked', active ? 'true' : 'false');
                syncToolboxButtonState();
            }
        }

        function syncToolboxButtonState() {
            if (!toolboxButton) return;
            const hasActiveTool = toolboxOptionButtons.some(button => button.classList.contains('active'));
            toolboxButton.classList.toggle('has-active', hasActiveTool);
            toolboxButton.title = hasActiveTool ? '打开工具箱（已有工具启用）' : '打开工具箱';
            toolboxButton.setAttribute('aria-label', toolboxButton.title);
        }

        function positionToolbox() {
            if (!toolboxButton || !toolboxPanel || toolboxPanel.hidden) return;
            const trigger = toolboxButton.getBoundingClientRect();
            const panelWidth = toolboxPanel.offsetWidth;
            const panelHeight = toolboxPanel.offsetHeight;
            const margin = 8;
            const left = Math.min(
                Math.max(margin, trigger.left + trigger.width - panelWidth),
                window.innerWidth - panelWidth - margin
            );
            const above = trigger.top - panelHeight - margin;
            const top = above >= margin
                ? above
                : Math.min(trigger.bottom + margin, window.innerHeight - panelHeight - margin);
            toolboxPanel.style.left = `${Math.max(margin, left)}px`;
            toolboxPanel.style.top = `${Math.max(margin, top)}px`;
        }

        function openToolbox() {
            if (!toolboxPanel || !toolboxButton) return;
            closeSearchModelPicker();
            toolboxPanel.hidden = false;
            toolboxButton.setAttribute('aria-expanded', 'true');
            positionToolbox();
        }

        function closeToolbox() {
            if (!toolboxPanel || !toolboxButton) return;
            toolboxPanel.hidden = true;
            toolboxButton.setAttribute('aria-expanded', 'false');
        }

        function setXiaohongshuModeActive(active) {
            setModeButtonActive(xiaohongshuModeButton, active);
        }

        function updateWebSearchButton() {
            if (!webSearchModeButton) return;
            webSearchModeButton.title = `使用 ${webSearchModel} 联网搜索`;
            webSearchModeButton.setAttribute('aria-label', `联网搜索，当前模型 ${webSearchModel}`);
        }

        function updateXSearchButton() {
            if (!xSearchModeButton) return;
            const label = xSearchAvailable
                ? `使用 ${xSearchModel} 搜索 X`
                : 'X 搜索，管理员尚未配置 Grok 文本模型';
            xSearchModeButton.title = label;
            xSearchModeButton.setAttribute('aria-label', label);
        }

        function selectedSearchOption(mode) {
            const options = mode === 'reasoning'
                ? availableReasoningOptions()
                : (mode === 'x' ? xSearchModels : (mode === 'image' ? imageGenerationModels : webSearchModels));
            if (mode === 'reasoning') {
                return options.find(item => item.id === effectiveReasoningEffort()) || options[0];
            }
            const selectedId = mode === 'x'
                ? selectedXSearchModelId
                : (mode === 'image' ? selectedImageGenerationModelId : selectedWebSearchModelId);
            return options.find(item => item.id === selectedId) || options[0] || null;
        }

        function closeSearchModelPicker() {
            if (!searchModelPicker) return;
            searchModelPicker.hidden = true;
            searchModelPicker.removeAttribute('data-mode');
            reasoningModeButton?.setAttribute('aria-expanded', 'false');
        }

        function isGoogleAgentOption(model, profile) {
            if (profile.chat_models?.find(item => item.model === model)?.agent_api) return true;
            if (profile.managed) return false;
            try {
                const url = new URL(profile.base_url || defaultOpenAIBaseUrl);
                return url.protocol === 'https:' && url.hostname === 'generativelanguage.googleapis.com'
                    && (!url.port || url.port === '443') && !url.username && !url.password
                    && /^\/v1beta\/openai(?:\/v1)?(?:\/(?:chat\/completions|models))?\/?$/.test(url.pathname)
                    && model.replace(/^models\//, '') === 'antigravity-preview-09-2026';
            } catch { return false; }
        }

        const acknowledgedAgentProfiles = new Set();

        function currentGoogleAgentModel() {
            return apiTypeSelect.value === 'openai' && isGoogleAgentOption(openaiModelSelect.value, currentOpenAIProfile());
        }

        async function ensureAgentConsent() {
            if (!currentGoogleAgentModel()) return true;
            const signature = `${currentUser?.id}:${currentOpenAIProfileId}:${openaiModelSelect.value}`;
            const key = `agentConsent:v2:${signature}`;
            let seen = acknowledgedAgentProfiles.has(key);
            try { seen ||= sessionStorage.getItem(key) === 'yes'; } catch {}
            if (seen) return true;
            if (document.getElementById('action-confirm-dialog')?.open) return false;
            const accepted = await confirmAction(
                '这是 Google 托管 Agent，每轮新建 Google 云端隔离环境，可能搜索、读写云端文件及执行代码，消耗 Token 与工具额度。单次 50,000 Token 为软预算，单步可超出。为支持中止会暂存任务，结束后尝试回收本轮环境和记录；不挂载本机文件或账号。是否开始？',
                '首次使用 Agent：额度与数据提示', '了解并开始', false
            );
            if (!accepted || signature !== `${currentUser?.id}:${currentOpenAIProfileId}:${openaiModelSelect.value}`) return false;
            acknowledgedAgentProfiles.add(key);
            try { sessionStorage.setItem(key, 'yes'); } catch {}
            return true;
        }

        function currentGoogleLiveModel() {
            if (apiTypeSelect.value !== 'openai') return '';
            const profile = currentOpenAIProfile();
            const selected = profile.chat_models?.find(item => item.model === openaiModelSelect.value);
            if (selected?.live_api) return selected.model.replace(/^models\//, '');
            if (profile.managed) return '';
            try {
                const url = new URL(profile.base_url || defaultOpenAIBaseUrl);
                const model = openaiModelSelect.value.replace(/^models\//, '');
                return url.protocol === 'https:' && url.hostname === 'generativelanguage.googleapis.com'
                    && (!url.port || url.port === '443') && !url.username && !url.password
                    && /^\/v1beta\/openai(?:\/v1)?(?:\/(?:chat\/completions|models))?\/?$/.test(url.pathname)
                    && ['gemini-3.8-live', 'gemini-3.8-live-extended-thinking'].includes(model) ? model : '';
            } catch { return ''; }
        }

        function currentGoogleReasoningEfforts() {
            if (apiTypeSelect.value !== 'openai') return null;
            if (currentGoogleAgentModel()) return [];
            const live = currentGoogleLiveModel();
            if (live) return live.endsWith('-extended-thinking') ? ['low', 'medium', 'high'] : [];
            const profile = currentOpenAIProfile();
            const model = profile.chat_models?.find(item => item.model === openaiModelSelect.value);
            return Array.isArray(model?.reasoning_efforts) ? model.reasoning_efforts : null;
        }

        function googleReasoningStorageKey() {
            return `googleReasoning:${currentOpenAIProfileId}:${openaiModelSelect.value}`;
        }

        function availableReasoningOptions() {
            const efforts = currentGoogleReasoningEfforts();
            if (currentGoogleLiveModel() === 'gemini-3.8-live-extended-thinking') {
                return reasoningOptions.filter(item => efforts.includes(item.id));
            }
            return efforts === null ? reasoningOptions : reasoningOptions.filter(item => !item.id || efforts.includes(item.id));
        }

        function effectiveReasoningEffort() {
            const efforts = currentGoogleReasoningEfforts();
            if (efforts === null) return selectedReasoningEffort;
            const saved = localStorage.getItem(googleReasoningStorageKey()) || '';
            return efforts.includes(saved) ? saved
                : (currentGoogleLiveModel() === 'gemini-3.8-live-extended-thinking' ? 'low' : '');
        }

        function renderGoogleThinkingPanel() {
            const panel = document.getElementById('google-thinking-panel');
            if (!panel) return;
            const efforts = currentGoogleReasoningEfforts();
            panel.hidden = !efforts?.length;
            document.getElementById('openai-options').classList.toggle('has-google-thinking', !panel.hidden);
            const options = document.getElementById('google-thinking-options');
            options.replaceChildren();
            if (panel.hidden) return;
            availableReasoningOptions().forEach(option => {
                const label = document.createElement('label');
                label.className = 'google-thinking-option';
                const radio = document.createElement('input');
                radio.type = 'radio';
                radio.name = 'google-thinking-effort';
                radio.value = option.id;
                radio.checked = option.id === effectiveReasoningEffort();
                const text = document.createElement('span');
                const title = document.createElement('strong');
                title.textContent = option.model;
                const hint = document.createElement('small');
                hint.textContent = option.api_name;
                text.append(title, hint);
                radio.addEventListener('change', () => {
                    localStorage.setItem(googleReasoningStorageKey(), option.id);
                    // Keep the focused radio in place for keyboard navigation.
                    updateReasoningButton(false);
                });
                label.append(radio, text);
                options.appendChild(label);
            });
        }

        function updateReasoningButton(renderPanel = true) {
            if (!reasoningModeButton || !reasoningModeLabel) return;
            const effort = effectiveReasoningEffort();
            const option = reasoningOptions.find(item => item.id === effort) || reasoningOptions[0];
            reasoningModeLabel.textContent = currentGoogleAgentModel() ? 'Agent 自动规划' : `推理 ${option.model}`;
            reasoningModeButton.classList.toggle('active', Boolean(effort));
            reasoningModeButton.setAttribute('aria-label', `推理强度：${option.model}`);
            reasoningModeButton.title = effort
                ? `推理强度：${option.model}；上游不支持时会返回错误`
                : '推理强度：自动（不发送额外参数）';
            reasoningModeButton.disabled = apiTypeSelect.value !== 'openai' || currentGoogleAgentModel();
            reasoningModeButton.hidden = currentGoogleAgentModel();
            const agentNotice = document.getElementById('google-agent-notice');
            if (agentNotice) agentNotice.hidden = !currentGoogleAgentModel();
            const budgetLabel = document.getElementById('agent-token-budget');
            if (budgetLabel) budgetLabel.textContent = Number(appBootstrap.agent_token_budget || 50000).toLocaleString('zh-CN');
            if (currentGoogleAgentModel()) {
                reasoningModeButton.title = 'Google 托管 Agent 自行规划，不接受聊天推理档位';
                reasoningModeButton.setAttribute('aria-label', reasoningModeButton.title);
            }
            const liveNotice = document.getElementById('google-live-notice');
            if (liveNotice) {
                const liveModel = currentGoogleLiveModel();
                liveNotice.hidden = !liveModel;
                liveNotice.textContent = (liveModel === 'gemini-3.8-live-extended-thinking'
                    ? '此模型必须指定思考程度，默认低 · low。' : '')
                    + 'Live 原生通道 · 文字转录，不播放语音；上游仍可能消耗音频额度。';
            }
            if (renderPanel) renderGoogleThinkingPanel();
        }

        function chooseSearchModel(mode, option) {
            if (!option) return;
            if (mode === 'reasoning') {
                if (currentGoogleReasoningEfforts() !== null) {
                    localStorage.setItem(googleReasoningStorageKey(), option.id);
                } else {
                    selectedReasoningEffort = option.id;
                    localStorage.setItem('reasoningEffort', selectedReasoningEffort);
                }
                updateReasoningButton();
            } else if (mode === 'x') {
                selectedXSearchModelId = option.id;
                xSearchModel = option.model;
                updateXSearchButton();
                activateXSearchMode();
            } else if (mode === 'image') {
                selectedImageGenerationModelId = option.id;
                imageGenerationModel = option.model;
                updateImageGenerationButton();
                activateImageGenerationMode();
            } else {
                selectedWebSearchModelId = option.id;
                webSearchModel = option.model;
                updateWebSearchButton();
                activateWebSearchMode();
            }
            closeSearchModelPicker();
            userInput.focus();
        }

        function positionSearchModelPicker(button) {
            if (!searchModelPicker || !button) return;
            const rect = button.getBoundingClientRect();
            const width = Math.min(360, window.innerWidth - 16);
            searchModelPicker.style.width = `${width}px`;
            searchModelPicker.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - width - 8))}px`;
            searchModelPicker.style.top = '8px';
            const height = searchModelPicker.getBoundingClientRect().height;
            const top = rect.top - height - 8;
            searchModelPicker.style.top = `${top >= 8 ? top : Math.min(window.innerHeight - height - 8, rect.bottom + 8)}px`;
        }

        function openSearchModelPicker(mode) {
            const options = mode === 'reasoning'
                ? availableReasoningOptions()
                : (mode === 'x' ? xSearchModels : (mode === 'image' ? imageGenerationModels : webSearchModels));
            if (!options.length) {
                showToast(mode === 'x'
                    ? '管理员尚未配置 X 搜索模型'
                    : (mode === 'image' ? '管理员尚未配置画图模型' : '管理员尚未配置联网搜索模型'));
                return;
            }
            searchModelPickerTitle.textContent = mode === 'reasoning'
                ? '选择推理强度'
                : (mode === 'x'
                ? '选择 X 搜索模型'
                : (mode === 'image' ? '选择画图模型' : '选择联网模型'));
            searchModelPickerOptions.replaceChildren();
            const selected = selectedSearchOption(mode);
            options.forEach((option, index) => {
                const button = document.createElement('button');
                button.type = 'button';
                button.className = 'search-model-picker-option';
                button.setAttribute('aria-label', `${index + 1}. ${option.model}，${mode === 'reasoning' ? option.api_name : `接口 ${option.api_name}`}`);
                button.classList.toggle('selected', option.id === selected?.id);
                button.setAttribute('aria-pressed', option.id === selected?.id ? 'true' : 'false');
                const order = document.createElement('span');
                order.className = 'search-model-order';
                order.textContent = String(index + 1);
                const text = document.createElement('span');
                text.className = 'search-model-option-text';
                const model = document.createElement('strong');
                model.textContent = option.model;
                const api = document.createElement('small');
                api.textContent = option.api_name;
                text.append(model, api);
                const check = document.createElement('span');
                check.className = 'search-model-check';
                check.textContent = option.id === selected?.id ? '✓' : '';
                button.append(order, text, check);
                button.addEventListener('click', () => chooseSearchModel(mode, option));
                searchModelPickerOptions.appendChild(button);
            });
            const active = mode === 'reasoning'
                ? false
                : (mode === 'x'
                ? xSearchModeButton?.classList.contains('active')
                : (mode === 'image'
                    ? imageGenerationModeButton?.classList.contains('active')
                    : webSearchModeButton?.classList.contains('active')));
            const disableButton = document.getElementById('disable-search-mode');
            disableButton.hidden = !active;
            disableButton.textContent = mode === 'image' ? '关闭画图模式' : '关闭搜索模式';
            searchModelPicker.dataset.mode = mode;
            searchModelPicker.hidden = false;
            if (mode === 'reasoning') reasoningModeButton?.setAttribute('aria-expanded', 'true');
            positionSearchModelPicker(mode === 'reasoning'
                ? reasoningModeButton
                : (mode === 'x'
                ? xSearchModeButton
                : (mode === 'image' ? imageGenerationModeButton : webSearchModeButton)));
        }

        function activateWebSearchMode() {
            if (imageGenerationModeButton?.classList.contains('active')) deactivateImageGenerationMode();
            if (xSearchModeButton?.classList.contains('active')) deactivateXSearchMode(false);
            if (!webSearchModeButton?.classList.contains('active')) {
                webSearchPreviousSelection = {
                    apiType: apiTypeSelect.value,
                    openAIModel: openaiModelSelect.value
                };
            }
            setModeButtonActive(webSearchModeButton, true);
            setXiaohongshuModeActive(false);
            if (apiTypeSelect.value !== 'openai') {
                apiTypeSelect.value = 'openai';
                apiTypeSelect.dispatchEvent(new Event('change', { bubbles: true }));
            }
        }

        function activateXSearchMode() {
            if (!xSearchAvailable) {
                showToast('管理员尚未配置 X 搜索接口和 Grok 文本模型');
                return;
            }
            if (imageGenerationModeButton?.classList.contains('active')) deactivateImageGenerationMode();
            if (webSearchModeButton?.classList.contains('active')) deactivateWebSearchMode(false);
            if (!xSearchModeButton?.classList.contains('active')) {
                webSearchPreviousSelection = {
                    apiType: apiTypeSelect.value,
                    openAIModel: openaiModelSelect.value
                };
            }
            setModeButtonActive(xSearchModeButton, true);
            setXiaohongshuModeActive(false);
            if (apiTypeSelect.value !== 'openai') {
                apiTypeSelect.value = 'openai';
                apiTypeSelect.dispatchEvent(new Event('change', { bubbles: true }));
            }
        }

        function deactivateXSearchMode(restoreSelection = true) {
            const previous = webSearchPreviousSelection;
            webSearchPreviousSelection = null;
            setModeButtonActive(xSearchModeButton, false);
            if (!restoreSelection || !previous) return;
            if (previous.openAIModel) {
                if (!Array.from(openaiModelSelect.options).some(option => option.value === previous.openAIModel)) {
                    openaiModelSelect.add(new Option(previous.openAIModel, previous.openAIModel));
                }
                openaiModelSelect.value = previous.openAIModel;
                syncSearchableSelect(openaiModelSelect);
                openaiModelSelect.dispatchEvent(new Event('change', { bubbles: true }));
            }
            if (previous.apiType !== apiTypeSelect.value) {
                apiTypeSelect.value = previous.apiType;
                setXiaohongshuModeActive(previous.apiType === xiaohongshuApiType);
                apiTypeSelect.dispatchEvent(new Event('change', { bubbles: true }));
            }
        }

        function deactivateWebSearchMode(restoreSelection = true) {
            const previous = webSearchPreviousSelection;
            webSearchPreviousSelection = null;
            setModeButtonActive(webSearchModeButton, false);
            if (!restoreSelection || !previous) return;
            if (previous.openAIModel) {
                if (!Array.from(openaiModelSelect.options).some(option => option.value === previous.openAIModel)) {
                    openaiModelSelect.add(new Option(previous.openAIModel, previous.openAIModel));
                }
                openaiModelSelect.value = previous.openAIModel;
                syncSearchableSelect(openaiModelSelect);
                openaiModelSelect.dispatchEvent(new Event('change', { bubbles: true }));
            }
            if (previous.apiType !== apiTypeSelect.value) {
                apiTypeSelect.value = previous.apiType;
                setXiaohongshuModeActive(previous.apiType === xiaohongshuApiType);
                apiTypeSelect.dispatchEvent(new Event('change', { bubbles: true }));
            }
        }

        function updateImageGenerationButton() {
            if (!imageGenerationModeButton || !imageGenerationModelSelect) return;
            imageGenerationModelSelect.replaceChildren();
            if (imageGenerationAvailable) {
                imageGenerationModels.forEach(option => imageGenerationModelSelect.add(new Option(option.model, option.id)));
                imageGenerationModelSelect.value = selectedImageGenerationModelId;
            } else {
                imageGenerationModelSelect.add(new Option('管理员尚未配置', ''));
            }
            const label = imageGenerationAvailable
                ? `AI 画图，当前模型 ${imageGenerationModel}`
                : 'AI 画图，管理员尚未配置接口和模型';
            imageGenerationModeButton.title = label;
            imageGenerationModeButton.setAttribute('aria-label', label);
        }

        function activateImageGenerationMode() {
            if (!imageGenerationAvailable) {
                showToast('管理员尚未配置画图接口和模型');
                return;
            }
            if (!imageGenerationModeButton?.classList.contains('active')) {
                imageGenerationPreviousSelection = { apiType: apiTypeSelect.value };
            }
            if (webSearchModeButton?.classList.contains('active')) deactivateWebSearchMode(false);
            if (xSearchModeButton?.classList.contains('active')) deactivateXSearchMode(false);
            modeToggleButtons.forEach(button => {
                if (button !== imageGenerationModeButton) setModeButtonActive(button, false);
            });
            setFollowupQuote('');
            setXiaohongshuModeActive(false);
            setModeButtonActive(imageGenerationModeButton, true);
            apiTypeSelect.value = imageGenerationApiType;
            apiTypeSelect.dispatchEvent(new Event('change', { bubbles: true }));
        }

        function deactivateImageGenerationMode(restoreSelection = true) {
            const previous = imageGenerationPreviousSelection;
            imageGenerationPreviousSelection = null;
            setModeButtonActive(imageGenerationModeButton, false);
            if (!restoreSelection || apiTypeSelect.value !== imageGenerationApiType) return;
            const nextApiType = previous?.apiType && previous.apiType !== imageGenerationApiType
                ? previous.apiType
                : 'openai';
            apiTypeSelect.value = nextApiType;
            setXiaohongshuModeActive(nextApiType === xiaohongshuApiType);
            apiTypeSelect.dispatchEvent(new Event('change', { bubbles: true }));
        }

        modeToggleButtons.forEach(button => {
            button.addEventListener('click', () => {
                const active = !button.classList.contains('active');
                if (button === webSearchModeButton) {
                    openSearchModelPicker('web');
                } else if (button === xSearchModeButton) {
                    openSearchModelPicker('x');
                } else if (button === imageGenerationModeButton) {
                    openSearchModelPicker('image');
                } else {
                    if (active && imageGenerationModeButton?.classList.contains('active')) deactivateImageGenerationMode();
                    setModeButtonActive(button, active);
                }
                if (button.dataset.apiType === xiaohongshuApiType) {
                    if (active && webSearchModeButton?.classList.contains('active')) deactivateWebSearchMode(false);
                    if (active && xSearchModeButton?.classList.contains('active')) deactivateXSearchMode(false);
                    if (active && imageGenerationModeButton?.classList.contains('active')) deactivateImageGenerationMode(false);
                    active ? showApiType(xiaohongshuApiType) : showGeneralChat();
                }
                userInput.focus();
            });
            setModeButtonActive(button, false);
        });
        toolboxButton?.addEventListener('click', () => {
            toolboxPanel?.hidden ? openToolbox() : closeToolbox();
        });
        toolboxOptionButtons.forEach(button => button.addEventListener('click', closeToolbox));
        reasoningModeButton?.addEventListener('click', () => openSearchModelPicker('reasoning'));
        document.getElementById('close-search-model-picker')?.addEventListener('click', closeSearchModelPicker);
        document.getElementById('disable-search-mode')?.addEventListener('click', () => {
            const mode = searchModelPicker?.dataset.mode;
            if (mode === 'x') deactivateXSearchMode();
            else if (mode === 'web') deactivateWebSearchMode();
            else if (mode === 'image') deactivateImageGenerationMode();
            closeSearchModelPicker();
        });
        document.addEventListener('pointerdown', event => {
            if (searchModelPicker && !searchModelPicker.hidden
                && !searchModelPicker.contains(event.target)
                && !event.target.closest('#web-search-mode-button, #x-search-mode-button, #image-generation-mode-button, #reasoning-mode-button')) {
                closeSearchModelPicker();
            }
            if (toolboxPanel && !toolboxPanel.hidden
                && !toolboxPanel.contains(event.target)
                && !event.target.closest('#toolbox-button')) {
                closeToolbox();
            }
        });
        document.addEventListener('keydown', event => {
            if (event.key !== 'Escape') return;
            if (searchModelPicker && !searchModelPicker.hidden) closeSearchModelPicker();
            if (toolboxPanel && !toolboxPanel.hidden) {
                closeToolbox();
                toolboxButton?.focus();
            }
        });
        window.addEventListener('resize', () => {
            closeSearchModelPicker();
            closeToolbox();
            document.querySelectorAll('.generated-image-message .generated-image')
                .forEach(img => syncSingleGeneratedImageWidth(img.closest('.generated-image-message'), img));
        });
        updateWebSearchButton();
        updateXSearchButton();
        updateImageGenerationButton();
        updateReasoningButton();

        function selectedModeTags() {
            return modeToggleButtons
                .filter(button => button.classList.contains('active'))
                .map(button => button.dataset.modeTag)
                .filter(Boolean);
        }

        function selectedModeLabel(tags) {
            return tags.map(tag => tag.replace(/^\[|\]$/g, '')).join('、');
        }

        function messageWithModes(message, tags) {
            if (!tags.length) return message;
            return message ? `${message}\n\n${tags.join(' ')}` : tags.join(' ');
        }

        function qrCodeImageUrl(text) {
            return `https://api.qrserver.com/v1/create-qr-code/?size=360x360&format=png&data=${encodeURIComponent(text)}`;
        }

        function authHeaders() {
            return authToken ? { 'Authorization': `Bearer ${authToken}` } : {};
        }

        async function apiJson(url, options = {}) {
            const response = await fetch(url, {
                ...options,
                headers: {
                    'Content-Type': 'application/json',
                    ...authHeaders(),
                    ...(options.headers || {})
                }
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok || data.ok === false) {
                const error = new Error(data.error || `请求失败 ${response.status}`);
                error.status = response.status;
                error.authExpired = data.auth_expired === true;
                throw error;
            }
            return data;
        }

        function setAuthStatus(message, ok = false) {
            const status = document.getElementById('auth-status');
            status.textContent = message || '';
            status.className = 'auth-status' + (ok ? ' auth-status-ok' : ' auth-status-error');
        }

        function setCurrentUser(user, token = authToken) {
            document.getElementById('chat-search-dialog')?.close();
            currentUser = user || null;
            authToken = token || '';
            if (authToken) localStorage.setItem('chatAuthToken', authToken);
            else localStorage.removeItem('chatAuthToken');
            document.getElementById('auth-form').classList.remove('auth-restoring');
            document.getElementById('auth-form').style.display = currentUser ? 'none' : 'block';
            document.getElementById('auth-user').style.display = currentUser ? 'flex' : 'none';
            document.getElementById('auth-username').textContent = currentUser ? `当前：${currentUser.username}${currentUser.is_admin ? ' · 管理员' : ''}` : '';
            document.getElementById('admin-users-button').style.display = currentUser?.is_admin ? 'inline-flex' : 'none';
            if (!currentUser?.is_admin) document.getElementById('admin-users-dialog')?.close();
            setAuthStatus(currentUser ? '已登录，对话会自动保存' : '请先登录或注册', !!currentUser);
            document.getElementById('auth-panel').classList.toggle('auth-panel-attention', !currentUser);
            updateRegistrationUi();
        }

        function updateRegistrationUi() {
            const button = document.getElementById('register-button');
            if (!button) return;
            // 暂停注册时仍允许点击，由 registerUser() 给出明确提示。
            button.classList.toggle('registration-paused', !registrationEnabled);
            button.setAttribute('aria-disabled', registrationEnabled ? 'false' : 'true');
            button.title = registrationEnabled ? '创建新账户' : '管理员已暂停新用户注册';
        }

        function latestUpdateNotices() {
            return (Array.isArray(appBootstrap.latest_updates) ? appBootstrap.latest_updates : [])
                .filter(item => item && typeof item.id === 'string' && typeof item.text === 'string')
                .slice(0, 3);
        }

        function updateNoticeSeenKey() {
            const userKey = currentUser?.id || currentUser?.username;
            return userKey ? `aiAssistantSeenUpdate:${userKey}` : '';
        }

        function closeUpdateNotice() {
            const dialog = document.getElementById('update-notice-dialog');
            const latest = latestUpdateNotices()[0];
            const key = updateNoticeSeenKey();
            if (latest && key) {
                try {
                    localStorage.setItem(key, latest.id);
                } catch {}
            }
            if (dialog?.open) dialog.close();
        }

        function maybeShowUpdateNotice() {
            if (!currentUser) return;
            const updates = latestUpdateNotices();
            const dialog = document.getElementById('update-notice-dialog');
            const list = document.getElementById('update-notice-list');
            const key = updateNoticeSeenKey();
            if (!updates.length || !dialog || !list || !key) return;
            try {
                if (localStorage.getItem(key) === updates[0].id) return;
            } catch {}
            list.replaceChildren();
            updates.forEach(update => {
                const item = document.createElement('li');
                item.textContent = update.text;
                list.appendChild(item);
            });
            if (!dialog.open) dialog.showModal();
        }

        document.getElementById('close-update-notice')?.addEventListener('click', closeUpdateNotice);
        document.getElementById('acknowledge-update-notice')?.addEventListener('click', closeUpdateNotice);
        document.getElementById('update-notice-dialog')?.addEventListener('cancel', event => {
            event.preventDefault();
            closeUpdateNotice();
        });

        function showLoginPrompt(message = '请先登录或注册，才能发送并保存对话') {
            setAuthStatus(message);
            document.getElementById('auth-panel').classList.add('auth-panel-attention');
            setMobileSidebarOpen(true);
            window.setTimeout(() => document.getElementById('auth-username-input').focus(), 180);
        }

        function authFormValues() {
            return {
                username: document.getElementById('auth-username-input').value.trim(),
                pin: document.getElementById('auth-pin-input').value.trim()
            };
        }

        async function loginUser() {
            const loginButton = document.getElementById('login-button');
            if (loginButton?.disabled) return;
            loginButton.disabled = true;
            loginButton.classList.add('auth-button-loading');
            loginButton.setAttribute('aria-label', '正在登录');
            try {
                const data = await apiJson('/api/auth/login', { method: 'POST', body: JSON.stringify(authFormValues()) });
                setCurrentUser(data.user, data.token);
                await loadChats();
                closeSidebarOnMobile();
                maybeShowUpdateNotice();
            } catch (error) {
                showLoginPrompt(error.message);
            } finally {
                loginButton.disabled = false;
                loginButton.classList.remove('auth-button-loading');
                loginButton.setAttribute('aria-label', '登录');
            }
        }

        async function registerUser() {
            if (!registrationEnabled) {
                showLoginPrompt('管理员已暂停新用户注册');
                return;
            }
            try {
                const data = await apiJson('/api/auth/register', { method: 'POST', body: JSON.stringify(authFormValues()) });
                setCurrentUser(data.user, data.token);
                await loadChats();
                closeSidebarOnMobile();
                maybeShowUpdateNotice();
            } catch (error) {
                showLoginPrompt(error.message);
            }
        }

        async function logoutUser(revokeToken = true) {
            try {
                if (revokeToken && authToken) await apiJson('/api/auth/logout', { method: 'POST' });
            } catch (error) {
                console.warn('退出登录时撤销令牌失败:', error);
            } finally {
                setCurrentUser(null, '');
                chats = [];
                currentChatId = null;
                messagesDiv.innerHTML = '';
                userInput.value = '';
                setAttachedContent([], []);
                setFollowupQuote('');
                updateCharCount(userInput, document.getElementById('char-counter'));
                updateChatList();
                renderContextUsage();
            }
        }

        function openDeleteAccountDialog() {
            const dialog = document.getElementById('delete-account-dialog');
            const pinInput = document.getElementById('delete-account-pin');
            document.getElementById('delete-account-status').textContent = '';
            pinInput.value = '';
            dialog.showModal();
            window.setTimeout(() => pinInput.focus(), 50);
        }

        async function deleteCurrentAccount() {
            const status = document.getElementById('delete-account-status');
            const pin = document.getElementById('delete-account-pin').value.trim();
            try {
                await apiJson('/api/auth/account', { method: 'DELETE', body: JSON.stringify({ pin }) });
                document.getElementById('delete-account-dialog').close();
                await logoutUser(false);
                showLoginPrompt('账户及全部对话已删除，你可以重新注册');
            } catch (error) {
                status.textContent = error.message;
                status.className = 'auth-status auth-status-error';
            }
        }

        function setAdminApiStatus(message = '', error = false) {
            const status = document.getElementById('admin-api-status');
            status.textContent = message;
            status.className = 'admin-users-status' + (error ? ' admin-users-status-error' : '');
        }

        function resetAdminApiForm() {
            document.getElementById('admin-api-form').reset();
            document.getElementById('admin-api-id').value = '';
            document.getElementById('admin-api-key').placeholder = '编辑时留空可保留原 Key';
            document.getElementById('save-admin-api').textContent = '保存并获取模型';
            document.getElementById('cancel-admin-api-edit').hidden = true;
        }

        function editAdminApiConfig(config) {
            document.getElementById('admin-api-id').value = config.id;
            document.getElementById('admin-api-name').value = config.name || '';
            document.getElementById('admin-api-url').value = config.base_url || '';
            document.getElementById('admin-api-key').value = '';
            document.getElementById('admin-api-key').placeholder = `${config.api_key_hint || '已保存'}，留空保持不变`;
            document.getElementById('save-admin-api').textContent = '更新并获取模型';
            document.getElementById('cancel-admin-api-edit').hidden = false;
            document.getElementById('admin-api-name').focus();
        }

        async function saveAdminModelSelections(configId, selections, button) {
            button.disabled = true;
            button.textContent = '保存中…';
            try {
                await apiJson(`/api/admin/api-configs/${encodeURIComponent(configId)}/model-selections`, {
                    method: 'POST',
                    body: JSON.stringify({
                        chat_models: selections.chat,
                        web_models: selections.web,
                        x_models: selections.x,
                        image_models: selections.image
                    })
                });
                const chatModels = selections.chat.slice();
                if (chatModels.length) {
                    currentOpenAIProfileId = `managed:${configId}`;
                    const selectedModelKey = `managedOpenAIModel:${configId}`;
                    if (!chatModels.includes(localStorage.getItem(selectedModelKey))) {
                        localStorage.setItem(selectedModelKey, chatModels[0]);
                    }
                    saveOpenAIProfiles();
                }
                await loadAdminApiConfigs();
                if (chatModels.length) {
                    apiTypeSelect.value = 'openai';
                    apiTypeSelect.dispatchEvent(new Event('change', { bubbles: true }));
                    showToast('模型用途已保存，已切换到该接口的对话模型', 'success');
                } else {
                    showToast('模型用途已批量保存', 'success');
                }
            } catch (error) {
                button.disabled = false;
                button.textContent = '保存模型用途';
                setAdminApiStatus(error.message, true);
            }
        }

        async function moveAdminApiConfig(configId, offset) {
            const currentIndex = adminApiConfigs.findIndex(config => config.id === configId);
            const nextIndex = currentIndex + offset;
            if (currentIndex < 0 || nextIndex < 0 || nextIndex >= adminApiConfigs.length) return;
            const ids = adminApiConfigs.map(config => config.id);
            [ids[currentIndex], ids[nextIndex]] = [ids[nextIndex], ids[currentIndex]];
            await apiJson('/api/admin/api-configs/reorder', {
                method: 'POST', body: JSON.stringify({ config_ids: ids })
            });
            await loadAdminApiConfigs();
        }

        async function refreshAdminApiConfig(configId) {
            setAdminApiStatus('正在连接接口并获取最新模型…');
            try {
                const data = await apiJson(`/api/admin/api-configs/${encodeURIComponent(configId)}/models/refresh`, { method: 'POST' });
                await loadAdminApiConfigs();
                showToast(`已获取 ${data.models?.length || 0} 个模型`, 'success');
            } catch (error) {
                setAdminApiStatus(error.message, true);
                throw error;
            }
        }

        function groupAdminApiModels(models) {
            const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
            const groups = new Map();
            (Array.isArray(models) ? models : []).forEach(model => {
                const name = typeof model === 'string' ? model.trim() : '';
                if (!name) return;
                const prefix = name.match(/^[^\d\s._:/-]+/u)?.[0] || name.split(/[\s._:/-]+/, 1)[0] || '其他';
                const key = prefix.toLocaleLowerCase();
                if (!groups.has(key)) groups.set(key, { prefix, models: [] });
                groups.get(key).models.push(name);
            });
            return Array.from(groups.values())
                .map(group => ({ ...group, models: group.models.sort(collator.compare) }))
                .sort((left, right) => collator.compare(left.prefix, right.prefix));
        }

        function frontendSupportsXSearch(model) {
            const normalized = String(model || '').trim().toLocaleLowerCase().replaceAll('_', '-');
            const base = normalized.split('/').pop() || '';
            return normalized && !normalized.startsWith('web/') && base.startsWith('grok-')
                && !base.startsWith('grok-chat-') && !/(?:imagine|image|video)/u.test(base);
        }

        function renderAdminApiConfigs() {
            const list = document.getElementById('admin-api-list');
            list.replaceChildren();
            if (!adminApiConfigs.length) {
                const empty = document.createElement('div');
                empty.className = 'admin-users-empty';
                empty.textContent = '还没有后台 API，填写上方信息即可添加。';
                list.appendChild(empty);
                return;
            }
            const webRanks = new Map(adminApiConfigs
                .flatMap(config => config.web_search_models || [])
                .sort((left, right) => left.position - right.position)
                .map((item, index) => [item.id, index + 1]));
            const xRanks = new Map(adminApiConfigs
                .flatMap(config => config.x_search_models || [])
                .sort((left, right) => left.position - right.position)
                .map((item, index) => [item.id, index + 1]));
            adminApiConfigs.forEach((config, configIndex) => {
                const card = document.createElement('article');
                card.className = 'admin-api-card';
                const header = document.createElement('header');
                const identity = document.createElement('div');
                const name = document.createElement('strong');
                name.textContent = config.name || '未命名接口';
                identity.appendChild(name);
                if (config.web_search_models?.length) {
                    const badge = document.createElement('span');
                    badge.className = 'admin-api-active-badge';
                    badge.textContent = `联网 ${config.web_search_models.length}`;
                    identity.appendChild(badge);
                }
                if (config.chat_models?.length) {
                    const badge = document.createElement('span');
                    badge.className = 'admin-api-active-badge';
                    badge.textContent = `对话 ${config.chat_models.length}`;
                    identity.appendChild(badge);
                }
                if (config.x_search_models?.length) {
                    const badge = document.createElement('span');
                    badge.className = 'admin-api-active-badge';
                    badge.textContent = `X 搜索 ${config.x_search_models.length}`;
                    identity.appendChild(badge);
                }
                if (config.image_models?.length) {
                    const badge = document.createElement('span');
                    badge.className = 'admin-api-active-badge';
                    badge.textContent = `画图 ${config.image_models.length}`;
                    identity.appendChild(badge);
                }
                const meta = document.createElement('div');
                meta.className = 'admin-api-meta';
                meta.textContent = `${config.base_url} · ${config.api_key_hint} · ${config.models?.length || 0} 个模型`;
                identity.appendChild(meta);
                const actions = document.createElement('div');
                actions.className = 'admin-api-actions';
                const moveUp = document.createElement('button');
                moveUp.type = 'button';
                moveUp.className = 'admin-api-order-button';
                moveUp.textContent = '↑';
                moveUp.title = '接口上移';
                moveUp.setAttribute('aria-label', `上移接口 ${config.name}`);
                moveUp.disabled = configIndex === 0;
                moveUp.addEventListener('click', () => moveAdminApiConfig(config.id, -1).catch(error => setAdminApiStatus(error.message, true)));
                const moveDown = document.createElement('button');
                moveDown.type = 'button';
                moveDown.className = 'admin-api-order-button';
                moveDown.textContent = '↓';
                moveDown.title = '接口下移';
                moveDown.setAttribute('aria-label', `下移接口 ${config.name}`);
                moveDown.disabled = configIndex === adminApiConfigs.length - 1;
                moveDown.addEventListener('click', () => moveAdminApiConfig(config.id, 1).catch(error => setAdminApiStatus(error.message, true)));
                const modelToggle = document.createElement('button');
                modelToggle.type = 'button';
                modelToggle.className = 'admin-api-model-toggle';
                modelToggle.textContent = `模型 ${config.models?.length || 0} ▾`;
                modelToggle.setAttribute('aria-expanded', 'false');
                const edit = document.createElement('button');
                edit.type = 'button';
                edit.textContent = '编辑';
                edit.addEventListener('click', () => editAdminApiConfig(config));
                const refresh = document.createElement('button');
                refresh.type = 'button';
                refresh.textContent = '刷新模型';
                refresh.addEventListener('click', () => refreshAdminApiConfig(config.id).catch(() => {}));
                const remove = document.createElement('button');
                remove.type = 'button';
                remove.className = 'admin-api-delete';
                remove.textContent = '删除';
                remove.addEventListener('click', async () => {
                    if (!await confirmAction(`确定删除“${config.name}”吗？`, '删除 API 配置', '删除')) return;
                    try {
                        await apiJson(`/api/admin/api-configs/${encodeURIComponent(config.id)}`, { method: 'DELETE' });
                        resetAdminApiForm();
                        await loadAdminApiConfigs();
                        showToast('API 配置已删除', 'success');
                    } catch (error) {
                        setAdminApiStatus(error.message, true);
                    }
                });
                actions.append(moveUp, moveDown, modelToggle, edit, refresh, remove);
                header.append(identity, actions);
                card.appendChild(header);

                const models = document.createElement('div');
                models.className = 'admin-api-models';
                models.id = `admin-api-models-${config.id}`;
                models.hidden = !expandedAdminApiConfigIds.has(config.id);
                modelToggle.setAttribute('aria-controls', models.id);
                modelToggle.setAttribute('aria-expanded', String(!models.hidden));
                modelToggle.textContent = `模型 ${config.models?.length || 0} ${models.hidden ? '▾' : '▴'}`;
                modelToggle.addEventListener('click', () => {
                    const expanded = modelToggle.getAttribute('aria-expanded') !== 'true';
                    modelToggle.setAttribute('aria-expanded', String(expanded));
                    modelToggle.textContent = `模型 ${config.models?.length || 0} ${expanded ? '▴' : '▾'}`;
                    models.hidden = !expanded;
                    expanded ? expandedAdminApiConfigIds.add(config.id) : expandedAdminApiConfigIds.delete(config.id);
                });
                if (config.models?.length) {
                    const selections = {
                        chat: (config.chat_models || []).map(item => item.model),
                        web: (config.web_search_models || []).map(item => item.model),
                        x: (config.x_search_models || []).map(item => item.model),
                        image: (config.image_models || []).map(item => item.model)
                    };
                    const saveSelections = document.createElement('button');
                    saveSelections.type = 'button';
                    saveSelections.className = 'admin-model-selections-save';
                    saveSelections.textContent = '保存模型用途';
                    saveSelections.disabled = true;
                    const updateSelection = (type, model, enabled) => {
                        selections[type] = selections[type].filter(item => item !== model);
                        if (enabled) selections[type].push(model);
                        saveSelections.disabled = false;
                        saveSelections.textContent = '保存模型用途';
                    };
                    const modelSearch = document.createElement('input');
                    modelSearch.type = 'search';
                    modelSearch.className = 'admin-api-model-search';
                    modelSearch.placeholder = '搜索模型名称';
                    modelSearch.setAttribute('aria-label', `搜索 ${config.name || '当前接口'} 的模型`);
                    models.appendChild(modelSearch);
                    const results = document.createElement('div');
                    results.className = 'admin-api-model-results';
                    models.appendChild(results);
                    groupAdminApiModels(config.models).forEach(group => {
                        const section = document.createElement('section');
                        section.className = 'admin-api-model-group';
                        const heading = document.createElement('h4');
                        heading.textContent = `${group.prefix} · ${group.models.length}`;
                        const options = document.createElement('div');
                        options.className = 'admin-api-model-options';
                        group.models.forEach(model => {
                            const option = document.createElement('div');
                            option.className = 'admin-api-model-option';
                            option.title = model;
                            option.dataset.modelSearch = model.toLocaleLowerCase();
                            const modelName = document.createElement('span');
                            modelName.className = 'admin-api-model-name';
                            modelName.textContent = model;
                            const roles = document.createElement('div');
                            roles.className = 'admin-api-model-roles';
                            const chatLabel = document.createElement('label');
                            const chatRadio = document.createElement('input');
                            chatRadio.type = 'checkbox';
                            chatRadio.checked = config.chat_models?.some(item => item.model === model) === true;
                            chatRadio.addEventListener('change', () => {
                                updateSelection('chat', model, chatRadio.checked);
                            });
                            chatLabel.append(chatRadio, '对话');
                            const webLabel = document.createElement('label');
                            const webRadio = document.createElement('input');
                            const webSelection = config.web_search_models?.find(item => item.model === model);
                            webRadio.type = 'checkbox';
                            webRadio.checked = Boolean(webSelection);
                            webRadio.addEventListener('change', () => {
                                updateSelection('web', model, webRadio.checked);
                            });
                            webLabel.append(webRadio, `联网${webSelection ? ` #${webRanks.get(webSelection.id)}` : ''}`);
                            const xLabel = document.createElement('label');
                            const xRadio = document.createElement('input');
                            const xSelection = config.x_search_models?.find(item => item.model === model);
                            xRadio.type = 'checkbox';
                            xRadio.checked = Boolean(xSelection);
                            xRadio.disabled = !frontendSupportsXSearch(model);
                            if (xRadio.disabled) xLabel.title = '该模型不支持 X 搜索';
                            xRadio.addEventListener('change', () => {
                                updateSelection('x', model, xRadio.checked);
                            });
                            xLabel.append(xRadio, `X${xSelection ? ` #${xRanks.get(xSelection.id)}` : ''}`);
                            const imageLabel = document.createElement('label');
                            const imageRadio = document.createElement('input');
                            imageRadio.type = 'checkbox';
                            imageRadio.checked = config.image_models?.some(item => item.model === model) === true;
                            imageRadio.addEventListener('change', () => {
                                updateSelection('image', model, imageRadio.checked);
                            });
                            imageLabel.append(imageRadio, '画图');
                            roles.append(chatLabel, webLabel, xLabel, imageLabel);
                            option.append(modelName, roles);
                            options.appendChild(option);
                        });
                        section.append(heading, options);
                        results.appendChild(section);
                    });
                    modelSearch.addEventListener('input', () => {
                        results.scrollTop = 0;
                        const query = modelSearch.value.trim().toLocaleLowerCase();
                        models.querySelectorAll('.admin-api-model-group').forEach(section => {
                            let visible = 0;
                            section.querySelectorAll('.admin-api-model-option').forEach(option => {
                                option.hidden = Boolean(query) && !option.dataset.modelSearch.includes(query);
                                if (!option.hidden) visible += 1;
                            });
                            section.hidden = visible === 0;
                        });
                    });
                    const saveBar = document.createElement('div');
                    saveBar.className = 'admin-model-selections-save-bar';
                    const hint = document.createElement('span');
                    hint.textContent = '可连续勾选多个用途，完成后统一保存';
                    saveSelections.addEventListener('click', () => saveAdminModelSelections(config.id, selections, saveSelections));
                    saveBar.append(hint, saveSelections);
                    models.appendChild(saveBar);
                } else {
                    models.textContent = '尚未获取模型，请点击“刷新模型”。';
                    models.classList.add('admin-api-models-empty');
                }
                card.appendChild(models);
                list.appendChild(card);
            });
        }

        async function loadAdminApiConfigs() {
            setAdminApiStatus('正在加载 API 配置…');
            try {
                const data = await apiJson('/api/admin/api-configs');
                adminApiConfigs = Array.isArray(data.configs) ? data.configs : [];
                const wasManagedProfile = currentOpenAIProfile().managed === true;
                managedOpenAIProfiles = normalizeManagedOpenAIProfiles(adminApiConfigs.map(config => ({
                    id: config.id, name: config.name, models: config.chat_models || []
                })));
                renderOpenAIProfileSelect();
                updateOpenAIProfileFields();
                if (wasManagedProfile || currentOpenAIProfile().managed) showCachedOpenAIModels();
                const orderedOptions = type => adminApiConfigs.flatMap(config =>
                    (config[type === 'image' ? 'image_models' : `${type}_search_models`] || []).map(item => ({
                        ...item, api_name: config.name || '后台接口'
                    }))
                ).sort((left, right) => left.position - right.position);
                webSearchModels = normalizeSearchModels(orderedOptions('web'), {
                    id: '', model: fallbackWebSearchModel, api_name: '默认接口'
                });
                xSearchModels = normalizeSearchModels(orderedOptions('x'));
                imageGenerationModels = normalizeSearchModels(orderedOptions('image'));
                if (!webSearchModels.some(item => item.id === selectedWebSearchModelId)) {
                    selectedWebSearchModelId = webSearchModels[0]?.id || '';
                }
                if (!xSearchModels.some(item => item.id === selectedXSearchModelId)) {
                    selectedXSearchModelId = xSearchModels[0]?.id || '';
                }
                if (!imageGenerationModels.some(item => item.id === selectedImageGenerationModelId)) {
                    selectedImageGenerationModelId = imageGenerationModels[0]?.id || '';
                }
                webSearchModel = selectedSearchOption('web')?.model || fallbackWebSearchModel;
                xSearchModel = selectedSearchOption('x')?.model || '';
                xSearchAvailable = xSearchModels.length > 0;
                imageGenerationModel = selectedSearchOption('image')?.model || '';
                imageGenerationAvailable = imageGenerationModels.length > 0;
                updateWebSearchButton();
                updateXSearchButton();
                updateImageGenerationButton();
                if (!xSearchAvailable && xSearchModeButton?.classList.contains('active')) {
                    deactivateXSearchMode();
                }
                if (!imageGenerationAvailable && imageGenerationModeButton?.classList.contains('active')) {
                    deactivateImageGenerationMode();
                }
                setAdminApiStatus('');
                renderAdminApiConfigs();
            } catch (error) {
                setAdminApiStatus(error.message, true);
            }
        }

        async function saveAdminApiConfig(event) {
            event.preventDefault();
            const id = document.getElementById('admin-api-id').value;
            const payload = {
                name: document.getElementById('admin-api-name').value.trim(),
                base_url: document.getElementById('admin-api-url').value.trim(),
                api_key: document.getElementById('admin-api-key').value.trim()
            };
            if (!id && !payload.api_key) {
                setAdminApiStatus('新增接口时必须填写 API Key', true);
                return;
            }
            const button = document.getElementById('save-admin-api');
            button.disabled = true;
            setAdminApiStatus('正在保存配置…');
            try {
                const data = await apiJson(id ? `/api/admin/api-configs/${encodeURIComponent(id)}` : '/api/admin/api-configs', {
                    method: id ? 'PATCH' : 'POST',
                    body: JSON.stringify(payload)
                });
                resetAdminApiForm();
                await refreshAdminApiConfig(data.config.id);
            } catch (error) {
                await loadAdminApiConfigs();
                setAdminApiStatus(error.message, true);
            } finally {
                button.disabled = false;
            }
        }

        function setAdminPanelTab(tab) {
            const apiActive = tab !== 'users';
            document.getElementById('admin-api-panel').hidden = !apiActive;
            document.getElementById('admin-user-panel').hidden = apiActive;
            document.querySelectorAll('[data-admin-tab]').forEach(button => {
                const active = button.dataset.adminTab === (apiActive ? 'apis' : 'users');
                button.classList.toggle('active', active);
                button.setAttribute('aria-selected', active ? 'true' : 'false');
            });
            apiActive ? loadAdminApiConfigs() : loadAdminUsers();
        }

        function formatAdminDate(value) {
            if (!value) return '未知';
            const raw = String(value).replace(' ', 'T');
            const date = new Date(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw) ? raw : `${raw}Z`);
            return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString('zh-CN', { hour12: false });
        }

        function formatAdminCount(value, compact = false) {
            const count = Math.max(0, Math.trunc(Number(value) || 0));
            if (!compact || count < 10_000) return count.toLocaleString('zh-CN');
            const [unit, suffix] = count >= 100_000_000 ? [100_000_000, '亿'] : [10_000, '万'];
            return `${Number((count / unit).toFixed(2)).toLocaleString('zh-CN')} ${suffix}`;
        }

        function createAdminMetric(label, value, primary = false) {
            const metric = document.createElement('div');
            metric.className = `admin-user-metric${primary ? ' admin-user-metric-primary' : ''}`;
            const exact = formatAdminCount(value);
            metric.title = `${label}：${exact}`;
            metric.setAttribute('aria-label', metric.title);
            const name = document.createElement('span');
            name.textContent = label;
            const number = document.createElement('strong');
            number.textContent = formatAdminCount(value, true);
            metric.append(name, number);
            return metric;
        }

        function renderAdminUsers() {
            const list = document.getElementById('admin-users-list');
            const summary = document.getElementById('admin-users-summary');
            const query = document.getElementById('admin-users-search').value.trim().toLocaleLowerCase();
            const users = adminUsers.filter(user => !query || user.username.toLocaleLowerCase().includes(query));
            list.replaceChildren();
            const totalRequests = adminUsers.reduce((sum, user) => sum + Number(user.request_count || 0), 0);
            const totalTokens = adminUsers.reduce((sum, user) => sum + Number(user.total_tokens || 0), 0);
            summary.textContent = `共 ${adminUsers.length} 位注册用户${query ? `，匹配 ${users.length} 位` : ''} · 已统计 ${formatAdminCount(totalRequests, true)} 次调用 · ${formatAdminCount(totalTokens, true)} Token`;
            summary.title = `精确统计：${formatAdminCount(totalRequests)} 次调用，${formatAdminCount(totalTokens)} Token`;
            if (!users.length) {
                const empty = document.createElement('div');
                empty.className = 'admin-users-empty';
                empty.textContent = query ? '没有匹配的用户' : '暂无注册用户';
                list.appendChild(empty);
                return;
            }

            users.forEach(user => {
                const row = document.createElement('article');
                row.className = 'admin-user-row';
                const info = document.createElement('div');
                info.className = 'admin-user-info';
                const heading = document.createElement('div');
                heading.className = 'admin-user-heading';
                const name = document.createElement('strong');
                name.textContent = user.username;
                heading.appendChild(name);
                if (user.is_admin) {
                    const badge = document.createElement('span');
                    badge.className = 'admin-user-badge';
                    badge.textContent = '管理员';
                    heading.appendChild(badge);
                }
                if (user.banned) {
                    const badge = document.createElement('span');
                    badge.className = 'admin-user-banned';
                    badge.textContent = '已封禁';
                    heading.appendChild(badge);
                }
                if (user.session_count > 0) {
                    const online = document.createElement('span');
                    online.className = 'admin-user-session';
                    online.textContent = `${user.session_count} 个登录会话`;
                    heading.appendChild(online);
                }
                const meta = document.createElement('div');
                meta.className = 'admin-user-meta';
                meta.textContent = `注册于 ${formatAdminDate(user.created_at)} · ${user.chat_count} 个对话 · ${user.message_count} 条消息`;
                const usage = document.createElement('div');
                usage.className = 'admin-user-usage';
                [
                    ['总调用', user.request_count], ['对话', user.usage_chat_count],
                    ['搜索', user.search_count], ['画图', user.image_count], ['压缩', user.compression_count],
                    ['总 Token', user.total_tokens, true], ['输入', user.input_tokens],
                    ['输出', user.output_tokens], ['缓存', user.cached_tokens], ['推理', user.reasoning_tokens],
                ].forEach(([label, value, primary]) => usage.appendChild(createAdminMetric(label, value, primary)));
                info.appendChild(heading);
                info.appendChild(meta);
                info.appendChild(usage);
                if (user.last_used_at) {
                    const recent = document.createElement('div');
                    recent.className = 'admin-user-last-used';
                    recent.textContent = `最近使用：${formatAdminDate(user.last_used_at)}`;
                    info.appendChild(recent);
                }

                const actions = document.createElement('div');
                actions.className = 'admin-user-actions';
                const protectedAccount = !!user.is_admin;
                const revoke = document.createElement('button');
                revoke.type = 'button';
                revoke.textContent = '强制退出';
                revoke.disabled = protectedAccount || user.session_count < 1;
                revoke.title = protectedAccount ? '管理员账户受保护' : '撤销该用户所有设备的登录状态';
                revoke.addEventListener('click', async () => {
                    if (!await confirmAction(`确定让“${user.username}”从所有设备退出吗？`, '强制退出用户', '确认退出')) return;
                    try {
                        await apiJson(`/api/admin/users/${encodeURIComponent(user.id)}/sessions/revoke`, { method: 'POST' });
                        showToast(`已撤销“${user.username}”的全部登录会话`, 'success');
                        await loadAdminUsers();
                    } catch (error) {
                        showToast(error.message);
                    }
                });
                const ban = document.createElement('button');
                ban.type = 'button';
                ban.className = user.banned ? 'admin-user-unban' : 'admin-user-ban';
                ban.textContent = user.banned ? '解除封禁' : '封禁';
                ban.disabled = protectedAccount;
                ban.title = protectedAccount ? '管理员账户受保护' : (user.banned ? '恢复该账户登录和使用权限' : '立即撤销登录并禁止继续使用');
                ban.addEventListener('click', async () => {
                    const next = !user.banned;
                    if (!await confirmAction(
                        next ? `确定封禁“${user.username}”吗？该用户会立即退出所有设备。` : `确定解除“${user.username}”的封禁吗？`,
                        next ? '封禁用户' : '解除封禁',
                        next ? '确认封禁' : '解除封禁'
                    )) return;
                    try {
                        await apiJson(`/api/admin/users/${encodeURIComponent(user.id)}/ban`, {
                            method: 'PATCH',
                            body: JSON.stringify({ banned: next })
                        });
                        showToast(next ? `已封禁“${user.username}”` : `已解除“${user.username}”的封禁`, 'success');
                        await loadAdminUsers();
                    } catch (error) {
                        showToast(error.message);
                    }
                });
                const remove = document.createElement('button');
                remove.type = 'button';
                remove.className = 'admin-user-delete';
                remove.textContent = '删除用户';
                remove.disabled = protectedAccount;
                remove.title = protectedAccount ? '管理员账户受保护' : '永久删除该用户及全部对话';
                remove.addEventListener('click', async () => {
                    if (!await confirmAction(`确定永久删除“${user.username}”及其全部对话吗？此操作无法撤销。`, '删除注册用户', '永久删除')) return;
                    try {
                        await apiJson(`/api/admin/users/${encodeURIComponent(user.id)}`, { method: 'DELETE' });
                        showToast(`已删除用户“${user.username}”`, 'success');
                        await loadAdminUsers();
                    } catch (error) {
                        showToast(error.message);
                    }
                });
                actions.appendChild(revoke);
                actions.appendChild(ban);
                actions.appendChild(remove);
                row.appendChild(info);
                row.appendChild(actions);
                list.appendChild(row);
            });
        }

        async function loadAdminUsers() {
            const status = document.getElementById('admin-users-status');
            status.className = 'admin-users-status';
            status.textContent = '正在加载用户…';
            try {
                const data = await apiJson('/api/admin/users');
                adminUsers = Array.isArray(data.users) ? data.users : [];
                registrationEnabled = data.registration_enabled !== false;
                const registrationToggle = document.getElementById('admin-registration-enabled');
                if (registrationToggle) registrationToggle.checked = registrationEnabled;
                updateRegistrationUi();
                status.textContent = '';
                renderAdminUsers();
            } catch (error) {
                status.textContent = error.message;
                status.className = 'admin-users-status admin-users-status-error';
            }
        }

        function openAdminUsersDialog() {
            if (!currentUser?.is_admin) return;
            const dialog = document.getElementById('admin-users-dialog');
            document.getElementById('admin-users-search').value = '';
            resetAdminApiForm();
            dialog.showModal();
            closeSidebarOnMobile();
            setAdminPanelTab('apis');
        }

        function ensureLoggedIn() {
            if (currentUser && authToken) return true;
            showLoginPrompt();
            return false;
        }

        function scheduleSessionRestore() {
            if (!authToken || currentUser || sessionRestoreRetryTimer) return;
            sessionRestoreRetryTimer = window.setTimeout(() => {
                sessionRestoreRetryTimer = 0;
                restoreSession({ quiet: true });
            }, 5000);
        }

        function setSessionRestoringState(message = '正在恢复登录状态…') {
            if (!authToken || currentUser) return;
            const form = document.getElementById('auth-form');
            form.classList.add('auth-restoring');
            form.style.display = 'block';
            document.getElementById('auth-user').style.display = 'none';
            document.getElementById('auth-panel').classList.remove('auth-panel-attention');
            setAuthStatus(message, true);
        }

        async function restoreSession({ quiet = false } = {}) {
            if (!authToken) {
                setCurrentUser(null, '');
                return;
            }
            if (sessionRestorePromise) return sessionRestorePromise;
            setSessionRestoringState();
            const restoringToken = authToken;
            sessionRestorePromise = (async () => {
                try {
                    const data = await apiJson('/api/auth/me');
                    if (authToken !== restoringToken) return;
                    window.clearTimeout(sessionRestoreRetryTimer);
                    sessionRestoreRetryTimer = 0;
                    setCurrentUser(data.user, restoringToken);
                    await loadChats();
                    maybeShowUpdateNotice();
                } catch (error) {
                    if (error.status === 401) {
                        setCurrentUser(null, '');
                        showLoginPrompt('登录已失效，请重新登录或注册');
                        return;
                    }
                    if (!quiet) setSessionRestoringState('网络暂时不可用，正在自动恢复…');
                    scheduleSessionRestore();
                }
            })().finally(() => {
                sessionRestorePromise = null;
            });
            return sessionRestorePromise;
        }

        async function loadChats() {
            if (!ensureLoggedIn()) return;
            const data = await apiJson('/api/chats');
            chats = orderChatsForSidebar((Array.isArray(data.chats) ? data.chats : []).map(chat => ({
                ...chat,
                messages: [],
                _messagesLoaded: false,
                _loadedOffset: Number.isInteger(chat.message_count) ? chat.message_count : 0,
                _hasMore: false
            })));
            if (chats.length) {
                currentChatId = chats[0].id;
                updateChatList();
                await loadChatMessages(currentChatId);
            } else {
                await startNewChat();
            }
        }

        async function loadChatMessages(chatId, beforePosition = null) {
            if (!currentUser || !chatId) return;
            const chat = chats.find(c => c.id === chatId);
            if (!chat) return;
            const params = new URLSearchParams({ limit: String(chatMessagePageSize) });
            if (beforePosition) params.set('before', String(beforePosition));
            const data = await apiJson(`/api/chats/${encodeURIComponent(chatId)}?${params.toString()}`);
            const messages = Array.isArray(data.messages) ? data.messages : [];
            chat.message_count = Number.isInteger(data.message_count) ? data.message_count : (chat.message_count || messages.length);
            chat._loadedOffset = Number.isInteger(data.older_count) ? data.older_count : 0;
            chat._hasMore = !!data.has_more;
            chat._messagesLoaded = true;
            chat.messages = beforePosition ? messages.concat(chat.messages || []) : messages;
            if (chatId === currentChatId) renderCurrentChatMessages(!beforePosition);
        }

        async function persistChat(chat) {
            if (!currentUser || !chat) return;
            await apiJson('/api/chats', {
                method: 'POST',
                body: JSON.stringify({ id: chat.id, title: chat.title || '新对话' })
            });
        }

        async function renameChatOnServer(chat) {
            if (!currentUser || !chat) return;
            await apiJson(`/api/chats/${encodeURIComponent(chat.id)}`, {
                method: 'PATCH',
                body: JSON.stringify({ title: chat.title || '新对话' })
            });
        }

        async function touchChatOnServer(chatId) {
            if (!currentUser || !chatId) return;
            await apiJson(`/api/chats/${encodeURIComponent(chatId)}/touch`, { method: 'POST', keepalive: true });
        }

        function orderChatsForSidebar(items) {
            const source = Array.isArray(items) ? items : [];
            const byId = new Map(source.map((chat, index) => [chat.id, { chat, index }]));
            const children = new Map();
            const roots = [];
            source.forEach((chat, index) => {
                if (chat.parent_chat_id && byId.has(chat.parent_chat_id) && chat.parent_chat_id !== chat.id) {
                    if (!children.has(chat.parent_chat_id)) children.set(chat.parent_chat_id, []);
                    children.get(chat.parent_chat_id).push({ chat, index });
                } else {
                    roots.push({ chat, index });
                }
            });
            const activityCache = new Map();
            const newestGroupActivity = item => {
                if (activityCache.has(item.chat.id)) return activityCache.get(item.chat.id);
                let activity = Date.parse(item.chat.updated_at) || 0;
                activityCache.set(item.chat.id, activity);
                (children.get(item.chat.id) || []).forEach(child => {
                    activity = Math.max(activity, newestGroupActivity(child));
                });
                activityCache.set(item.chat.id, activity);
                return activity;
            };
            const newestFirst = (left, right) => {
                const difference = newestGroupActivity(right) - newestGroupActivity(left);
                return difference || left.index - right.index;
            };
            roots.sort(newestFirst);
            children.forEach(group => group.sort(newestFirst));
            const ordered = [];
            const visited = new Set();
            const append = item => {
                if (!item || visited.has(item.chat.id)) return;
                visited.add(item.chat.id);
                ordered.push(item.chat);
                (children.get(item.chat.id) || []).forEach(append);
            };
            roots.forEach(append);
            source.forEach((chat, index) => append({ chat, index }));
            return ordered;
        }

        function promoteChat(chatId) {
            const chat = chats.find(item => item.id === chatId);
            if (!chat) return null;
            const updatedAt = new Date().toISOString();
            chat.updated_at = updatedAt;
            const parent = chat.parent_chat_id && chats.find(item => item.id === chat.parent_chat_id);
            if (parent) parent.updated_at = updatedAt;
            chats = orderChatsForSidebar(chats);
            return chat;
        }

        async function deleteChat(chatId) {
            if (!ensureLoggedIn()) return;
            await apiJson(`/api/chats/${encodeURIComponent(chatId)}`, { method: 'DELETE' });
            chats = chats.filter(chat => chat.id !== chatId);
            if (currentChatId === chatId) {
                setFollowupQuote('');
                currentChatId = chats[0]?.id || null;
                clearMessageSelection();
                messagesDiv.innerHTML = '';
                if (currentChatId) loadChatMessages(currentChatId).catch(error => setAuthStatus(error.message));
            }
            updateChatList();
            if (!chats.length) await startNewChat();
        }

        function beginRenameChat(chatId) {
            const chat = chats.find(item => item.id === chatId);
            if (!chat) return;
            chat._editingTitle = true;
            delete chat._confirmDelete;
            updateChatList();
            requestAnimationFrame(() => {
                const input = Array.from(chatList.querySelectorAll('.chat-rename-input')).find(item => item.dataset.chatId === chatId);
                input?.focus();
                input?.select();
            });
        }

        function finishRenameChat(chat, input, save = true) {
            if (!chat || !input || input.dataset.done) return;
            input.dataset.done = '1';
            delete chat._editingTitle;
            if (save) {
                chat.title = input.value.trim() || '新对话';
                promoteChat(chat.id);
                renameChatOnServer(chat).catch(error => setAuthStatus(error.message));
            }
            updateChatList();
        }

        function beginDeleteChat(chatId) {
            const chat = chats.find(item => item.id === chatId);
            if (!chat) return;
            chat._confirmDelete = true;
            delete chat._editingTitle;
            updateChatList();
        }

        function cancelDeleteChat(chatId) {
            const chat = chats.find(item => item.id === chatId);
            if (!chat) return;
            delete chat._confirmDelete;
            updateChatList();
        }

        async function persistLocalMessages(chatId, messages, truncateFrom = -1) {
            if (!currentUser || !chatId || !Array.isArray(messages) || !messages.length) return;
            await apiJson(`/api/chats/${encodeURIComponent(chatId)}/messages`, {
                method: 'POST',
                body: JSON.stringify({ messages, truncate_from: truncateFrom })
            });
        }

        async function deleteChatMessages(chatId, indexes, messageIds = []) {
            if (!currentUser || !chatId || ((!Array.isArray(indexes) || !indexes.length) && (!Array.isArray(messageIds) || !messageIds.length))) return;
            await apiJson(`/api/chats/${encodeURIComponent(chatId)}/messages`, {
                method: 'DELETE',
                body: JSON.stringify({ indexes, message_ids: messageIds })
            });
        }

        async function moveChatMessagesToNewChat(chatId, indexes, title, messageIds = []) {
            if (!currentUser || !chatId || ((!Array.isArray(indexes) || !indexes.length) && (!Array.isArray(messageIds) || !messageIds.length))) return null;
            return await apiJson(`/api/chats/${encodeURIComponent(chatId)}/messages/move`, {
                method: 'POST',
                body: JSON.stringify({ indexes, title, message_ids: messageIds })
            });
        }

        async function archiveCompressedHistory(chatId, markerId) {
            return await apiJson(`/api/chats/${encodeURIComponent(chatId)}/compressions/${encodeURIComponent(markerId)}/archive`, {
                method: 'POST'
            });
        }

        let inputNormalHeight = 0;

        function setInputHeight(height) {
            const inputWrapper = userInput.closest('.input-wrapper');
            const minHeight = inputNormalHeight || userInput.offsetHeight || 52;
            const maxHeight = Math.max(minHeight, Math.min(window.innerHeight * 0.45, 420));
            const nextHeight = Math.max(minHeight, Math.min(maxHeight, height));
            userInput.style.height = `${nextHeight}px`;
            // 让 wrapper 由 textarea 的实际渲染高度自然撑开：手机端 textarea 的 CSS max-height(34dvh)
            // 比 JS 上限(45vh) 更小，若强设 wrapper 为 JS 高度会比 textarea 高出一截，底部露出多余的下边沿。
            if (inputWrapper) inputWrapper.style.height = '';
            scrollToBottom();
        }

        function initInputResizeHandle() {
            if (!inputResizeHandle) return;
            inputNormalHeight = userInput.offsetHeight || 52;
            setInputHeight(inputNormalHeight);
            inputResizeHandle.addEventListener('pointerdown', event => {
                if (event.pointerType === 'mouse' && event.button !== 0) return;
                event.preventDefault();
                const startY = event.clientY;
                const startHeight = userInput.getBoundingClientRect().height;
                inputResizeHandle.setPointerCapture?.(event.pointerId);
                document.body.classList.add('input-resizing');
                userInput.closest('.input-wrapper')?.classList.add('resizing');

                const onMove = moveEvent => {
                    setInputHeight(startHeight + startY - moveEvent.clientY);
                };
                const cleanup = () => {
                    document.body.classList.remove('input-resizing');
                    userInput.closest('.input-wrapper')?.classList.remove('resizing');
                    inputResizeHandle.removeEventListener('pointermove', onMove);
                    inputResizeHandle.removeEventListener('pointerup', cleanup);
                    inputResizeHandle.removeEventListener('pointercancel', cleanup);
                };
                inputResizeHandle.addEventListener('pointermove', onMove);
                inputResizeHandle.addEventListener('pointerup', cleanup);
                inputResizeHandle.addEventListener('pointercancel', cleanup);
            });
            window.addEventListener('resize', () => setInputHeight(userInput.getBoundingClientRect().height));
        }

        initInputResizeHandle();

        (function initApiSummaryBar() {
            const bar = document.getElementById('api-summary-bar');
            const summaryText = document.getElementById('api-summary-text');
            const overlay = document.getElementById('api-settings-overlay');
            const backdrop = document.getElementById('api-settings-backdrop');
            const closeButton = document.getElementById('api-settings-close');
            const header = document.querySelector('.header');
            if (!bar || !summaryText || !overlay || !header) return;
            const optionText = id => {
                const el = document.getElementById(id);
                return el?.selectedOptions?.[0]?.textContent?.trim() || el?.value || '';
            };
            const API_LABELS = {
                'openai': 'OpenAI兼容',
                'ollama': 'Ollama',
                'pollinations-text': 'Pollinations文本',
                'pollinations-image': 'Pollinations图像',
                'managed-image': 'AI画图',
                'xiaohongshu-style': '小红书素材'
            };
            const MODEL_SELECT_BY_API = {
                'openai': 'openai-model-select',
                'ollama': 'model-select',
                'pollinations-text': 'pollinations-text-model-select',
                'pollinations-image': 'pollinations-image-model-select',
                'managed-image': 'image-generation-model-select'
            };
            const XIAOHONGSHU_MODEL_SELECT_BY_API = {
                'openai': 'xiaohongshu-openai-model-select',
                'ollama': 'xiaohongshu-model-select',
                'pollinations-text': 'xiaohongshu-pollinations-model-select'
            };
            const STATUS_BY_API = {
                'openai': 'openai-model-status',
                'ollama': 'ollama-model-status'
            };
            function currentModelSelectId(apiType) {
                if (apiType !== 'xiaohongshu-style') return MODEL_SELECT_BY_API[apiType] || '';
                const nestedApi = document.getElementById('xiaohongshu-api-select')?.value;
                return XIAOHONGSHU_MODEL_SELECT_BY_API[nestedApi] || '';
            }
            function updateSummary() {
                const apiSelect = document.getElementById('api-type');
                const apiType = apiSelect?.value || '';
                const apiLabel = API_LABELS[apiType]
                    || apiSelect?.selectedOptions?.[0]?.textContent?.trim()
                    || '模型与 API';
                const model = optionText(currentModelSelectId(apiType));
                const status = document.getElementById(STATUS_BY_API[apiType] || '')?.textContent || '';
                const failed = /失败|错误|不可用/i.test(status);
                const loading = !failed && /正在|加载|检测/i.test(status);
                summaryText.textContent = model ? `${apiLabel} · ${model}` : apiLabel;
                bar.classList.toggle('api-summary-error', failed);
                bar.classList.toggle('api-summary-loading', loading);
                bar.classList.toggle('api-summary-ready', Boolean(model) && !failed && !loading);
            }
            function setOpen(open) {
                overlay.classList.toggle('is-open', open);
                overlay.setAttribute('aria-hidden', String(!open));
                document.body.classList.toggle('api-settings-open', open);
                bar.setAttribute('aria-expanded', String(open));
                if (open) {
                    requestAnimationFrame(() => closeButton?.focus());
                } else {
                    updateSummary();
                    bar.focus({ preventScroll: true });
                }
            }
            bar.addEventListener('click', () => setOpen(!overlay.classList.contains('is-open')));
            backdrop?.addEventListener('click', () => setOpen(false));
            closeButton?.addEventListener('click', () => setOpen(false));
            document.addEventListener('keydown', event => {
                if (!overlay.classList.contains('is-open')) return;
                if (event.key === 'Escape') {
                    event.preventDefault();
                    setOpen(false);
                    return;
                }
                if (event.key !== 'Tab') return;
                const focusable = Array.from(header.querySelectorAll('button:not([disabled]), input:not([disabled]), summary, [tabindex]:not([tabindex="-1"])'))
                    .filter(element => element.offsetParent !== null);
                if (!focusable.length) return;
                const first = focusable[0];
                const last = focusable[focusable.length - 1];
                if (event.shiftKey && document.activeElement === first) {
                    event.preventDefault();
                    last.focus();
                } else if (!event.shiftKey && document.activeElement === last) {
                    event.preventDefault();
                    first.focus();
                }
            });
            header.addEventListener('change', updateSummary);
            new MutationObserver(updateSummary).observe(header, { childList: true, subtree: true });
            updateSummary();
        })();
        const searchableSelects = new Map();

        function searchableOptionText(option) {
            return (option?.textContent || option?.value || '').trim();
        }

        function searchableOptions(select) {
            return Array.from(select.options).filter(option => !option.hidden && !option.disabled);
        }

        function closeSearchableSelect(wrapper) {
            wrapper.classList.remove('open');
            wrapper.classList.remove('open-up');
            wrapper.querySelector('.searchable-select-options').innerHTML = '';
            wrapper.querySelector('.searchable-select-input')?.setAttribute('aria-expanded', 'false');
        }

        function positionSearchableOptions(input, optionsBox, wrapper) {
            const viewport = window.visualViewport;
            const viewportTop = viewport?.offsetTop || 0;
            const viewportHeight = viewport?.height || window.innerHeight;
            const viewportBottom = viewportTop + viewportHeight;
            const rect = input.getBoundingClientRect();
            const gap = 6;
            const margin = 8;
            const below = viewportBottom - rect.bottom - gap - margin;
            const above = rect.top - viewportTop - gap - margin;
            const openUp = below < 180 && above > below;
            const available = Math.max(96, Math.min(420, openUp ? above : below));
            const width = Math.min(Math.max(rect.width, 180), window.innerWidth - margin * 2);
            const left = Math.min(Math.max(margin, rect.left), window.innerWidth - width - margin);
            optionsBox.style.left = `${left}px`;
            optionsBox.style.right = 'auto';
            optionsBox.style.width = `${width}px`;
            optionsBox.style.maxHeight = `${available}px`;
            optionsBox.style.top = openUp
                ? `${Math.max(viewportTop + margin, rect.top - gap - available)}px`
                : `${rect.bottom + gap}px`;
            optionsBox.style.bottom = 'auto';
            wrapper.classList.toggle('open-up', openUp);
        }

        function closeOtherSearchableSelects(activeWrapper) {
            searchableSelects.forEach(({ wrapper }) => {
                if (wrapper !== activeWrapper) closeSearchableSelect(wrapper);
            });
        }

        function syncSearchableSelect(select) {
            const api = searchableSelects.get(select);
            if (!api) return;
            const selected = select.selectedOptions[0];
            api.input.value = searchableOptionText(selected);
            api.input.title = selected?.title || api.input.value;
        }

        function initSearchableSelects(root = document) {
            root.querySelectorAll('select').forEach(select => {
                if (searchableSelects.has(select)) return;
                // API 类型是短列表，始终保留原生 select。清理旧版本可能留下的
                // searchable wrapper，避免长期缓存/热更新后控件仍处于 display:none。
                if (select.id === 'api-type' || select.dataset.nativeSelect === 'true') {
                    const oldWrapper = select.closest('.searchable-select');
                    if (oldWrapper?.dataset.selectId === 'api-type') {
                        oldWrapper.parentNode.insertBefore(select, oldWrapper);
                        searchableSelects.delete(select);
                        oldWrapper.remove();
                    }
                    select.classList.remove('searchable-select-native');
                    select.hidden = false;
                    select.removeAttribute('hidden');
                    select.style.removeProperty('display');
                    return;
                }
                const wrapper = document.createElement('div');
                wrapper.className = 'searchable-select';
                wrapper.dataset.selectId = select.id || '';
                if (select.classList.contains('server-select') || select.id === 'server-select') wrapper.classList.add('searchable-select-server');
                if (select.classList.contains('model-select') || select.id === 'model-select') wrapper.classList.add('searchable-select-model');
                const input = document.createElement('input');
                input.type = 'text';
                input.className = 'searchable-select-input';
                input.setAttribute('autocomplete', 'off');
                input.setAttribute('spellcheck', 'false');
                input.setAttribute('aria-label', select.previousElementSibling?.textContent?.trim() || '搜索选择');
                input.setAttribute('role', 'combobox');
                input.setAttribute('aria-expanded', 'false');
                const toggle = document.createElement('button');
                toggle.type = 'button';
                toggle.className = 'searchable-select-toggle';
                toggle.setAttribute('aria-label', '展开选项');
                toggle.innerHTML = '<span aria-hidden="true"></span>';
                const optionsBox = document.createElement('div');
                optionsBox.className = 'searchable-select-options';
                optionsBox.setAttribute('role', 'listbox');
                optionsBox.addEventListener('touchmove', event => event.stopPropagation(), { passive: true });

                select.classList.add('searchable-select-native');
                select.parentNode.insertBefore(wrapper, select);
                wrapper.appendChild(select);
                wrapper.appendChild(input);
                wrapper.appendChild(toggle);
                wrapper.appendChild(optionsBox);

                let matches = [];
                let activeIndex = -1;
                let keepOpenOnBlur = false;
                const render = (query = '') => {
                    const q = query.trim().toLowerCase();
                    matches = searchableOptions(select).filter(option => {
                        const text = `${searchableOptionText(option)} ${option.value || ''}`.toLowerCase();
                        return !q || text.includes(q);
                    });
                    const selectedIndex = matches.findIndex(option => option.value === select.value);
                    activeIndex = selectedIndex >= 0 ? selectedIndex : (matches.length ? 0 : -1);
                    optionsBox.innerHTML = '';
                    matches.forEach((option, index) => {
                        const item = document.createElement('div');
                        const selected = option.value === select.value;
                        item.className = 'searchable-select-option'
                            + (index === activeIndex ? ' active' : '')
                            + (selected ? ' selected' : '');
                        item.textContent = searchableOptionText(option);
                        item.title = option.title || item.textContent;
                        item.setAttribute('role', 'option');
                        item.setAttribute('aria-selected', selected ? 'true' : 'false');
                        item.addEventListener('pointerdown', event => {
                            if (event.pointerType !== 'mouse') return;
                            event.preventDefault();
                            choose(option);
                        });
                        item.addEventListener('click', () => choose(option));
                        optionsBox.appendChild(item);
                    });
                    wrapper.classList.toggle('open', true);
                    input.setAttribute('aria-expanded', 'true');
                    positionSearchableOptions(input, optionsBox, wrapper);
                    const activeItem = optionsBox.querySelector('.searchable-select-option.active');
                    if (activeItem) {
                        optionsBox.scrollTop = Math.max(0, activeItem.offsetTop - (optionsBox.clientHeight - activeItem.offsetHeight) / 2);
                    }
                    if (!matches.length) {
                        const empty = document.createElement('div');
                        empty.className = 'searchable-select-empty';
                        empty.textContent = '无匹配项';
                        optionsBox.appendChild(empty);
                    }
                };
                const refreshActive = () => {
                    optionsBox.querySelectorAll('.searchable-select-option').forEach((item, index) => {
                        item.classList.toggle('active', index === activeIndex);
                    });
                    optionsBox.querySelector('.searchable-select-option.active')?.scrollIntoView({ block: 'nearest' });
                };
                const choose = option => {
                    if (!option) return;
                    select.value = option.value;
                    syncSearchableSelect(select);
                    select.dispatchEvent(new Event('change', { bubbles: true }));
                    closeSearchableSelect(wrapper);
                    input.setAttribute('aria-expanded', 'false');
                };

                input.addEventListener('focus', () => {
                    closeOtherSearchableSelects(wrapper);
                    input.select();
                });
                input.addEventListener('input', () => render(input.value));
                toggle.addEventListener('pointerdown', event => {
                    event.preventDefault();
                    closeOtherSearchableSelects(wrapper);
                    if (document.activeElement === input) {
                        keepOpenOnBlur = true;
                        input.blur();
                    }
                    if (wrapper.classList.contains('open')) {
                        closeSearchableSelect(wrapper);
                        input.setAttribute('aria-expanded', 'false');
                    } else {
                        render('');
                    }
                });
                input.addEventListener('keydown', event => {
                    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                        event.preventDefault();
                        if (!wrapper.classList.contains('open')) render(input.value);
                        if (!matches.length) return;
                        activeIndex = event.key === 'ArrowDown'
                            ? (activeIndex + 1) % matches.length
                            : (activeIndex - 1 + matches.length) % matches.length;
                        refreshActive();
                    } else if (event.key === 'Enter') {
                        if (!wrapper.classList.contains('open')) return;
                        event.preventDefault();
                        choose(matches[activeIndex] || matches[0]);
                    } else if (event.key === 'Escape') {
                        syncSearchableSelect(select);
                        closeSearchableSelect(wrapper);
                        input.setAttribute('aria-expanded', 'false');
                    }
                });
                input.addEventListener('blur', () => {
                    setTimeout(() => {
                        if (keepOpenOnBlur) {
                            keepOpenOnBlur = false;
                            return;
                        }
                        syncSearchableSelect(select);
                        closeSearchableSelect(wrapper);
                        input.setAttribute('aria-expanded', 'false');
                    }, 100);
                });
                select.addEventListener('change', () => syncSearchableSelect(select));
                new MutationObserver(() => syncSearchableSelect(select)).observe(select, { childList: true, subtree: true, attributes: true });
                searchableSelects.set(select, { wrapper, input, optionsBox });
                syncSearchableSelect(select);
            });
        }

        initSearchableSelects();
        document.addEventListener('pointerdown', event => {
            closeOtherSearchableSelects(event.target.closest('.searchable-select'));
        });
        const repositionSearchableSelects = () => searchableSelects.forEach(({ wrapper, input, optionsBox }) => {
            if (wrapper.classList.contains('open')) positionSearchableOptions(input, optionsBox, wrapper);
        });
        window.addEventListener('resize', repositionSearchableSelects);
        window.visualViewport?.addEventListener('resize', repositionSearchableSelects);
        window.visualViewport?.addEventListener('scroll', repositionSearchableSelects);

        // 所有端统一用 visualViewport 实测高度：它就是"实际可见区域"，
        // 平板/手机浏览器的动态工具栏、软键盘都会反映在其中；桌面上它≈窗口高，无副作用。
        // （部分平板不匹配 hover/pointer 检测，故不做任何设备判定。）
        function syncMobileVisualViewport() {
            if (!window.visualViewport) {
                document.documentElement.style.removeProperty('--app-viewport-height');
                document.documentElement.style.removeProperty('--app-viewport-top');
                return;
            }
            document.documentElement.style.setProperty('--app-viewport-height', `${window.visualViewport.height}px`);
            document.documentElement.style.setProperty('--app-viewport-top', `${window.visualViewport.offsetTop}px`);
        }

        if (navigator.virtualKeyboard) navigator.virtualKeyboard.overlaysContent = false;
        syncMobileVisualViewport();
        window.visualViewport?.addEventListener('resize', syncMobileVisualViewport);
        window.visualViewport?.addEventListener('scroll', syncMobileVisualViewport);
        userInput.addEventListener('focus', () => {
            syncMobileVisualViewport();
            document.documentElement.classList.add('mobile-keyboard-active');
            window.requestAnimationFrame(syncMobileVisualViewport);
            window.setTimeout(syncMobileVisualViewport, 80);
            window.setTimeout(syncMobileVisualViewport, 280);
        });
        userInput.addEventListener('blur', () => {
            document.documentElement.classList.remove('mobile-keyboard-active');
            window.setTimeout(syncMobileVisualViewport, 120);
        });

        function setResponseActive(active) {
            sendButton.classList.toggle('send-btn-stopping', active);
            sendButton.innerHTML = active ? stopIcon : sendIcon;
            sendButton.title = active ? '停止输出' : '发送';
            sendButton.setAttribute('aria-label', active ? '停止输出' : '发送');
            if (contextCompressButton) contextCompressButton.disabled = active || contextCompactionActive;
        }

        function clearResponseRecovery() {
            clearTimeout(responseRecoveryTimer);
            responseRecoveryTimer = 0;
            responseResumeAttempts = 0;
            responseRecovering = false;
            currentResponseDiv?.classList.remove('connection-recovering');
        }

        function beginResponseRecovery() {
            if (!currentResponseId || !currentResponseChatId) return;
            if (!responseRecovering) {
                responseRecovering = true;
                currentResponseDiv?.classList.add('connection-recovering');
                showToast('连接出现波动，正在自动恢复回复…');
            }
            clearTimeout(responseRecoveryTimer);
            responseRecoveryTimer = setTimeout(() => {
                failActiveResponse('连接长时间未恢复，请重试；模型已完成的回复可刷新对话查看。');
            }, responseRecoveryGraceMs);
        }

        function requestResponseResume() {
            if (!responseRecovering || !currentResponseId || !currentResponseChatId || !socket.connected) return;
            responseResumeAttempts += 1;
            socket.emit('resume_response', {
                response_id: currentResponseId,
                chat_id: currentResponseChatId,
                auth_token: authToken
            });
        }

        function clearResponseState() {
            clearResponseRecovery();
            currentResponseDiv = null;
            currentResponseChatId = null;
            currentResponseId = null;
            currentResponse = '';
            currentReasoning = '';
            currentToolActivities.clear();
            currentToolActivitiesExpanded = true;
            currentToolActivitiesAutoCollapsed = false;
            currentResponsePersistence = 'none';
            currentRequestUserMessage = null;
            currentRequestTruncateFrom = -1;
            currentGeneratedImageCount = 0;
            setContextCompactionState(false);
            setResponseActive(false);
        }

        function isActiveResponseEvent(data) {
            return currentResponseId && data?.response_id === currentResponseId;
        }

        // 监听API类型选择变化
        apiTypeSelect.addEventListener('change', function() {
            const selectedApi = apiTypeSelect.value;
            updateReasoningButton();
            if (selectedApi !== 'openai' && webSearchModeButton?.classList.contains('active')) {
                deactivateWebSearchMode(false);
            }
            if (selectedApi !== 'openai' && xSearchModeButton?.classList.contains('active')) {
                deactivateXSearchMode(false);
            }
            if (selectedApi !== imageGenerationApiType && imageGenerationModeButton?.classList.contains('active')) {
                setModeButtonActive(imageGenerationModeButton, false);
                imageGenerationPreviousSelection = null;
            }

            // 隐藏所有选项
            openaiOptions.style.display = 'none';
            ollamaOptions.style.display = 'none';
            pollinationsTextOptions.style.display = 'none';
            pollinationsImageOptions.style.display = 'none';
            managedImageOptions.style.display = 'none';
            document.getElementById('xiaohongshu-style-options').style.display = 'none'; // 隐藏小红书风格选项

            // 根据选择显示相应选项
            if (selectedApi === 'openai') {
                openaiOptions.style.display = 'flex';
                getOpenAIModels();
            } else if (selectedApi === 'ollama') {
                ollamaOptions.style.display = 'flex';
                autoLoadOllamaModels();
            } else if (selectedApi === 'pollinations-text') {
                pollinationsTextOptions.style.display = 'flex';
            } else if (selectedApi === 'pollinations-image') {
                pollinationsImageOptions.style.display = 'flex';
            } else if (selectedApi === imageGenerationApiType) {
                managedImageOptions.style.display = 'flex';
            } else if (selectedApi === 'xiaohongshu-style') {
                document.getElementById('xiaohongshu-style-options').style.display = 'flex';
                updateXiaohongshuApiModelOptions();
            }
            refreshContextUsageFromChat();
        });

        function newChatId() {
            return (window.crypto && typeof window.crypto.randomUUID === 'function')
                ? window.crypto.randomUUID()
                : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
        }

        function renderEmptyChatState() {
            if (messagesDiv.children.length) return;
            const empty = document.createElement('section');
            empty.className = 'chat-empty-state';
            empty.setAttribute('aria-label', '开始新对话');
            empty.innerHTML = `
                <div class="chat-empty-mark" aria-hidden="true">AI</div>
                <h1>今天想一起解决什么？</h1>
                <p>选择模型后直接提问，也可以从下面的示例开始。</p>
                <div class="chat-empty-prompts"></div>
            `;
            const prompts = [
                '梳理复杂知识点',
                '分析并改进代码',
                '整理成学习笔记',
                '根据图片回答'
            ];
            const promptList = empty.querySelector('.chat-empty-prompts');
            prompts.forEach(text => {
                const button = document.createElement('button');
                button.type = 'button';
                button.textContent = text;
                button.addEventListener('click', () => {
                    userInput.value = text;
                    userInput.focus();
                    userInput.setSelectionRange(text.length, text.length);
                });
                promptList.appendChild(button);
            });
            messagesDiv.appendChild(empty);
        }

        async function startNewChat() {
            if (!ensureLoggedIn()) return;
            // 生成新的聊天ID
            currentChatId = newChatId();

            // 创建新的聊天记录
            const newChat = {
                id: currentChatId,
                title: '新对话',
                messages: [],
                message_count: 0,
                _messagesLoaded: true,
                _loadedOffset: 0,
                _hasMore: false
            };
            chats.unshift(newChat);

            // 清空当前聊天界面
            clearMessageSelection();
            setFollowupQuote('');
            messagesDiv.innerHTML = '';
            renderEmptyChatState();
            clearResponseState();
            renderContextUsage(localContextUsage(newChat));

            // 更新左侧列表
            updateChatList();
            persistChat(newChat).catch(error => setAuthStatus(error.message));

            // 显示通用对话界面
            showGeneralChat();

            // 聚焦输入框
            userInput.focus();
        }

        function updateChatList() {
            chatList.innerHTML = '';

            chats.forEach(chat => {
                const chatItem = document.createElement('div');
                const isArchive = !!chat.parent_chat_id && chats.some(item => item.id === chat.parent_chat_id);
                chatItem.className = 'chat-item' + (chat.id === currentChatId ? ' active' : '') + (isArchive ? ' archived-chat-item' : '');
                let title;
                if (chat._editingTitle) {
                    title = document.createElement('input');
                    title.className = 'chat-rename-input';
                    title.value = chat.title || '新对话';
                    title.dataset.chatId = chat.id;
                    title.setAttribute('aria-label', '编辑对话名称');
                    title.addEventListener('click', event => event.stopPropagation());
                    title.addEventListener('keydown', event => {
                        if (event.key === 'Enter') {
                            event.preventDefault();
                            finishRenameChat(chat, title, true);
                        } else if (event.key === 'Escape') {
                            event.preventDefault();
                            finishRenameChat(chat, title, false);
                        }
                    });
                    title.addEventListener('blur', () => finishRenameChat(chat, title, true));
                } else {
                    title = document.createElement('span');
                    title.className = 'chat-title';
                    title.textContent = chat._confirmDelete ? '确定删除吗？' : chat.title;
                }
                const editButton = document.createElement('button');
                editButton.type = 'button';
                editButton.className = 'chat-edit-btn';
                editButton.textContent = '✎';
                editButton.title = '重命名对话';
                editButton.setAttribute('aria-label', '重命名对话');
                editButton.addEventListener('click', event => {
                    event.stopPropagation();
                    beginRenameChat(chat.id);
                });
                const deleteButton = document.createElement('button');
                deleteButton.type = 'button';
                deleteButton.className = 'chat-delete-btn' + (chat._confirmDelete ? ' chat-delete-confirm-btn' : '');
                deleteButton.textContent = chat._confirmDelete ? '确定' : '×';
                deleteButton.title = chat._confirmDelete ? '确认删除对话' : '删除对话';
                deleteButton.addEventListener('click', event => {
                    event.stopPropagation();
                    if (chat._confirmDelete) {
                        deleteChat(chat.id).catch(error => setAuthStatus(error.message));
                    } else {
                        beginDeleteChat(chat.id);
                    }
                });
                if (isArchive) {
                    const archiveIndicator = document.createElement('span');
                    archiveIndicator.className = 'chat-archive-indicator';
                    archiveIndicator.textContent = '↳';
                    archiveIndicator.title = '压缩前历史会话';
                    archiveIndicator.setAttribute('aria-hidden', 'true');
                    chatItem.appendChild(archiveIndicator);
                }
                chatItem.appendChild(title);
                if (chat._confirmDelete) {
                    const cancelButton = document.createElement('button');
                    cancelButton.type = 'button';
                    cancelButton.className = 'chat-delete-cancel-btn';
                    cancelButton.textContent = '取消';
                    cancelButton.title = '取消删除';
                    cancelButton.addEventListener('click', event => {
                        event.stopPropagation();
                        cancelDeleteChat(chat.id);
                    });
                    chatItem.appendChild(deleteButton);
                    chatItem.appendChild(cancelButton);
                } else if (chat._editingTitle) {
                    const saveButton = document.createElement('button');
                    saveButton.type = 'button';
                    saveButton.className = 'chat-rename-save-btn';
                    saveButton.textContent = '保存';
                    saveButton.title = '保存名称';
                    saveButton.addEventListener('mousedown', event => event.preventDefault());
                    saveButton.addEventListener('click', event => {
                        event.stopPropagation();
                        finishRenameChat(chat, title, true);
                    });
                    chatItem.appendChild(saveButton);
                } else {
                    chatItem.appendChild(editButton);
                    chatItem.appendChild(deleteButton);
                }
                chatItem.onclick = () => {
                    if (chat._editingTitle || chat._confirmDelete) return;
                    selectChat(chat.id).catch(error => setAuthStatus(error.message));
                    closeSidebarOnMobile();
                };
                chatList.appendChild(chatItem);
            });
        }

        function renderCurrentChatMessages(scrollToEnd = true) {
            selectedMessageIndexes.clear();
            updateMessageSelectionUI();
            messagesDiv.innerHTML = '';
            const chat = chats.find(c => c.id === currentChatId);
            let lastAssistantDiv = null;
            if (chat && chat._hasMore) {
                const loadMoreButton = document.createElement('button');
                loadMoreButton.type = 'button';
                loadMoreButton.className = 'load-more-messages-btn';
                loadMoreButton.textContent = '加载更早消息';
                loadMoreButton.addEventListener('click', () => loadOlderMessages(chat.id).catch(error => setAuthStatus(error.message)));
                messagesDiv.appendChild(loadMoreButton);
            }
            suppressMessageAutoScroll = true;
            if (chat && chat.messages) {
                chat.messages.forEach((msg, index) => {
                    const messageDiv = addMessageToUI(msg.role, msg.content, msg.type, index, msg);
                    if (msg.role === 'assistant' && msg.type !== 'context_summary') {
                        lastAssistantDiv = messageDiv;
                    }
                });
            }
            if (!chat?.messages?.length) renderEmptyChatState();
            suppressMessageAutoScroll = false;
            refreshContextUsageFromChat();
            if (scrollToEnd) scrollToBottom();
            return lastAssistantDiv;
        }

        function initConversationTimeline() {
            if (!conversationTimeline || !messagesDiv) return;
            const region = messagesDiv.closest('.chat-scroll-region');
            let rebuildFrame = 0;
            let activeFrame = 0;
            const updateActiveNode = () => {
                activeFrame = 0;
                const messages = Array.from(messagesDiv.querySelectorAll('.user-message, .context-compression-message'));
                const nodes = Array.from(conversationTimeline.querySelectorAll('.conversation-timeline-node'));
                if (!messages.length || nodes.length !== messages.length) return;
                const box = messagesDiv.getBoundingClientRect();
                const center = box.top + box.height / 2;
                let activeIndex = 0;
                let nearest = Infinity;
                messages.forEach((message, index) => {
                    const rect = message.getBoundingClientRect();
                    const distance = Math.abs(rect.top + rect.height / 2 - center);
                    if (distance < nearest) {
                        nearest = distance;
                        activeIndex = index;
                    }
                });
                nodes.forEach((node, index) => {
                    node.classList.toggle('active', index === activeIndex);
                    if (index === activeIndex) node.setAttribute('aria-current', 'step');
                    else node.removeAttribute('aria-current');
                });
                const activeEntry = nodes[activeIndex].closest('.conversation-timeline-entry');
                if (activeEntry.offsetTop < conversationTimeline.scrollTop) {
                    conversationTimeline.scrollTop = activeEntry.offsetTop - 8;
                } else if (activeEntry.offsetTop + activeEntry.offsetHeight > conversationTimeline.scrollTop + conversationTimeline.clientHeight) {
                    conversationTimeline.scrollTop = activeEntry.offsetTop + activeEntry.offsetHeight - conversationTimeline.clientHeight + 8;
                }
            };
            const scheduleActiveNode = () => {
                if (!activeFrame) activeFrame = requestAnimationFrame(updateActiveNode);
            };
            const rebuild = () => {
                rebuildFrame = 0;
                const messages = Array.from(messagesDiv.querySelectorAll('.user-message, .context-compression-message'));
                conversationTimeline.replaceChildren();
                const visible = messages.length > 0;
                conversationTimeline.hidden = !visible;
                region?.classList.toggle('timeline-visible', visible);
                if (!visible) return;
                let userRound = 0;
                messages.forEach((message, index) => {
                    const isCompression = message.classList.contains('context-compression-message');
                    if (!isCompression) userRound += 1;
                    const fullText = (message.dataset.timelinePreview || message.querySelector('.message-content')?.textContent || '图片提问')
                        .replace(/\s+/g, ' ')
                        .trim() || '图片提问';
                    const shortText = fullText.length > 80 ? `${fullText.slice(0, 80)}…` : fullText;
                    const entry = document.createElement('div');
                    entry.className = `conversation-timeline-entry${isCompression ? ' compression-entry' : ''}`;
                    if (!isCompression) entry.dataset.messageIndex = String(messageDomIndex(message));
                    const button = document.createElement('button');
                    button.type = 'button';
                    button.className = `conversation-timeline-node${isCompression ? ' compression-node' : ''}`;
                    const label = document.createElement('span');
                    label.className = 'conversation-timeline-label';
                    label.textContent = isCompression ? shortText : `第 ${userRound} 轮 · ${shortText}`;
                    const marker = document.createElement('span');
                    marker.className = 'conversation-timeline-marker';
                    marker.setAttribute('aria-hidden', 'true');
                    button.append(label, marker);
                    button.setAttribute('aria-label', isCompression ? `跳到压缩节点：${shortText}` : `跳到第 ${userRound} 轮：${shortText}`);
                    button.addEventListener('click', () => {
                        if (isCompression && message.dataset.archiveChatId) {
                            openArchivedChat(message.dataset.archiveChatId);
                            return;
                        }
                        jumpToMessage(message);
                    });
                    entry.appendChild(button);
                    if (!isCompression) {
                        const selectButton = document.createElement('button');
                        selectButton.type = 'button';
                        selectButton.className = 'conversation-timeline-select';
                        selectButton.textContent = '✓';
                        selectButton.title = `选择第 ${userRound} 轮用于批量转移或删除`;
                        selectButton.setAttribute('aria-label', selectButton.title);
                        selectButton.setAttribute('aria-pressed', 'false');
                        selectButton.addEventListener('click', event => {
                            event.stopPropagation();
                            toggleTimelineRoundSelection(message);
                        });
                        const deleteButton = document.createElement('button');
                        deleteButton.type = 'button';
                        deleteButton.className = 'conversation-timeline-delete';
                        deleteButton.textContent = '×';
                        deleteButton.title = `删除第 ${userRound} 轮提问与回复`;
                        deleteButton.setAttribute('aria-label', deleteButton.title);
                        deleteButton.addEventListener('click', event => {
                            event.stopPropagation();
                            conversationTimeline.querySelectorAll('.conversation-timeline-entry.confirm-delete').forEach(item => {
                                if (item !== entry) item.classList.remove('confirm-delete');
                            });
                            entry.classList.add('confirm-delete');
                        });

                        const confirmLabel = document.createElement('span');
                        confirmLabel.className = 'conversation-timeline-confirm-label';
                        confirmLabel.textContent = `确定删除第 ${userRound} 轮吗？`;
                        const confirmButton = document.createElement('button');
                        confirmButton.type = 'button';
                        confirmButton.className = 'conversation-timeline-confirm';
                        confirmButton.textContent = '确定';
                        confirmButton.addEventListener('click', event => {
                            event.stopPropagation();
                            confirmButton.disabled = true;
                            deleteTimelineRound(message)
                                .then(deleted => { if (!deleted) confirmButton.disabled = false; })
                                .catch(error => {
                                    confirmButton.disabled = false;
                                    setAuthStatus(error.message);
                                });
                        });
                        const cancelButton = document.createElement('button');
                        cancelButton.type = 'button';
                        cancelButton.className = 'conversation-timeline-cancel';
                        cancelButton.textContent = '取消';
                        cancelButton.addEventListener('click', event => {
                            event.stopPropagation();
                            entry.classList.remove('confirm-delete');
                        });
                        entry.append(selectButton, deleteButton, confirmLabel, confirmButton, cancelButton);
                    }
                    conversationTimeline.appendChild(entry);
                });
                updateMessageSelectionUI();
                scheduleActiveNode();
            };
            const scheduleRebuild = () => {
                if (!rebuildFrame) rebuildFrame = requestAnimationFrame(rebuild);
            };

            new MutationObserver(scheduleRebuild).observe(messagesDiv, { childList: true });
            conversationTimeline.addEventListener('mouseleave', () => {
                conversationTimeline.querySelectorAll('.conversation-timeline-entry.confirm-delete').forEach(entry => {
                    entry.classList.remove('confirm-delete');
                });
            });
            messagesDiv.addEventListener('scroll', () => {
                scheduleActiveNode();
            }, { passive: true });
            window.addEventListener('resize', scheduleActiveNode);
            rebuild();
        }

        initConversationTimeline();

        async function deleteTimelineRound(userMessageDiv) {
            if (!ensureLoggedIn()) return false;
            const chat = chats.find(item => item.id === currentChatId);
            if (!chat) return false;
            if (currentResponseChatId) {
                showToast('请等待当前回复完成后再删除该轮对话');
                return false;
            }
            const userIndex = messageDomIndex(userMessageDiv);
            if (userIndex < 0 || chat.messages?.[userIndex]?.role !== 'user') return false;
            const indexes = timelineRoundIndexes(chat, userIndex);
            await deleteChatMessages(currentChatId, chatAbsoluteIndexes(chat, indexes), selectedMessageIds(chat, indexes));
            const remove = new Set(indexes);
            chat.messages = chat.messages.filter((_, index) => !remove.has(index));
            chat.message_count = Math.max(0, (chat.message_count || chat.messages.length) - remove.size);
            delete chat._contextUsage;
            clearMessageSelection();
            renderCurrentChatMessages();
            showToast('已删除该轮提问与回复', 'success');
            return true;
        }

        async function loadOlderMessages(chatId) {
            const chat = chats.find(c => c.id === chatId);
            const firstPosition = chat?.messages?.[0]?.position;
            if (!chat || !firstPosition) return;
            await loadChatMessages(chatId, firstPosition);
        }

        function closeSidebarOnMobile() {
            setMobileSidebarOpen(false);
        }

        function openArchivedChat(chatId) {
            if (!chatId || !chats.some(chat => chat.id === chatId)) {
                showToast('对应的历史会话已不存在');
                return;
            }
            selectChat(chatId).catch(error => setAuthStatus(error.message));
            closeSidebarOnMobile();
        }

        async function selectChat(chatId) {
            setFollowupQuote('');
            currentChatId = chatId;
            const chat = promoteChat(chatId);

            // 更新左侧列表高亮
            updateChatList();
            touchChatOnServer(chatId).catch(error => setAuthStatus(error.message));

            if (chat && !chat._messagesLoaded) {
                await loadChatMessages(chatId);
            }

            // 清空并重新加载消息
            let lastAssistantDiv = renderCurrentChatMessages();

            if (chatId === currentResponseChatId) {
                currentResponseDiv = lastAssistantDiv || addMessageToUI('assistant', currentResponse);
            } else {
                currentResponseDiv = null;
            }
        }

        // Server-backed search includes history that has not been paged into this browser.
        const chatSearchDialog = document.getElementById('chat-search-dialog');
        const chatSearchInput = document.getElementById('chat-search-input');
        const chatSearchResults = document.getElementById('chat-search-results');
        const chatSearchStatus = document.getElementById('chat-search-status');
        const chatSearchMore = document.getElementById('chat-search-more');
        let chatSearchTimer, chatSearchController, chatSearchGeneration = 0, chatSearchOffset = 0;

        function cancelChatSearch() {
            clearTimeout(chatSearchTimer);
            chatSearchController?.abort();
            chatSearchGeneration += 1;
            chatSearchResults.replaceChildren();
            chatSearchMore.hidden = true;
            chatSearchMore.disabled = false;
            chatSearchOffset = 0;
        }

        function highlightChatSearch(node, text, query) {
            // Never insert searched text or stored message content as HTML.
            const source = String(text || '');
            const lower = source.toLowerCase(), needle = query.toLowerCase();
            let start = 0, index;
            while (needle && (index = lower.indexOf(needle, start)) !== -1) {
                node.append(document.createTextNode(source.slice(start, index)));
                const mark = document.createElement('mark');
                mark.textContent = source.slice(index, index + query.length);
                node.append(mark);
                start = index + query.length;
            }
            node.append(document.createTextNode(source.slice(start)));
        }

        async function runChatSearch(append = false) {
            const query = chatSearchInput.value.trim();
            if (!query || !chatSearchDialog.open || !currentUser) return;
            chatSearchController?.abort();
            const controller = new AbortController();
            chatSearchController = controller;
            const generation = ++chatSearchGeneration, token = authToken;
            chatSearchStatus.textContent = '正在搜索…';
            chatSearchMore.disabled = true;
            try {
                const params = new URLSearchParams({q: query, limit: '30', offset: String(append ? chatSearchOffset : 0)});
                const data = await apiJson(`/api/chats/search?${params}`, {signal: controller.signal});
                if (generation !== chatSearchGeneration || token !== authToken || !chatSearchDialog.open) return;
                if (!append) { chatSearchResults.replaceChildren(); chatSearchResults.scrollTop = 0; }
                for (const result of data.chats || []) {
                    const button = document.createElement('button');
                    button.type = 'button';
                    button.className = 'chat-search-result';
                    const title = document.createElement('strong'), excerpt = document.createElement('span');
                    const date = document.createElement('small');
                    highlightChatSearch(title, result.title || '新对话', query);
                    highlightChatSearch(excerpt, result.snippet, query);
                    date.textContent = String(result.updated_at || '').slice(0, 10);
                    button.append(title, date, excerpt);
                    button.addEventListener('click', async () => {
                        if (token !== authToken) return;
                        button.disabled = true;
                        try {
                            if (!chats.some(chat => chat.id === result.id)) {
                                chats.push({...result, messages: [], _messagesLoaded: false, _hasMore: false, _loadedOffset: 0});
                            }
                            await selectChat(result.id);
                            chatSearchDialog.close();
                            showGeneralChat();
                            closeSidebarOnMobile();
                        } catch (error) {
                            chatSearchStatus.textContent = error.message || '打开会话失败，请重试';
                            button.disabled = false;
                        }
                    });
                    chatSearchResults.append(button);
                }
                chatSearchOffset = (append ? chatSearchOffset : 0) + (data.chats || []).length;
                chatSearchMore.hidden = !data.has_more;
                chatSearchStatus.textContent = chatSearchOffset ? `找到 ${chatSearchOffset}${data.has_more ? '+' : ''} 个会话` : '没有匹配的对话，试试其他关键词';
            } catch (error) {
                if (error.name !== 'AbortError' && generation === chatSearchGeneration) {
                    chatSearchStatus.textContent = error.message || '搜索失败，请重试';
                }
            } finally {
                if (generation === chatSearchGeneration) chatSearchMore.disabled = false;
            }
        }

        function openChatSearch() {
            if (!ensureLoggedIn() || chatSearchDialog.open) return;
            cancelChatSearch();
            chatSearchInput.value = '';
            chatSearchStatus.textContent = '输入关键词，查找你的历史对话';
            chatSearchDialog.showModal();
            chatSearchInput.focus();
        }
        function scheduleChatSearch(event) {
            cancelChatSearch();
            const query = chatSearchInput.value.trim();
            chatSearchStatus.textContent = query ? '正在搜索…' : '输入关键词，查找你的历史对话';
            if (query && !event.isComposing) chatSearchTimer = setTimeout(() => runChatSearch(), 250);
        }
        document.getElementById('chat-search-open').addEventListener('click', openChatSearch);
        document.getElementById('chat-search-close').addEventListener('click', () => chatSearchDialog.close());
        chatSearchDialog.addEventListener('close', () => {
            cancelChatSearch();
            document.getElementById('chat-search-open').focus();
        });
        chatSearchDialog.addEventListener('click', event => {
            const box = chatSearchDialog.getBoundingClientRect();
            if (event.target === chatSearchDialog && (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom)) chatSearchDialog.close();
        });
        chatSearchInput.addEventListener('input', scheduleChatSearch);
        chatSearchInput.addEventListener('compositionend', scheduleChatSearch);
        chatSearchMore.addEventListener('click', () => runChatSearch(true));
        chatSearchDialog.addEventListener('keydown', event => {
            if (event.isComposing) return;
            const buttons = [...chatSearchResults.querySelectorAll('button:not(:disabled)')];
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                event.preventDefault();
                const index = buttons.indexOf(document.activeElement);
                buttons[Math.max(0, Math.min(buttons.length - 1, index + (event.key === 'ArrowDown' ? 1 : -1)))]?.focus();
            } else if (event.key === 'Enter' && event.target === chatSearchInput) {
                event.preventDefault();
                buttons[0]?.click();
            }
        });
        document.addEventListener('keydown', event => {
            if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k' && !event.isComposing && !document.querySelector('dialog[open]')) {
                event.preventDefault(); openChatSearch();
            }
        });

        function markdownToSafeHtml(markdownText) {
            const text = normalizeAssistantMarkdown(markdownText || '');
            const mathSafe = stashMathBlocks(text);
            if (window.marked && window.DOMPurify) {
                const html = DOMPurify.sanitize(marked.parse(mathSafe.text), { USE_PROFILES: { html: true } });
                return prepareMermaidBlocks(restoreMathBlocks(html, mathSafe.blocks), text);
            }
            return escapeHtml(text);
        }

        function stashMathBlocks(text) {
            const blocks = [];
            const codeRanges = markdownCodeRanges(text);
            const safeText = (text || '').replace(/\\\[[\s\S]+?\\\]|\\\([^\n]+?\\\)|\$\$[\s\S]+?\$\$|\$([^$\n]+?)\$/g, (match, inlineBody, offset) => {
                if (isInMarkdownCode(offset, codeRanges)) return match;
                if (inlineBody !== undefined && !isLikelyInlineMath(inlineBody)) return match;
                const token = `\uE000MATH_BLOCK_${blocks.length}\uE001`;
                blocks.push(normalizeMathBlock(match));
                return token;
            });
            return { text: safeText, blocks };
        }

        function markdownCodeRanges(text) {
            const ranges = [];
            let openFence = null;
            let openMarker = '';
            for (const match of (text || '').matchAll(/^(```|~~~)[^\n]*(?:\n|$)/gm)) {
                if (openFence === null) {
                    openFence = match.index;
                    openMarker = match[1];
                } else if (match[1] === openMarker) {
                    ranges.push([openFence, match.index + match[0].length]);
                    openFence = null;
                    openMarker = '';
                }
            }
            if (openFence !== null) ranges.push([openFence, (text || '').length]);
            for (const match of (text || '').matchAll(/`[^`\n]*`/g)) {
                ranges.push([match.index, match.index + match[0].length]);
            }
            return ranges;
        }

        function isInMarkdownCode(offset, ranges) {
            return ranges.some(([start, end]) => offset >= start && offset < end);
        }

        function restoreMathBlocks(html, blocks) {
            return (html || '').replace(/\uE000MATH_BLOCK_(\d+)\uE001/g, (match, index) => {
                const block = blocks[Number(index)];
                return block === undefined ? match : escapeHtml(block);
            });
        }

        function normalizeMathBlock(match) {
            if (match.startsWith('$$')) return `\\[${match.slice(2, -2)}\\]`;
            if (match.startsWith('$')) return `\\(${match.slice(1, -1)}\\)`;
            return match;
        }

        function isLikelyInlineMath(body) {
            const text = (body || '').trim();
            if (!text) return false;
            return /\\[a-zA-Z]+|[{}_^=<>+\-*/]/.test(text)
                || (/^[A-Za-z0-9πμνφθλαβγδεωΩ(),.]+$/.test(text) && text.length <= 32);
        }

        function normalizeAssistantMarkdown(text) {
            return closeUnclosedMarkdownFence(normalizeLatexDelimiters(separateBareUrlsFromCjk((text || '')
                .replace(/[\u200b\u200c\u200d\ufeff]/g, '')
                .replace(/\uFFFD+/g, '')
                .replace(/\\\*\\\*/g, '**')
                .replace(/\\_\\_/g, '__'))));
        }

        function separateBareUrlsFromCjk(text) {
            const codeRanges = markdownCodeRanges(text);
            const cjkBoundary = /https?:\/\/[A-Za-z0-9._~:/?#\[\]@!$&'()*+,;=%-]+(?=[\u3000-\u303F\u3040-\u30FF\u3400-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF\uFF00-\uFFEF])/gu;
            return (text || '').replace(cjkBoundary, (match, offset) => {
                if (isInMarkdownCode(offset, codeRanges) || text.slice(Math.max(0, offset - 2), offset) === '](') return match;
                return `${match} `;
            });
        }

        function closeUnclosedMarkdownFence(text) {
            let openMarker = '';
            for (const match of (text || '').matchAll(/^(```|~~~)[^\n]*(?:\n|$)/gm)) {
                openMarker = openMarker && match[1] === openMarker ? '' : (openMarker || match[1]);
            }
            return openMarker ? `${text}${text.endsWith('\n') ? '' : '\n'}${openMarker}` : text;
        }

        function normalizeLatexDelimiters(text) {
            const latexCommand = String.raw`(?:begin|frac|sqrt|sum|int|prod|lim|quad|text|mu|nu|phi|alpha|beta|gamma|delta|theta|lambda|pi|sigma|omega|rightarrow|longrightarrow|leftarrow|Rightarrow|Leftarrow|times|cdot|leq|geq|neq|approx|infty)`;
            const looseBlock = new RegExp(String.raw`(^|\n)([ \t]*)\[\s*([\s\S]*?\\${latexCommand}[\s\S]*?)\s*\]\s*(?=\n|$)`, 'g');
            const codeRanges = markdownCodeRanges(text);
            return (text || '').replace(looseBlock, (match, lead, indent, body, offset) => {
                if (isInMarkdownCode(offset, codeRanges)) return match;
                return `${lead}${indent}\\[\n${body.trim()}\n\\]`;
            });
        }

        function latexToReadableText(source) {
            return (source || '').trim()
                .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1)/($2)')
                .replace(/\\sqrt\{([^{}]+)\}/g, '√($1)')
                .replace(/\^\{([^{}]+)\}/g, '^$1')
                .replace(/_\{([^{}]+)\}/g, '_$1')
                .replace(/\\rightarrow|\\to/g, '→')
                .replace(/\\leftarrow/g, '←')
                .replace(/\\Rightarrow/g, '⇒')
                .replace(/\\Leftarrow/g, '⇐')
                .replace(/\\times/g, '×')
                .replace(/\\cdot/g, '·')
                .replace(/\\leq/g, '≤')
                .replace(/\\geq/g, '≥')
                .replace(/\\neq/g, '≠')
                .replace(/\\approx/g, '≈')
                .replace(/\\infty/g, '∞')
                .replace(/\\alpha/g, 'α')
                .replace(/\\beta/g, 'β')
                .replace(/\\gamma/g, 'γ')
                .replace(/\\delta/g, 'δ')
                .replace(/\\theta/g, 'θ')
                .replace(/\\lambda/g, 'λ')
                .replace(/\\mu/g, 'μ')
                .replace(/\\pi/g, 'π')
                .replace(/\\sigma/g, 'σ')
                .replace(/\\omega/g, 'ω')
                .replace(/\\[a-zA-Z]+/g, command => command.slice(1))
                .replace(/[{}]/g, '');
        }

        function replaceInlineMath(holder) {
            const walker = document.createTreeWalker(holder, NodeFilter.SHOW_TEXT, {
                acceptNode(node) {
                    if (!node.nodeValue || !/[\\$]/.test(node.nodeValue)) return NodeFilter.FILTER_REJECT;
                    if (node.parentElement?.closest('pre, code, script, style, textarea, .mermaid')) return NodeFilter.FILTER_REJECT;
                    return NodeFilter.FILTER_ACCEPT;
                }
            });
            const nodes = [];
            while (walker.nextNode()) nodes.push(walker.currentNode);
            nodes.forEach(node => {
                const text = node.nodeValue;
                const parts = [];
                const regex = /\$([^$\n]+?)\$|\\\((.+?)\\\)/g;
                let lastIndex = 0;
                let match;
                while ((match = regex.exec(text)) !== null) {
                    const source = match[1] ?? match[2] ?? '';
                    if (!source.trim()) continue;
                    if (match[1] !== undefined && !isLikelyInlineMath(source)) continue;
                    parts.push(document.createTextNode(text.slice(lastIndex, match.index)));
                    const span = document.createElement('span');
                    span.className = 'assistant-inline-math';
                    span.textContent = latexToReadableText(source);
                    parts.push(span);
                    lastIndex = regex.lastIndex;
                }
                if (!parts.length) return;
                parts.push(document.createTextNode(text.slice(lastIndex)));
                node.replaceWith(...parts);
            });
        }

        function replaceResidualStrongMarkdown(holder) {
            const blockSelector = 'p, li, blockquote, td, th, h1, h2, h3, h4, h5, h6';
            const excludedSelector = 'pre, code, strong, script, style, textarea, .mermaid';
            holder.querySelectorAll(blockSelector).forEach(block => {
                while (true) {
                    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT, {
                        acceptNode(node) {
                            if (!node.nodeValue || !/(\*\*|__)/.test(node.nodeValue)) return NodeFilter.FILTER_REJECT;
                            if (node.parentElement?.closest(excludedSelector)) return NodeFilter.FILTER_REJECT;
                            if (node.parentElement?.closest(blockSelector) !== block) return NodeFilter.FILTER_REJECT;
                            return NodeFilter.FILTER_ACCEPT;
                        }
                    });
                    const openers = new Map();
                    let pair = null;
                    while (!pair && walker.nextNode()) {
                        const node = walker.currentNode;
                        for (const match of node.nodeValue.matchAll(/\*\*|__/g)) {
                            const marker = match[0];
                            const current = { node, offset: match.index, marker };
                            const opener = openers.get(marker);
                            if (!opener) {
                                openers.set(marker, current);
                                continue;
                            }
                            const range = document.createRange();
                            range.setStart(opener.node, opener.offset + marker.length);
                            range.setEnd(current.node, current.offset);
                            if (range.toString().trim()) {
                                pair = { opener, closer: current, marker };
                                break;
                            }
                            openers.set(marker, current);
                        }
                    }
                    if (!pair) break;

                    const { opener, closer, marker } = pair;
                    closer.node.deleteData(closer.offset, marker.length);
                    opener.node.deleteData(opener.offset, marker.length);
                    const range = document.createRange();
                    range.setStart(opener.node, opener.offset);
                    range.setEnd(closer.node, closer.offset - (opener.node === closer.node ? marker.length : 0));
                    const strong = document.createElement('strong');
                    strong.appendChild(range.extractContents());
                    range.insertNode(strong);
                }
                block.normalize();
            });
        }

        if (window.mermaid) {
            mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme: 'default' });
        }

        function isMermaidDefinition(text, className = '') {
            if (/\blanguage-(mermaid|mmd)\b/i.test(className || '')) return true;
            return /^(?:---[\s\S]*?---\s*)?(?:graph|flowchart|sequenceDiagram|classDiagram|stateDiagram(?:-v2)?|erDiagram|journey|gantt|pie|gitGraph|mindmap|timeline|quadrantChart|requirementDiagram|C4Context|sankey-beta|xyChart-beta|block-beta|packet-beta)\b/i.test((text || '').trim());
        }

        function extractMermaidSources(markdownText) {
            const sources = [];
            const fenceRegex = /(```|~~~)([^\n]*)\n([\s\S]*?)\1/g;
            for (const match of markdownText.matchAll(fenceRegex)) {
                const lang = (match[2] || '').trim().split(/\s+/)[0];
                const source = normalizeMermaidSource(match[3] || '');
                if (isMermaidDefinition(source, lang ? `language-${lang}` : '')) sources.push(source);
            }
            return sources;
        }

        function normalizeMermaidSource(source) {
            return (source || '').replace(/\r\n/g, '\n').replace(/^\n+|\n+$/g, '').replace(/<br\s*\/?>/gi, '<br/>');
        }

        function prepareMermaidBlocks(html, markdownText = '') {
            const rawSources = extractMermaidSources(markdownText);
            const holder = document.createElement('div');
            holder.innerHTML = html;
            holder.querySelectorAll('pre > code').forEach(code => {
                const renderedSource = normalizeMermaidSource(code.textContent || '');
                if (!isMermaidDefinition(renderedSource, code.className)) return;
                const source = rawSources.shift() || renderedSource;
                const diagram = document.createElement('div');
                diagram.className = 'mermaid mermaid-diagram';
                diagram.dataset.mermaidSource = source;
                diagram.textContent = source;
                code.parentElement.replaceWith(diagram);
            });
            if (!window.MathJax?.typesetPromise) replaceInlineMath(holder);
            replaceResidualStrongMarkdown(holder);
            return holder.innerHTML;
        }

        function cleanAssistantSectionText(text) {
            return (text || '')
                .replace(/^\s*```[\w-]*\s*/u, '')
                .replace(/\s*```\s*$/u, '')
                .trim();
        }

        function stripAssistantModeTip(text) {
            return (text || '').replace(
                /(?:^|\n)\s*(?:小提示|提示)[:：]\s*你可以输入\s*\[启动彩蛋模式\]\s*开启彩蛋模式[；;，,]?\s*也可以在(?:问题|提问)后面加\s*\[深度思考\]\s*让我更认真地分析\s*✨?\s*$/u,
                ''
            ).trim();
        }

        function stripUnrenderedCitations(text) {
            return (text || '')
                .replace(/\uFFFD+/g, '')
                .replace(/citeturn\d+search\d+|[【\[]\s*turn\d+search\d+\s*[】\]]|\bturn\d+search\d+\b/gu, '')
                .replace(/[ \t]+([，。！？,.!?；;])/g, '$1');
        }

        function assistantSectionKind(label) {
            return label === '正式回答' ? 'answer' : 'thinking';
        }

        function renderMarkdownSafely(markdownText) {
            const text = stripUnrenderedCitations(stripAssistantModeTip(markdownText || ''));
            // Only standalone marker lines split "思路/回答"; inline mentions must stay normal text.
            const markerRegex = /^\s*(?:```\s*)?(?:\[|【)(正在思考|思考过程|推理过程|正式回答)(?:\]|】)\s*(?:```)?\s*$/gmu;
            const matches = Array.from(text.matchAll(markerRegex));
            if (!matches.length) {
                return markdownToSafeHtml(text);
            }

            const sections = [];
            const before = cleanAssistantSectionText(text.slice(0, matches[0].index));
            if (before) {
                sections.push({ kind: 'answer', text: before, title: '回答', fromFormalAnswer: false });
            }
            matches.forEach((match, index) => {
                const start = match.index + match[0].length;
                const end = index + 1 < matches.length ? matches[index + 1].index : text.length;
                const sectionText = cleanAssistantSectionText(text.slice(start, end));
                if (!sectionText) return;
                const kind = assistantSectionKind(match[1]);
                sections.push({ kind, text: sectionText, title: kind === 'thinking' ? '思路' : '回答', fromFormalAnswer: kind === 'answer' });
            });
            if (!sections.length || !sections.some(section => section.fromFormalAnswer)) {
                markerRegex.lastIndex = 0;
                const markerlessText = cleanAssistantSectionText(text.replace(markerRegex, '\n'));
                return markdownToSafeHtml(markerlessText || text);
            }

            return sections.map(section => `
                <section class="assistant-section assistant-section-${section.kind}">
                    <div class="assistant-section-title">${section.title}</div>
                    <div class="assistant-section-body">${markdownToSafeHtml(section.text)}</div>
                </section>
            `).join('');
        }

        function wrapAssistantTables(root) {
            root?.querySelectorAll?.('.assistant-content table').forEach(table => {
                if (table.parentElement?.classList.contains('assistant-table-scroll')) return;
                const wrapper = document.createElement('div');
                wrapper.className = 'assistant-table-scroll';
                table.parentNode.insertBefore(wrapper, table);
                wrapper.appendChild(table);
            });
        }

        function addCodeCopyButtons(root) {
            root?.querySelectorAll?.('.assistant-content pre').forEach((pre, index) => {
                if (pre.closest('.assistant-code-block, .mermaid-diagram')) return;
                const code = pre.querySelector(':scope > code') || pre;
                const wrapper = document.createElement('div');
                wrapper.className = 'assistant-code-block';
                pre.parentNode.insertBefore(wrapper, pre);
                wrapper.appendChild(pre);

                const button = document.createElement('button');
                button.type = 'button';
                button.className = 'code-copy-btn';
                button.innerHTML = `${messageActionIcons.copy}<span>复制</span>`;
                button.title = '复制这段代码';
                button.setAttribute('aria-label', '复制这段代码');
                initializeCopyButton(button, root.dataset.copyScope ? `${root.dataset.copyScope}:code:${index}` : '');
                button.addEventListener('click', event => {
                    event.stopPropagation();
                    copyUserMessage(code.textContent || '', button);
                });
                wrapper.appendChild(button);
            });
        }

        function currentAssistantDisplayText() {
            const reasoning = stripUnrenderedCitations(currentReasoning || '').trimEnd();
            const answer = stripUnrenderedCitations(currentResponse || '');
            return reasoning ? `[正在思考]\n${reasoning}\n\n[正式回答]\n${answer}`.trimEnd() : answer;
        }

        function renderAssistantToolActivities() {
            if (!currentToolActivities.size) return '';
            const activities = Array.from(currentToolActivities.values());
            const cards = activities.map(tool => {
                const type = String(tool?.type || '');
                const name = String(tool?.name || type.replace(/_call$/, '') || 'tool');
                const status = ['in_progress', 'completed', 'failed'].includes(tool?.status) ? tool.status : 'in_progress';
                const isWeb = name === 'web_search' || type === 'web_search_call' || type === 'google_search_call';
                const isX = name === 'x_search' || type === 'x_search_call';
                const label = isWeb ? '联网搜索' : (isX ? 'X 搜索' : name);
                const detail = String(tool?.detail || '');
                const icon = isWeb
                    ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/></svg>'
                    : (isX
                        ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><path d="M5 4l14 16M19 4 5 20"/></svg>'
                        : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><path d="M14.7 6.3a4 4 0 0 0-5 5L4 17l3 3 5.7-5.7a4 4 0 0 0 5-5l-2.4 2.4-3-3Z"/></svg>');
                const statusLabel = status === 'completed' ? '已完成' : (status === 'failed' ? '失败' : '进行中');
                const statusIcon = status === 'in_progress'
                    ? '<span class="assistant-tool-spinner" aria-hidden="true"></span>'
                    : (status === 'failed' ? '!' : '✓');
                return `
                    <div class="assistant-tool-card" data-tool-status="${status}">
                        <span class="assistant-tool-icon">${icon}</span>
                        <div class="assistant-tool-main">
                            <div class="assistant-tool-head">
                                <span class="assistant-tool-title">工具调用 · ${escapeHtml(label)}</span>
                                <span class="assistant-tool-status">${statusIcon}${statusLabel}</span>
                            </div>
                            ${detail ? `<div class="assistant-tool-detail" title="${escapeHtml(detail)}">${escapeHtml(detail)}</div>` : ''}
                        </div>
                    </div>`;
            }).join('');
            const pendingCount = activities.filter(tool => tool?.status !== 'completed' && tool?.status !== 'failed').length;
            const failedCount = activities.filter(tool => tool?.status === 'failed').length;
            const summaryStatus = pendingCount ? `${pendingCount} 项进行中` : (failedCount ? `${failedCount} 项失败` : '已完成');
            const summaryType = pendingCount ? 'in_progress' : (failedCount ? 'failed' : 'completed');
            return `
                <details class="assistant-tool-activities" data-tool-summary-status="${summaryType}" ${currentToolActivitiesExpanded ? 'open' : ''}>
                    <summary class="assistant-tool-summary">
                        <span class="assistant-tool-summary-title">工具调用 · ${activities.length} 项</span>
                        <span class="assistant-tool-summary-status">${summaryStatus}</span>
                        <svg class="assistant-tool-caret" viewBox="0 0 20 20" fill="none" stroke="currentColor" aria-hidden="true"><path d="m6 8 4 4 4-4"/></svg>
                    </summary>
                    <div class="assistant-tool-list">${cards}</div>
                </details>`;
        }

        function bindAssistantToolDisclosure(messageDiv) {
            const details = messageDiv.querySelector('.assistant-tool-activities');
            if (!details) return;
            details.addEventListener('toggle', event => {
                if (event.isTrusted) currentToolActivitiesExpanded = details.open;
            });
        }

        function renderAssistantStreamMessage(messageDiv, final = false) {
            if (currentToolActivities.size && !currentToolActivitiesAutoCollapsed && !isResponsePlaceholder(currentResponse)) {
                currentToolActivitiesExpanded = false;
                currentToolActivitiesAutoCollapsed = true;
            }
            const tools = renderAssistantToolActivities();
            if (!stripUnrenderedCitations(currentReasoning || '')) {
                messageDiv.dataset.copyContent = currentResponse || '';
                messageDiv.innerHTML = `<div class="assistant-content">${tools}${renderMarkdownSafely(currentResponse)}</div>`;
                bindAssistantToolDisclosure(messageDiv);
                wrapAssistantTables(messageDiv);
                if (final) {
                    addCodeCopyButtons(messageDiv);
                    renderMermaidIn(messageDiv);
                    typesetMathIn(messageDiv);
                    addAssistantMessageActions(messageDiv, currentResponse);
                }
                return;
            }
            const combined = currentAssistantDisplayText();
            const answer = stripUnrenderedCitations(currentResponse || '');
            const reasoning = stripUnrenderedCitations(currentReasoning || '');
            const answerSection = answer ? `
                <section class="assistant-section assistant-section-answer">
                    <div class="assistant-section-title">回答</div>
                    <div class="assistant-section-body">${markdownToSafeHtml(answer)}</div>
                </section>
            ` : '';
            messageDiv.dataset.copyContent = combined;
            messageDiv.innerHTML = `
                <div class="assistant-content">
                    <section class="assistant-section assistant-section-thinking">
                        <div class="assistant-section-title">思路</div>
                        <div class="assistant-section-body">${markdownToSafeHtml(reasoning)}</div>
                    </section>
                    ${tools}
                    ${answerSection}
                </div>
            `;
            bindAssistantToolDisclosure(messageDiv);
            wrapAssistantTables(messageDiv);
            if (final) {
                addCodeCopyButtons(messageDiv);
                renderMermaidIn(messageDiv);
                typesetMathIn(messageDiv);
                addAssistantMessageActions(messageDiv, combined);
            }
        }

        function shouldClearReasoningForReplacement(content) {
            return /^(正在生成回复|正在生成图像|未能生成回复|错误[:：])/.test((content || '').trim());
        }

        function escapeHtml(value) {
            return String(value).replace(/[&<>"']/g, char => ({
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#39;'
            }[char]));
        }

        function fallbackCopyText(text, onDone) {
            const textarea = document.createElement('textarea');
            textarea.value = text;
            textarea.style.position = 'fixed';
            textarea.style.opacity = '0';
            document.body.appendChild(textarea);
            textarea.select();
            try {
                document.execCommand('copy');
                onDone(true);
            } catch (error) {
                onDone(false);
            } finally {
                textarea.remove();
            }
        }

        function copyUserMessage(text, button) {
            const oldContent = button.innerHTML;
            const oldTitle = button.title;
            const oldLabel = button.getAttribute('aria-label');
            const done = ok => {
                if (ok) {
                    if (!button.dataset.copyButtonKey) initializeCopyButton(button);
                    copiedButtonKeys.add(button.dataset.copyButtonKey);
                    showCopiedButton(button);
                    return;
                }
                button.innerHTML = button.dataset.messageActionIcon
                    ? messageActionIcons.error
                    : `${messageActionIcons.error}<span>复制失败</span>`;
                button.classList.add('message-action-error');
                button.title = '复制失败';
                button.setAttribute('aria-label', button.title);
                setTimeout(() => {
                    if (copiedButtonKeys.has(button.dataset.copyButtonKey)) {
                        showCopiedButton(button);
                        return;
                    }
                    button.innerHTML = oldContent;
                    button.title = oldTitle;
                    if (oldLabel) button.setAttribute('aria-label', oldLabel);
                    else button.removeAttribute('aria-label');
                    button.classList.remove('message-action-success', 'message-action-error');
                }, 1200);
            };

            if (navigator.clipboard && window.isSecureContext) {
                navigator.clipboard.writeText(text).then(() => done(true)).catch(() => fallbackCopyText(text, done));
            } else {
                fallbackCopyText(text, done);
            }
        }

        function buildFollowupMessage(quote, question, source = null) {
            const selected = String(quote || '').trim();
            const prompt = String(question || '').trim();
            const reference = source && (source.id || source.position)
                ? `【引用内容:${encodeURIComponent(JSON.stringify(source))}】`
                : followupQuoteStart;
            return selected ? `${reference}\n${selected}\n${followupQuoteEnd}\n${prompt}` : prompt;
        }

        function parseFollowupMessage(text) {
            const value = String(text || '');
            const firstBreak = value.indexOf('\n');
            const heading = firstBreak >= 0 ? value.slice(0, firstBreak) : value;
            const sourceMatch = heading.match(/^【引用内容:([^】]+)】$/);
            if (heading !== followupQuoteStart && !sourceMatch) return { quote: '', question: value, source: null };
            let source = null;
            if (sourceMatch) {
                try {
                    const parsed = JSON.parse(decodeURIComponent(sourceMatch[1]));
                    if (parsed && (typeof parsed.id === 'string' || Number.isInteger(parsed.position))) source = parsed;
                } catch (_) {
                    return { quote: '', question: value, source: null };
                }
            }
            const prefix = `${heading}\n`;
            const separator = `\n${followupQuoteEnd}\n`;
            const end = value.lastIndexOf(separator);
            if (end < prefix.length) return { quote: '', question: value, source: null };
            return {
                quote: value.slice(prefix.length, end).trim(),
                question: value.slice(end + separator.length).trim(),
                source
            };
        }

        function setFollowupQuote(text, source = null) {
            const normalized = String(text || '').replace(/\r\n?/g, '\n').trim();
            const clipped = normalized.slice(0, maxFollowupQuoteChars);
            followupQuote = clipped;
            followupSource = clipped ? source : null;
            selectionFollowupReference.hidden = !clipped;
            selectionFollowupReferenceText.textContent = clipped;
            if (clipped) selectionFollowupReferenceText.title = clipped;
            else selectionFollowupReferenceText.removeAttribute('title');
            if (normalized.length > maxFollowupQuoteChars) {
                showToast(`选中内容较长，已引用前 ${maxFollowupQuoteChars} 字`);
            }
        }

        function hideSelectionFollowup() {
            clearTimeout(selectionFollowupTimer);
            selectedFollowupText = '';
            selectedFollowupSource = null;
            selectionFollowupButton.hidden = true;
            selectionFollowupButton.style.visibility = '';
        }

        function selectedMessageReference(messageDiv) {
            const chat = chats.find(item => item.id === currentChatId);
            const index = messageDomIndex(messageDiv);
            if (!chat || index < 0) return null;
            const message = chat.messages?.[index];
            return {
                id: typeof message?.id === 'string' ? message.id : '',
                position: messagePosition(chat, index)
            };
        }

        function showSelectionFollowup() {
            const selection = window.getSelection?.();
            if (!selection || selection.isCollapsed || !selection.rangeCount) {
                hideSelectionFollowup();
                return;
            }
            const anchor = selection.anchorNode;
            const focus = selection.focusNode;
            if (!anchor || !focus || !messagesDiv.contains(anchor) || !messagesDiv.contains(focus)) {
                hideSelectionFollowup();
                return;
            }
            const anchorMessage = (anchor.nodeType === Node.ELEMENT_NODE ? anchor : anchor.parentElement)
                ?.closest('.user-message, .assistant-message');
            const focusMessage = (focus.nodeType === Node.ELEMENT_NODE ? focus : focus.parentElement)
                ?.closest('.user-message, .assistant-message');
            if (!anchorMessage || anchorMessage !== focusMessage) {
                hideSelectionFollowup();
                return;
            }
            const text = selection.toString().replace(/\r\n?/g, '\n').trim();
            if (!text) {
                hideSelectionFollowup();
                return;
            }
            const range = selection.getRangeAt(0);
            const rects = Array.from(range.getClientRects()).filter(rect => rect.width || rect.height);
            const rect = rects.at(-1) || range.getBoundingClientRect();
            if (!rect || (!rect.width && !rect.height)) {
                hideSelectionFollowup();
                return;
            }
            selectedFollowupText = text;
            selectedFollowupSource = selectedMessageReference(anchorMessage);
            selectionFollowupButton.hidden = false;
            selectionFollowupButton.style.visibility = 'hidden';
            requestAnimationFrame(() => {
                if (selectionFollowupButton.hidden) return;
                const width = selectionFollowupButton.offsetWidth;
                const height = selectionFollowupButton.offsetHeight;
                const left = Math.min(window.innerWidth - width - 10, Math.max(10, rect.left + rect.width / 2 - width / 2));
                const above = rect.top - height - 9;
                const top = above >= 8 ? above : Math.min(window.innerHeight - height - 8, rect.bottom + 9);
                selectionFollowupButton.style.left = `${left}px`;
                selectionFollowupButton.style.top = `${Math.max(8, top)}px`;
                selectionFollowupButton.style.visibility = 'visible';
            });
        }

        function scheduleSelectionFollowup() {
            clearTimeout(selectionFollowupTimer);
            if (selectingChatText) return;
            selectionFollowupTimer = setTimeout(showSelectionFollowup, 120);
        }

        selectionFollowupButton.addEventListener('pointerdown', event => event.preventDefault());
        selectionFollowupButton.addEventListener('click', () => {
            if (!selectedFollowupText) return;
            userInput.placeholder = '针对引用内容继续提问...';
            setFollowupQuote(selectedFollowupText, selectedFollowupSource);
            hideSelectionFollowup();
            window.getSelection?.()?.removeAllRanges();
            userInput.focus();
        });
        clearSelectionFollowupButton.addEventListener('click', () => {
            setFollowupQuote('');
            userInput.placeholder = defaultUserInputPlaceholder;
            userInput.focus();
        });
        messagesDiv.addEventListener('pointerdown', () => {
            selectingChatText = true;
        });
        document.addEventListener('selectionchange', scheduleSelectionFollowup);
        document.addEventListener('pointerdown', event => {
            if (!selectionFollowupButton.contains(event.target)) hideSelectionFollowup();
        });
        document.addEventListener('pointerup', () => {
            if (!selectingChatText) return;
            selectingChatText = false;
            scheduleSelectionFollowup();
        });
        document.addEventListener('pointercancel', () => {
            selectingChatText = false;
        });
        document.addEventListener('scroll', hideSelectionFollowup, true);
        window.addEventListener('resize', hideSelectionFollowup);
        document.addEventListener('keydown', event => {
            if (event.key === 'Escape') hideSelectionFollowup();
        });

        function editUserMessage(messageDiv, editButton, messageIndex, text, images = [], files = []) {
            if (currentResponseChatId) {
                showToast('请等待当前回复完成后再编辑');
                return;
            }
            const chat = chats.find(c => c.id === currentChatId);
            if (!chat || !chat.messages[messageIndex] || chat.messages[messageIndex].role !== 'user') return;
            const message = chat.messages[messageIndex];
            const rich = ['vision', 'rich'].includes(message.type)
                ? parseUserRichContent(message.content)
                : { text, images, files };
            const followup = parseFollowupMessage(rich.text || text || '');
            messagesDiv.querySelector('.inline-edit-cancel-btn')?.click();

            const editor = document.createElement('div');
            editor.className = 'inline-message-editor';
            if (followup.quote) {
                const quote = document.createElement('div');
                quote.className = 'inline-message-edit-quote';
                quote.textContent = `引用：${followup.quote}`;
                editor.appendChild(quote);
            }
            const textarea = document.createElement('textarea');
            textarea.className = 'inline-message-edit-textarea';
            textarea.value = followup.question;
            textarea.setAttribute('aria-label', '编辑消息内容');
            textarea.placeholder = '编辑消息内容';
            const resize = () => {
                textarea.style.height = 'auto';
                textarea.style.height = `${Math.min(Math.max(textarea.scrollHeight, 72), 360)}px`;
            };
            textarea.addEventListener('input', resize);
            editor.appendChild(textarea);

            const editImages = rich.images?.length ? rich.images : images;
            const editFiles = rich.files?.length ? rich.files : files;
            if (editImages.length || editFiles.length) {
                const note = document.createElement('div');
                note.className = 'inline-message-edit-attachments';
                note.textContent = `保留附件：${editImages.length ? `${editImages.length} 张图片` : ''}${editImages.length && editFiles.length ? '、' : ''}${editFiles.length ? `${editFiles.length} 个文件` : ''}`;
                editor.appendChild(note);
            }

            const actions = editButton.closest('.message-actions');
            const sendButton = document.createElement('button');
            sendButton.type = 'button';
            sendButton.className = 'message-action-btn inline-edit-send-btn';
            setMessageActionIcon(sendButton, 'send', '发送编辑后的消息并清空后续对话');
            const cancelButton = document.createElement('button');
            cancelButton.type = 'button';
            cancelButton.className = 'message-action-btn inline-edit-cancel-btn';
            setMessageActionIcon(cancelButton, 'cancel', '取消编辑');

            const cancel = () => {
                editor.remove();
                cancelButton.remove();
                sendButton.replaceWith(editButton);
                messageDiv.classList.remove('message-inline-editing');
            };
            const submit = () => {
                if (!textarea.value.trim() && !editImages.length && !editFiles.length) {
                    showToast('消息不能为空');
                    textarea.focus();
                    return;
                }
                sendMessage({
                    text: textarea.value,
                    quote: followup.quote,
                    source: followup.source,
                    images: editImages,
                    files: editFiles,
                    editedIndex: messageIndex
                }).catch(error => setAuthStatus(error.message));
            };
            sendButton.addEventListener('click', submit);
            cancelButton.addEventListener('click', cancel);
            textarea.addEventListener('keydown', event => {
                if (event.key === 'Escape') {
                    event.preventDefault();
                    cancel();
                } else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                    event.preventDefault();
                    submit();
                }
            });

            messageDiv.classList.add('message-inline-editing');
            messageDiv.insertBefore(editor, actions);
            editButton.replaceWith(sendButton);
            actions.appendChild(cancelButton);
            requestAnimationFrame(() => {
                resize();
                textarea.focus();
                textarea.setSelectionRange(textarea.value.length, textarea.value.length);
            });
        }

        async function regenerateAssistantResponse(messageDiv, fallbackIndex = null) {
            if (currentResponseChatId) {
                showToast('请等待当前回复完成后再重新回答');
                return;
            }
            if (messagesDiv.querySelector('.message-inline-editing')) {
                showToast('请先发送或取消正在编辑的消息');
                return;
            }
            const answerIndex = Number.isInteger(fallbackIndex) ? fallbackIndex : messageDomIndex(messageDiv);
            const chat = chats.find(c => c.id === currentChatId);
            const sourceRole = chat?.messages?.[answerIndex]?.role;
            if (!chat || answerIndex < 0 || !['user', 'assistant'].includes(sourceRole)) return;
            let userIndex = sourceRole === 'user' ? answerIndex : -1;
            if (sourceRole === 'assistant') {
                for (let index = answerIndex - 1; index >= 0; index--) {
                    if (chat.messages[index]?.role === 'user') {
                        userIndex = index;
                        break;
                    }
                }
            }
            if (userIndex < 0) {
                showToast('没有找到可重新回答的用户提问');
                return;
            }
            const question = chat.messages[userIndex];
            const rich = ['vision', 'rich'].includes(question.type)
                ? parseUserRichContent(question.content)
                : { text: question.content || '', images: [], files: [] };
            const followup = parseFollowupMessage(rich.text || '');
            const resolved = await resolveMessageAttachments(userIndex, rich, question);
            sendMessage({
                text: followup.question,
                quote: followup.quote,
                source: followup.source,
                images: resolved.images,
                files: resolved.files,
                editedIndex: userIndex
            }).catch(error => setAuthStatus(error.message));
        }

        function stopResponse() {
            if (!currentResponseId) return;
            const stoppedChatId = currentResponseChatId;
            const stoppedDiv = currentResponseDiv;
            const stoppedDuringCompaction = contextCompactionActive;
            socket.emit('stop_response', { response_id: currentResponseId, chat_id: stoppedChatId, auth_token: authToken });
            clearActiveResponseLoading();
            if (stoppedDiv && isResponsePlaceholder(messageRawContent(stoppedDiv))) {
                renderAssistantTextMessage(stoppedDiv, '已停止输出。');
                stoppedDiv.classList.add('stopped-message');
                saveAssistantMessage('已停止输出。', 'text', true, stoppedChatId);
                if (currentRequestUserMessage && !stoppedDuringCompaction) {
                    persistLocalMessages(stoppedChatId, [
                        currentRequestUserMessage,
                        { role: 'assistant', content: '已停止输出。', type: 'text' }
                    ], currentRequestTruncateFrom).catch(error => setAuthStatus(error.message));
                }
            }
            clearResponseState();
        }

        function sendOrStop() {
            if (currentResponseId) {
                stopResponse();
            } else {
                sendMessage();
            }
        }

        function messageDomIndex(messageDiv) {
            return Array.from(messagesDiv.querySelectorAll('.user-message, .assistant-message, .context-compression-message')).indexOf(messageDiv);
        }

        function timelineRoundIndexes(chat, userIndex) {
            if (!chat || chat.messages?.[userIndex]?.role !== 'user') return [];
            const indexes = [userIndex];
            if (chat.messages?.[userIndex + 1]?.role === 'assistant') indexes.push(userIndex + 1);
            return indexes;
        }

        function toggleTimelineRoundSelection(userMessageDiv) {
            const chat = chats.find(c => c.id === currentChatId);
            const indexes = timelineRoundIndexes(chat, messageDomIndex(userMessageDiv));
            if (!indexes.length) return;
            const selected = indexes.every(index => selectedMessageIndexes.has(index));
            indexes.forEach(index => selected ? selectedMessageIndexes.delete(index) : selectedMessageIndexes.add(index));
            updateMessageSelectionUI();
        }

        function updateMessageSelectionUI() {
            const count = selectedMessageIndexes.size;
            const chat = chats.find(c => c.id === currentChatId);
            const roundCount = (chat?.messages || []).reduce((total, message, index) => (
                message.role === 'user'
                && timelineRoundIndexes(chat, index).every(item => selectedMessageIndexes.has(item))
                    ? total + 1
                    : total
            ), 0);
            if (messageDeleteBar) messageDeleteBar.style.display = count ? 'flex' : 'none';
            if (messageDeleteCount) messageDeleteCount.textContent = roundCount
                ? `已选择 ${count} 条消息 · ${roundCount} 轮`
                : `已选择 ${count} 条消息`;
            messagesDiv.querySelectorAll('.user-message, .assistant-message, .context-compression-message').forEach((messageDiv, index) => {
                const selected = selectedMessageIndexes.has(index);
                messageDiv.classList.toggle('message-delete-selected', selected);
                messageDiv.querySelectorAll('.message-delete-btn').forEach(button => {
                    button.classList.toggle('active', selected);
                    button.setAttribute('aria-pressed', selected ? 'true' : 'false');
                });
            });
            conversationTimeline?.querySelectorAll('.conversation-timeline-entry[data-message-index]').forEach(entry => {
                const indexes = timelineRoundIndexes(chat, Number(entry.dataset.messageIndex));
                const selected = indexes.length > 0 && indexes.every(index => selectedMessageIndexes.has(index));
                entry.classList.toggle('round-selected', selected);
                const button = entry.querySelector('.conversation-timeline-select');
                button?.classList.toggle('selected', selected);
                button?.setAttribute('aria-pressed', selected ? 'true' : 'false');
            });
        }

        function clearMessageSelection() {
            selectedMessageIndexes.clear();
            updateMessageSelectionUI();
        }

        function toggleMessageDeleteSelection(messageDiv, fallbackIndex = null) {
            const index = Number.isInteger(fallbackIndex) ? fallbackIndex : messageDomIndex(messageDiv);
            const chat = chats.find(c => c.id === currentChatId);
            if (!chat || index < 0 || index >= (chat.messages || []).length) return;
            if (selectedMessageIndexes.has(index)) {
                selectedMessageIndexes.delete(index);
            } else {
                selectedMessageIndexes.add(index);
            }
            updateMessageSelectionUI();
        }

        function chatLoadedOffset(chat) {
            return Number.isInteger(chat?._loadedOffset) ? chat._loadedOffset : 0;
        }

        function chatAbsoluteIndexes(chat, indexes) {
            const offset = chatLoadedOffset(chat);
            return indexes.map(index => offset + index);
        }

        function messagePosition(chat, index) {
            const stored = Number(chat?.messages?.[index]?.position);
            if (Number.isInteger(stored) && stored > 0) return stored;
            for (let previous = index - 1; previous >= 0; previous--) {
                const position = Number(chat?.messages?.[previous]?.position);
                if (Number.isInteger(position) && position > 0) return position + index - previous;
            }
            return chatLoadedOffset(chat) + index + 1;
        }

        function jumpToMessage(message) {
            if (!message) return;
            message.scrollIntoView({ behavior: 'smooth', block: 'center' });
            message.classList.remove('timeline-jump-target');
            void message.offsetWidth;
            message.classList.add('timeline-jump-target');
            window.setTimeout(() => message.classList.remove('timeline-jump-target'), 1400);
        }

        function referencedMessage(source) {
            if (!source) return null;
            return Array.from(messagesDiv.querySelectorAll('.user-message, .assistant-message')).find(message =>
                (source.id && message.dataset.messageId === source.id)
                || (source.position && Number(message.dataset.messagePosition) === Number(source.position))
            ) || null;
        }

        async function jumpToFollowupSource(source) {
            let target = referencedMessage(source);
            const chat = chats.find(item => item.id === currentChatId);
            while (!target && chat?._hasMore) {
                await loadOlderMessages(chat.id);
                target = referencedMessage(source);
            }
            if (!target) {
                showToast('原引用消息已删除或无法加载');
                return;
            }
            jumpToMessage(target);
        }

        function selectedMessageIds(chat, indexes) {
            const ids = indexes.map(index => chat.messages?.[index]?.id).filter(Boolean);
            return ids.length === indexes.length ? ids : [];
        }

        async function deleteSelectedMessages() {
            if (!ensureLoggedIn()) return;
            const chat = chats.find(c => c.id === currentChatId);
            if (!chat || !selectedMessageIndexes.size) return;
            if (currentResponseChatId) {
                showToast('请等待当前回复完成后再删除消息');
                return;
            }
            const indexes = Array.from(selectedMessageIndexes).sort((a, b) => a - b);
            if (!await confirmAction(
                `删除后，这 ${indexes.length} 条内容不会再作为上下文发送给模型，且无法恢复。`,
                '删除选中的消息？',
                '永久删除'
            )) return;
            await deleteChatMessages(currentChatId, chatAbsoluteIndexes(chat, indexes), selectedMessageIds(chat, indexes));
            const remove = new Set(indexes);
            chat.messages = (chat.messages || []).filter((_, index) => !remove.has(index));
            chat.message_count = Math.max(0, (chat.message_count || chat.messages.length) - remove.size);
            delete chat._contextUsage;
            clearMessageSelection();
            renderCurrentChatMessages();
        }

        function movedChatTitle(messages) {
            const first = messages.find(message => message.role === 'user') || messages[0];
            const content = ['vision', 'rich'].includes(first?.type)
                ? parseUserRichContent(first?.content).text
                : first?.content;
            const text = String(content || '转移的消息').replace(/\s+/g, ' ').trim();
            return '转移：' + (text.slice(0, 30) || '转移的消息');
        }

        async function moveSelectedMessages() {
            if (!ensureLoggedIn()) return;
            const chat = chats.find(c => c.id === currentChatId);
            if (!chat || !selectedMessageIndexes.size) return;
            if (currentResponseChatId) {
                showToast('请等待当前回复完成后再转移消息');
                return;
            }
            const indexes = Array.from(selectedMessageIndexes).sort((a, b) => a - b);
            const selectedMessages = indexes.map(index => chat.messages?.[index]).filter(Boolean);
            if (!selectedMessages.length) return;
            if (!await confirmAction(
                `转移后，这 ${selectedMessages.length} 条内容不会再作为原对话上下文发送给模型。`,
                '转移到新对话？',
                '确认转移',
                false
            )) return;
            const data = await moveChatMessagesToNewChat(currentChatId, chatAbsoluteIndexes(chat, indexes), movedChatTitle(selectedMessages), selectedMessageIds(chat, indexes));
            const movedChat = data?.chat;
            if (!movedChat) throw new Error('转移失败');
            const remove = new Set(indexes);
            chat.messages = (chat.messages || []).filter((_, index) => !remove.has(index));
            chat.message_count = Math.max(0, (chat.message_count || chat.messages.length) - remove.size);
            delete chat._contextUsage;
            movedChat._messagesLoaded = true;
            movedChat._loadedOffset = 0;
            movedChat._hasMore = false;
            movedChat.message_count = movedChat.messages?.length || 0;
            chats = [movedChat, ...chats.filter(item => item.id !== movedChat.id)];
            currentChatId = movedChat.id;
            clearMessageSelection();
            updateChatList();
            renderCurrentChatMessages();
            showGeneralChat();
            setAuthStatus(`已转移 ${movedChat.messages?.length || selectedMessages.length} 条消息到新对话`, true);
        }

        moveSelectedMessagesButton?.addEventListener('click', () => {
            moveSelectedMessages().catch(error => setAuthStatus(error.message));
        });
        deleteSelectedMessagesButton?.addEventListener('click', () => {
            deleteSelectedMessages().catch(error => setAuthStatus(error.message));
        });
        clearMessageSelectionButton?.addEventListener('click', clearMessageSelection);

        async function loadMessageImages(messageIndex) {
            const chatId = currentChatId;
            const chat = chats.find(c => c.id === chatId);
            const message = chat?.messages?.[messageIndex];
            if (!message) return [];
            if (!message.images_omitted) {
                if (['vision', 'rich'].includes(message.type)) return parseUserRichContent(message.content).images;
                return message.type === 'image' && isImageDataUrl(message.content) ? [message.content] : [];
            }
            if (!message.id) throw new Error('这条消息还没有图片索引，请刷新后重试');
            const data = await apiJson('/api/chats/' + encodeURIComponent(chatId) + '/messages/' + encodeURIComponent(message.id) + '/images');
            const images = (Array.isArray(data.images) ? data.images : []).filter(isImageDataUrl);
            if (message.type === 'rich') {
                const rich = parseUserRichContent(message.content);
                message.content = userRichContent(rich.text, images, rich.files);
            } else if (message.type === 'vision') {
                const vision = parseUserVisionContent(message.content);
                message.content = userVisionContent(vision.text, images);
            } else if (message.type === 'image') {
                message.content = images[0] || '';
            }
            message.images_omitted = false;
            message.image_count = images.length;
            if (currentChatId === chatId) renderCurrentChatMessages(false);
            return images;
        }

        async function loadMessageFiles(messageIndex) {
            const chatId = currentChatId;
            const chat = chats.find(c => c.id === chatId);
            const message = chat?.messages?.[messageIndex];
            if (!message || message.type !== 'rich') return [];
            if (!message.files_omitted) return parseUserRichContent(message.content).files;
            if (!message.id) throw new Error('这条消息还没有附件索引，请刷新后重试');
            const data = await apiJson('/api/chats/' + encodeURIComponent(chatId) + '/messages/' + encodeURIComponent(message.id) + '/files');
            const files = (Array.isArray(data.files) ? data.files : []).map(normalizeUserFile).filter(file => file?.text);
            const rich = parseUserRichContent(message.content);
            message.content = userRichContent(rich.text, rich.images, files);
            message.files_omitted = false;
            message.file_count = files.length;
            if (currentChatId === chatId) renderCurrentChatMessages(false);
            return files;
        }

        async function resolveMessageAttachments(messageIndex, rich, messageMeta = null) {
            let images = rich.images;
            let files = rich.files;
            if (messageMeta?.images_omitted) images = await loadMessageImages(messageIndex);
            if (messageMeta?.files_omitted) files = await loadMessageFiles(messageIndex);
            return { images, files };
        }

        function addDeferredImageButton(parent, messageIndex, count = 1) {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'deferred-image-btn';
            button.textContent = `加载图片${count > 1 ? ` ×${count}` : ''}`;
            button.addEventListener('click', async event => {
                event.stopPropagation();
                button.disabled = true;
                button.textContent = '加载中...';
                try {
                    await loadMessageImages(messageIndex);
                } catch (error) {
                    button.disabled = false;
                    button.textContent = '加载失败，重试';
                    setAuthStatus(error.message);
                }
            });
            parent.appendChild(button);
        }

        function addUserMessageActions(messageDiv, content, messageIndex, type = 'text', messageMeta = null) {
            const rich = ['vision', 'rich'].includes(type)
                ? parseUserRichContent(content)
                : { text: content, images: [], files: [] };
            const imagesOmitted = !!messageMeta?.images_omitted;
            const filesOmitted = !!messageMeta?.files_omitted;
            const hasFiles = rich.files.length || filesOmitted;
            const textContent = rich.text || (hasFiles ? '请分析附件' : ((rich.images.length || imagesOmitted) ? '请分析图片' : ''));
            const followup = parseFollowupMessage(textContent);
            const copyText = followup.quote ? `引用：${followup.quote}\n\n${followup.question}` : textContent;
            messageDiv.dataset.timelinePreview = followup.question || (hasFiles ? '附件提问' : '图片提问');
            const contentDiv = document.createElement('div');
            contentDiv.className = 'message-content';
            if (followup.quote) {
                const quote = document.createElement(followup.source ? 'button' : 'div');
                quote.className = `user-followup-quote${followup.source ? ' user-followup-quote-link' : ''}`;
                if (followup.source) {
                    quote.type = 'button';
                    quote.title = '跳转到原引用消息';
                    quote.setAttribute('aria-label', '跳转到原引用消息');
                    quote.addEventListener('click', event => {
                        event.stopPropagation();
                        jumpToFollowupSource(followup.source).catch(error => setAuthStatus(error.message));
                    });
                }
                quote.innerHTML = '<span class="user-followup-quote-label">引用</span>';
                const quoteText = document.createElement('span');
                quoteText.className = 'user-followup-quote-text';
                quoteText.textContent = followup.quote;
                quote.appendChild(quoteText);
                contentDiv.appendChild(quote);
                const question = document.createElement('div');
                question.className = 'user-followup-question';
                question.textContent = followup.question;
                contentDiv.appendChild(question);
            } else {
                contentDiv.textContent = textContent;
            }
            renderUserImages(contentDiv, rich.images);
            if (imagesOmitted) addDeferredImageButton(contentDiv, messageIndex, messageMeta?.image_count || 1);
            renderUserFiles(contentDiv, rich.files, filesOmitted, messageMeta?.file_count || 0);

            const actionsDiv = document.createElement('div');
            actionsDiv.className = 'message-actions';

            const copyButton = document.createElement('button');
            copyButton.type = 'button';
            copyButton.className = 'message-action-btn';
            setMessageActionIcon(copyButton, 'copy', '复制这条消息');
            initializeCopyButton(copyButton, messageDiv.dataset.copyScope ? `${messageDiv.dataset.copyScope}:message` : '');
            copyButton.addEventListener('click', event => {
                event.stopPropagation();
                copyUserMessage(copyText, copyButton);
            });

            const regenerateButton = document.createElement('button');
            regenerateButton.type = 'button';
            regenerateButton.className = 'message-action-btn regenerate-btn';
            setMessageActionIcon(regenerateButton, 'retry', '重新生成此轮回复，并清空后续对话');
            regenerateButton.addEventListener('click', event => {
                event.stopPropagation();
                regenerateAssistantResponse(messageDiv, messageIndex).catch(error => setAuthStatus(error.message));
            });

            const editButton = document.createElement('button');
            editButton.type = 'button';
            editButton.className = 'message-action-btn edit-btn';
            setMessageActionIcon(editButton, 'edit', '编辑这条消息并清空后续对话');
            editButton.addEventListener('click', async event => {
                event.stopPropagation();
                try {
                    const resolved = await resolveMessageAttachments(messageIndex, rich, messageMeta);
                    editUserMessage(messageDiv, editButton, messageIndex, textContent, resolved.images, resolved.files);
                } catch (error) {
                    setAuthStatus(error.message);
                }
            });

            const deleteButton = document.createElement('button');
            deleteButton.type = 'button';
            deleteButton.className = 'message-action-btn message-delete-btn';
            setMessageActionIcon(deleteButton, 'delete', '选择这条消息');
            deleteButton.title = '选择/取消选择这条消息，稍后批量操作';
            deleteButton.setAttribute('aria-pressed', 'false');
            deleteButton.addEventListener('click', event => {
                event.stopPropagation();
                toggleMessageDeleteSelection(messageDiv, messageIndex);
            });

            actionsDiv.appendChild(copyButton);
            actionsDiv.appendChild(regenerateButton);
            actionsDiv.appendChild(editButton);
            actionsDiv.appendChild(deleteButton);
            messageDiv.appendChild(contentDiv);
            messageDiv.appendChild(actionsDiv);
        }

        function addAssistantMessageActions(messageDiv, content, messageIndex = null) {
            if (!content && messageIndex === null) return;
            const actionsDiv = document.createElement('div');
            actionsDiv.className = 'message-actions assistant-message-actions';

            const copyButton = document.createElement('button');
            copyButton.type = 'button';
            copyButton.className = 'message-action-btn assistant-copy-btn';
            setMessageActionIcon(copyButton, 'copy', '复制这条回复');
            initializeCopyButton(copyButton, messageDiv.dataset.copyScope ? `${messageDiv.dataset.copyScope}:message` : '');
            copyButton.addEventListener('click', event => {
                event.stopPropagation();
                copyUserMessage(content, copyButton);
            });

            const regenerateButton = document.createElement('button');
            regenerateButton.type = 'button';
            regenerateButton.className = 'message-action-btn regenerate-btn';
            setMessageActionIcon(regenerateButton, 'retry', '重新生成此轮回复，并清空后续对话');
            regenerateButton.addEventListener('click', event => {
                event.stopPropagation();
                regenerateAssistantResponse(messageDiv, messageIndex).catch(error => setAuthStatus(error.message));
            });

            const deleteButton = document.createElement('button');
            deleteButton.type = 'button';
            deleteButton.className = 'message-action-btn message-delete-btn';
            setMessageActionIcon(deleteButton, 'delete', '选择这条消息');
            deleteButton.title = '选择/取消选择这条消息，稍后批量操作';
            deleteButton.setAttribute('aria-pressed', 'false');
            deleteButton.addEventListener('click', event => {
                event.stopPropagation();
                toggleMessageDeleteSelection(messageDiv, messageIndex);
            });

            if (content) {
                actionsDiv.appendChild(regenerateButton);
                actionsDiv.appendChild(copyButton);
            }
            actionsDiv.appendChild(deleteButton);
            messageDiv.appendChild(actionsDiv);
        }

        function renderAssistantTextMessage(messageDiv, content, messageIndex = null) {
            messageDiv.dataset.copyContent = content || '';
            messageDiv.innerHTML = `<div class="assistant-content">${renderMarkdownSafely(content)}</div>`;
            wrapAssistantTables(messageDiv);
            addCodeCopyButtons(messageDiv);
            renderMermaidIn(messageDiv);
            typesetMathIn(messageDiv);
            addAssistantMessageActions(messageDiv, content, messageIndex);
        }

        function typesetMathIn(root) {
            if (!root || !window.MathJax?.typesetPromise) return;
            MathJax.typesetPromise([root]).catch(error => console.warn('MathJax render failed:', error));
        }

        function renderMermaidIn(root) {
            if (!window.mermaid || !root?.querySelector?.('.mermaid')) return;
            Promise.resolve(mermaid.run({ nodes: root.querySelectorAll('.mermaid') }))
                .then(() => {
                    fixMermaidSvgBreaks(root);
                    addMermaidCopyButtons(root);
                })
                .catch(error => {
                    root.querySelectorAll('.mermaid').forEach(node => {
                        const source = node.dataset.mermaidSource || '';
                        node.classList.add('mermaid-fallback');
                        node.replaceChildren();
                        const title = document.createElement('div');
                        title.className = 'mermaid-fallback-title';
                        title.textContent = source ? 'Mermaid 图表渲染失败，已显示原始代码' : 'Mermaid 图表渲染失败';
                        node.appendChild(title);
                        if (source) {
                            const pre = document.createElement('pre');
                            pre.className = 'mermaid-fallback-source';
                            pre.textContent = source;
                            node.appendChild(pre);
                        }
                    });
                    addMermaidCopyButtons(root);
                    console.warn('Mermaid render failed:', error);
                });
        }

        function addMermaidCopyButtons(root) {
            root.querySelectorAll('.mermaid-diagram[data-mermaid-source]').forEach((diagram, index) => {
                if (diagram.querySelector('.mermaid-copy-btn')) return;
                const button = document.createElement('button');
                button.type = 'button';
                button.className = 'mermaid-copy-btn';
                button.textContent = '复制';
                button.title = '复制 Mermaid 代码';
                button.setAttribute('aria-label', '复制 Mermaid 代码');
                initializeCopyButton(button, root.dataset.copyScope ? `${root.dataset.copyScope}:mermaid:${index}` : '');
                button.addEventListener('click', event => {
                    event.stopPropagation();
                    copyUserMessage(diagram.dataset.mermaidSource || '', button);
                });
                diagram.appendChild(button);
            });
        }

        function fixMermaidSvgBreaks(root) {
            root.querySelectorAll('.mermaid svg tspan, .mermaid svg text').forEach(node => {
                if (isMermaidTitleText(node)) return;
                if (node.matches('text') && node.querySelector('tspan')) return;
                const lines = splitMermaidLabelLines(node.textContent || '');
                if (lines.length < 2) return;

                const x = node.getAttribute('x') || '0';
                const tspans = lines.map((line, index) => {
                    const tspan = document.createElementNS('http://www.w3.org/2000/svg', 'tspan');
                    tspan.setAttribute('x', x);
                    tspan.setAttribute('dy', index === 0 ? `${1 - (lines.length - 1) * 0.55}em` : '1.15em');
                    tspan.textContent = line;
                    return tspan;
                });
                if (node.matches('tspan')) {
                    node.parentElement?.querySelectorAll('tspan').forEach(sibling => {
                        if (sibling !== node && !sibling.textContent.replace(/[\u200b\u200c\u200d\ufeff]/g, '').trim()) {
                            sibling.remove();
                        }
                    });
                    node.replaceWith(...tspans);
                } else {
                    node.textContent = '';
                    node.append(...tspans);
                }
            });
        }

        function isMermaidTitleText(node) {
            let element = node;
            while (element) {
                if (element.classList && Array.from(element.classList).some(name => /title/i.test(name))) {
                    return true;
                }
                element = element.parentElement;
            }
            return false;
        }

        function splitMermaidLabelLines(text) {
            return (text || '').split(/<br\s*\/?>|&lt;br\s*\/?&gt;|\r?\n/gi).flatMap(line => {
                line = line.replace(/[\u200b\u200c\u200d\ufeff]/g, '').trim();
                if (!line) return [];
                if (mermaidTextWidth(line) <= 22) return [line];

                const chunks = [];
                let chunk = '';
                let width = 0;
                for (const char of Array.from(line)) {
                    const charWidth = /[^\x00-\xff]/.test(char) ? 2 : 1;
                    if (chunk && width + charWidth > 18) {
                        chunks.push(chunk);
                        chunk = '';
                        width = 0;
                    }
                    chunk += char;
                    width += charWidth;
                }
                if (chunk) chunks.push(chunk);
                return chunks;
            }).filter(Boolean);
        }

        function mermaidTextWidth(text) {
            return Array.from(text || '').reduce((sum, char) => sum + (/[^\x00-\xff]/.test(char) ? 2 : 1), 0);
        }

        function openImagePreview(src) {
            if (!src) return;
            const overlay = document.createElement('div');
            overlay.className = 'image-preview-overlay';
            overlay.setAttribute('role', 'dialog');
            overlay.setAttribute('aria-label', '图片预览');
            const full = document.createElement('img');
            full.src = src;
            full.className = 'image-preview-full';
            full.alt = '图片预览';
            overlay.appendChild(full);
            const onKey = event => { if (event.key === 'Escape') close(); };
            function close() { overlay.remove(); document.removeEventListener('keydown', onKey); }
            overlay.addEventListener('click', close);
            document.addEventListener('keydown', onKey);
            document.body.appendChild(overlay);
        }

        function placeGeneratedImageMessage(messageDiv) {
            if (!messageDiv || messageDiv.parentElement?.classList.contains('generated-image-gallery')) return;
            const mounted = messageDiv.parentElement === messagesDiv;
            const previous = mounted ? messageDiv.previousElementSibling : messagesDiv.lastElementChild;
            let gallery = previous?.classList.contains('generated-image-gallery') ? previous : null;
            if (!gallery) {
                gallery = document.createElement('section');
                gallery.className = 'generated-image-gallery';
                gallery.setAttribute('aria-label', '生成图片');
                mounted ? messagesDiv.insertBefore(gallery, messageDiv) : messagesDiv.appendChild(gallery);
            }
            gallery.appendChild(messageDiv);
            gallery.classList.toggle('single-image-gallery', gallery.childElementCount === 1);
        }

        function syncSingleGeneratedImageWidth(messageDiv, img) {
            const gallery = messageDiv?.parentElement;
            if (!gallery?.classList.contains('single-image-gallery') || !img?.naturalWidth || !img?.naturalHeight) return;
            const mobile = window.innerWidth <= 768;
            const maxHeight = Math.min(window.innerHeight * (mobile ? 0.52 : 0.56), mobile ? 420 : 560, img.naturalHeight);
            const imageWidth = img.naturalWidth * Math.min(1, maxHeight / img.naturalHeight);
            gallery.style.setProperty('--single-generated-image-width', `${Math.ceil(imageWidth + 24)}px`);
        }

        function renderAssistantImageMessage(messageDiv, content, altText = '生成的图像', messageIndex = null, messageMeta = null) {
            messageDiv.dataset.copyContent = content || '';
            messageDiv.classList.add('generated-image-message');
            messageDiv.classList.remove('loading-message', 'connection-recovering');
            messageDiv.innerHTML = '';
            const imgContainer = document.createElement('div');
            imgContainer.className = 'image-container assistant-content';

            if (!content && messageMeta?.images_omitted) {
                addDeferredImageButton(imgContainer, messageIndex, messageMeta?.image_count || 1);
                messageDiv.appendChild(imgContainer);
                addAssistantMessageActions(messageDiv, content, messageIndex);
                return;
            }

            const img = document.createElement('img');
            img.src = content;
            img.alt = altText;
            img.className = 'generated-image';
            img.title = '点击查看原图';
            img.tabIndex = 0;
            img.setAttribute('role', 'button');
            img.setAttribute('aria-label', '查看生成图片原图');
            img.addEventListener('click', () => openImagePreview(content));
            img.addEventListener('keydown', event => {
                if (event.key !== 'Enter' && event.key !== ' ') return;
                event.preventDefault();
                openImagePreview(content);
            });

            imgContainer.appendChild(img);
            messageDiv.appendChild(imgContainer);
            addAssistantMessageActions(messageDiv, content, messageIndex);
            placeGeneratedImageMessage(messageDiv);
            img.onload = () => {
                syncSingleGeneratedImageWidth(messageDiv, img);
                scrollToBottom();
            };
            if (img.complete) img.onload();
        }

        function renderContextCompressionMessage(messageDiv, content) {
            const data = parseContextSummary(content);
            const round = Math.max(0, Number(data.round) || 0);
            const before = compactTokenCount(data.before_tokens);
            const after = compactTokenCount(data.after_tokens);
            const title = `${data.automatic ? '自动' : '手动'}压缩 · ${round ? `第 ${round} 轮后` : '会话开始阶段'}`;
            const detail = `${before} → ${after} tokens`;
            const archiveChatId = typeof data.archive_chat_id === 'string' ? data.archive_chat_id : '';
            const archiveTitle = String(data.archive_title || '压缩前历史');
            messageDiv.dataset.timelinePreview = archiveChatId ? `${title} · 点击查看 ${archiveTitle}` : `${title} · ${detail}`;
            messageDiv.innerHTML = '';
            messageDiv.classList.toggle('has-history-link', !!archiveChatId);
            if (archiveChatId) {
                messageDiv.dataset.archiveChatId = archiveChatId;
                messageDiv.tabIndex = 0;
                messageDiv.setAttribute('role', 'button');
                messageDiv.title = `打开“${archiveTitle}”`;
                const openArchive = () => openArchivedChat(archiveChatId);
                messageDiv.addEventListener('click', openArchive);
                messageDiv.addEventListener('keydown', event => {
                    if (event.key !== 'Enter' && event.key !== ' ') return;
                    event.preventDefault();
                    openArchive();
                });
            }
            const icon = document.createElement('span');
            icon.className = 'context-compression-marker-icon';
            icon.setAttribute('aria-hidden', 'true');
            icon.textContent = '↻';
            const text = document.createElement('span');
            text.className = 'context-compression-marker-text';
            const heading = document.createElement('strong');
            heading.textContent = title;
            const meta = document.createElement('span');
            meta.textContent = archiveChatId
                ? `上下文已从 ${detail}；更早内容已归档到“${archiveTitle}”，点击查看`
                : `上下文已从 ${detail}，更早消息仍保留在历史中`;
            text.append(heading, meta);
            messageDiv.append(icon, text);
        }

        function addMessageToUI(role, content, type = 'text', messageIndex = null, messageMeta = null) {
            messagesDiv.querySelector('.chat-empty-state')?.remove();
            const messageDiv = document.createElement('div');
            messageDiv.className = type === 'context_summary'
                ? 'context-compression-message'
                : (role === 'user' ? 'user-message' : 'assistant-message');
            const chat = chats.find(item => item.id === currentChatId);
            const messageIdentity = messageMeta?.id || (Number.isInteger(messageIndex)
                ? `position-${chatLoadedOffset(chat) + messageIndex}`
                : `live-${++copyButtonSequence}`);
            messageDiv.dataset.copyScope = `${currentChatId || 'temporary'}:${messageIdentity}`;
            if (messageMeta?.id) messageDiv.dataset.messageId = messageMeta.id;
            if (Number.isInteger(messageIndex)) messageDiv.dataset.messagePosition = String(messagePosition(chat, messageIndex));

            if (type === 'context_summary') {
                renderContextCompressionMessage(messageDiv, content);
            } else if (type === 'image' && role === 'assistant') {
                renderAssistantImageMessage(messageDiv, content, '生成的图像', messageIndex, messageMeta);
            } else {
                // 文本内容
                if (role === 'assistant') {
                    // 渲染Markdown并做基础净化，避免XSS
                    renderAssistantTextMessage(messageDiv, content, messageIndex);
                } else {
                    addUserMessageActions(messageDiv, content, messageIndex, type, messageMeta);
                }
            }

            if (!messageDiv.parentElement) messagesDiv.appendChild(messageDiv);

            // 使用统一的滚动函数
            if (!suppressMessageAutoScroll) scrollToBottom();

            return messageDiv;
        }

        function saveAssistantMessage(content, type = 'text', replaceLast = true, chatId = currentChatId) {
            const chat = chats.find(c => c.id === chatId);
            if (!chat) return;
            const lastMessage = chat.messages[chat.messages.length - 1];
            if (replaceLast && lastMessage && lastMessage.role === 'assistant') {
                lastMessage.content = content;
                lastMessage.type = type;
                delete lastMessage.images_omitted;
                delete lastMessage.image_count;
            } else {
                chat.messages.push({ role: 'assistant', content, type });
                chat.message_count = Math.max(chat.message_count || 0, chatLoadedOffset(chat) + chat.messages.length);
            }
        }

        function isResponsePlaceholder(text) {
            const normalized = (text || '').trim();
            return [
                '', '正在思考中...', '正在生成回复...', '正在生成图像，请稍候...',
                '正在联网搜索，请稍候...', '正在搜索 X，请稍候...',
                '已识别到联网请求，正在自动联网搜索...'
            ].includes(normalized)
                || normalized.startsWith('已识别到联网请求，正在使用当前模型「')
                || normalized.startsWith('已临时切换到「');
        }

        function messageRawContent(messageDiv) {
            return messageDiv?.dataset?.copyContent ?? messageDiv?.textContent ?? '';
        }

        function responseIsVisible() {
            return currentResponseDiv && (!currentResponseChatId || currentResponseChatId === currentChatId);
        }

        function setActiveResponseLoading(message = '正在思考中...', kind = '') {
            if (!responseIsVisible()) return;
            currentResponseDiv.textContent = message;
            currentResponseDiv.classList.add('loading-message');
            currentResponseDiv.dataset.loadingKind = kind;
            currentResponseDiv.setAttribute('role', 'status');
            currentResponseDiv.setAttribute('aria-live', 'polite');
        }

        function clearActiveResponseLoading() {
            if (currentResponseDiv) {
                currentResponseDiv.classList.remove('loading-message');
                delete currentResponseDiv.dataset.loadingKind;
                currentResponseDiv.removeAttribute('role');
                currentResponseDiv.removeAttribute('aria-live');
            }
        }

        function failActiveResponse(message) {
            if (!currentResponseChatId) return;
            const activeChatId = currentResponseChatId;
            currentReasoning = '';
            if (responseIsVisible()) {
                clearActiveResponseLoading();
                renderAssistantTextMessage(currentResponseDiv, message);
                currentResponseDiv.classList.add('error-message');
            }
            saveAssistantMessage(message, 'text', true, activeChatId);
            clearResponseState();
        }

        function socketTextContent(data) {
            return typeof data?.content === 'string' ? data.content : null;
        }

        function plainObject(value) {
            return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
        }

        function pollinationsModelEntries(catalog) {
            const entries = [];
            const seen = new Set();
            const add = (key, value, useKeyForPrimitive = false) => {
                const rawName = value && typeof value === 'object'
                    ? (value.name || value.model || (useKeyForPrimitive ? key : ''))
                    : (useKeyForPrimitive ? key : value);
                const name = typeof rawName === 'string' ? rawName.trim() : '';
                if (name && !seen.has(name)) {
                    seen.add(name);
                    entries.push({ value: name, label: name });
                }
            };
            if (Array.isArray(catalog)) {
                catalog.forEach(item => add('', item));
            } else if (catalog && typeof catalog === 'object') {
                Object.entries(catalog).forEach(([key, value]) => add(key, value, true));
            }
            return entries;
        }

        function fillModelSelect(select, catalog) {
            select.innerHTML = '';
            pollinationsModelEntries(catalog).forEach(model => {
                const option = document.createElement('option');
                option.value = model.value;
                option.textContent = model.label;
                select.appendChild(option);
            });
            syncSearchableSelect(select);
        }

        function copySelectOptions(sourceSelect, targetSelect) {
            const current = targetSelect.value || sourceSelect.value;
            targetSelect.innerHTML = sourceSelect.innerHTML;
            if (Array.from(targetSelect.options).some(option => option.value === current)) {
                targetSelect.value = current;
            } else if (targetSelect.options.length) {
                targetSelect.selectedIndex = 0;
            }
            syncSearchableSelect(targetSelect);
        }

        function cleanOpenAIString(value) {
            return typeof value === 'string' ? value.trim() : '';
        }

        function normalizeManagedOpenAIProfiles(profiles) {
            return (Array.isArray(profiles) ? profiles : []).map(profile => {
                const sourceId = cleanOpenAIString(profile?.id);
                const chatModels = (Array.isArray(profile?.models) ? profile.models : []).filter(item =>
                    item && typeof item.id === 'string' && typeof item.model === 'string' && item.model.trim()
                ).map(item => ({ id: item.id, model: item.model.trim(), live_api: item.live_api === true, agent_api: item.agent_api === true,
                    reasoning_efforts: Array.isArray(item.reasoning_efforts)
                        ? item.reasoning_efforts.filter(value => ['low', 'medium', 'high'].includes(value)) : null }));
                if (!sourceId || !chatModels.length) return null;
                return {
                    id: `managed:${sourceId}`,
                    name: `${cleanOpenAIString(profile.name) || '后台接口'}（管理员）`,
                    managed: true,
                    chat_models: chatModels,
                    models: chatModels.map(item => item.model),
                    selected_model: localStorage.getItem(`managedOpenAIModel:${sourceId}`) || ''
                };
            }).filter(Boolean);
        }

        function defaultOpenAIProfile() {
            return {
                id: defaultOpenAIProfileId,
                name: '默认API（服务器）',
                base_url: defaultOpenAIBaseUrl,
                api_key: '',
                builtin: true,
                models: [defaultOpenAIModel],
                selected_model: defaultOpenAIModel
            };
        }

        function normalizeOpenAIProfile(profile) {
            if (!profile || typeof profile !== 'object') return null;
            const id = cleanOpenAIString(profile.id) || newChatId();
            if (id === defaultOpenAIProfileId) return null;
            const baseUrl = cleanOpenAIString(profile.base_url || profile.url);
            const apiKey = cleanOpenAIString(profile.api_key || profile.key);
            const name = cleanOpenAIString(profile.name) || baseUrl || '自定义API';
            return {
                id,
                name,
                base_url: baseUrl,
                api_key: apiKey,
                models: normalizeModelList(profile.models),
                selected_model: cleanOpenAIString(profile.selected_model)
            };
        }

        function loadOpenAIProfiles() {
            try {
                const parsed = JSON.parse(localStorage.getItem(openAIProfilesStorageKey) || '[]');
                const seen = new Set();
                openAIProfiles = (Array.isArray(parsed) ? parsed : [])
                    .map(normalizeOpenAIProfile)
                    .filter(profile => profile && !seen.has(profile.id) && seen.add(profile.id));
            } catch {
                openAIProfiles = [];
            }
        }

        function saveOpenAIProfiles() {
            localStorage.setItem(openAIProfilesStorageKey, JSON.stringify(openAIProfiles));
            localStorage.setItem(openAISelectedProfileStorageKey, currentOpenAIProfileId);
        }

        function allOpenAIProfiles() {
            return [defaultOpenAIProfile(), ...managedOpenAIProfiles, ...openAIProfiles];
        }

        function currentOpenAIProfile() {
            return allOpenAIProfiles().find(profile => profile.id === currentOpenAIProfileId) || defaultOpenAIProfile();
        }

        function renderOpenAIProfileSelect() {
            const profiles = allOpenAIProfiles();
            if (!profiles.some(profile => profile.id === currentOpenAIProfileId)) {
                currentOpenAIProfileId = defaultOpenAIProfileId;
            }
            openaiApiProfileSelect.innerHTML = '';
            profiles.forEach(profile => {
                const option = document.createElement('option');
                option.value = profile.id;
                option.textContent = profile.name;
                option.title = profile.base_url || profile.name;
                openaiApiProfileSelect.appendChild(option);
            });
            openaiApiProfileSelect.value = currentOpenAIProfileId;
            syncSearchableSelect(openaiApiProfileSelect);
        }

        function updateOpenAIProfileFields() {
            const profile = currentOpenAIProfile();
            const locked = profile.builtin || profile.managed;
            openaiApiNameInput.value = locked ? '' : profile.name;
            openaiApiBaseUrlInput.value = profile.managed ? '' : (profile.base_url || defaultOpenAIBaseUrl);
            openaiApiKeyInput.value = locked ? '' : profile.api_key;
            deleteOpenAIProfileButton.disabled = !!locked;
        }

        function openAIRequestProfile() {
            const profile = currentOpenAIProfile();
            if (profile.managed) return {
                profile_id: profile.id,
                chat_model_id: openaiModelSelect.selectedOptions[0]?.dataset.chatModelId || ''
            };
            return profile.builtin ? { profile_id: profile.id } : {
                profile_id: profile.id,
                base_url: profile.base_url,
                api_key: profile.api_key
            };
        }

        function setOpenAIModelOptions(models, preferredModel = '') {
            const list = normalizeModelList(models);
            if (!list.length) return;
            const preferred = cleanOpenAIString(preferredModel) || openaiModelSelect.value || defaultOpenAIModel;
            openaiModelSelect.innerHTML = '';
            list.forEach(model => {
                const option = document.createElement('option');
                option.value = model;
                option.textContent = isGoogleAgentOption(model, currentOpenAIProfile()) ? `Agent · ${model}` : model;
                openaiModelSelect.appendChild(option);
            });
            openaiModelSelect.value = list.includes(preferred)
                ? preferred
                : (list.includes(defaultOpenAIModel) ? defaultOpenAIModel : list[0]);
            syncSearchableSelect(openaiModelSelect);
            copySelectOptions(openaiModelSelect, xiaohongshuOpenAIModelSelect);
            rememberOpenAISelectedModel();
        }

        function rememberOpenAISelectedModel() {
            if (searchModelPicker?.dataset.mode === 'reasoning') closeSearchModelPicker();
            updateReasoningButton();
            const managedProfile = managedOpenAIProfiles.find(item => item.id === currentOpenAIProfileId);
            if (managedProfile) {
                managedProfile.selected_model = openaiModelSelect.value || '';
                localStorage.setItem(`managedOpenAIModel:${managedProfile.id.slice('managed:'.length)}`, managedProfile.selected_model);
                return;
            }
            const profile = openAIProfiles.find(item => item.id === currentOpenAIProfileId);
            if (!profile) return;
            profile.selected_model = openaiModelSelect.value || profile.selected_model || '';
            saveOpenAIProfiles();
        }

        function showCachedOpenAIModels() {
            const profile = currentOpenAIProfile();
            const models = normalizeModelList(profile.models);
            if (!models.length) return;
            setOpenAIModelOptions(models, profile.selected_model);
            if (profile.managed) {
                Array.from(openaiModelSelect.options).forEach(option => {
                    option.dataset.chatModelId = profile.chat_models.find(item => item.model === option.value)?.id || '';
                });
                setOpenAIModelStatus(`管理员提供 · ${models.length} 个对话模型`, true);
            }
        }

        function closeOpenAISettings() {
            if (openaiApiSettings) openaiApiSettings.open = false;
        }

        function saveCurrentOpenAIProfile() {
            const baseUrl = cleanOpenAIString(openaiApiBaseUrlInput.value);
            if (!baseUrl) {
                setOpenAIModelStatus('请填写接口URL', false);
                openaiApiBaseUrlInput.focus();
                return;
            }
            const existing = openAIProfiles.find(item => item.id === currentOpenAIProfileId);
            const profile = existing || { id: newChatId(), models: [] };
            profile.name = cleanOpenAIString(openaiApiNameInput.value) || baseUrl;
            profile.base_url = baseUrl;
            profile.api_key = cleanOpenAIString(openaiApiKeyInput.value);
            profile.selected_model = openaiModelSelect.value || profile.selected_model || '';
            if (!existing) openAIProfiles.push(profile);
            currentOpenAIProfileId = profile.id;
            saveOpenAIProfiles();
            renderOpenAIProfileSelect();
            updateOpenAIProfileFields();
            setOpenAIModelStatus('API配置已保存，正在获取模型...', true);
            getOpenAIModels(true);
            if (window.innerWidth <= 768) closeOpenAISettings();
        }

        function deleteCurrentOpenAIProfile() {
            if (currentOpenAIProfileId === defaultOpenAIProfileId) return;
            openAIProfiles = openAIProfiles.filter(profile => profile.id !== currentOpenAIProfileId);
            currentOpenAIProfileId = defaultOpenAIProfileId;
            saveOpenAIProfiles();
            renderOpenAIProfileSelect();
            updateOpenAIProfileFields();
            showCachedOpenAIModels();
            getOpenAIModels(true);
            if (window.innerWidth <= 768) closeOpenAISettings();
        }

        function initOpenAIProfiles() {
            loadOpenAIProfiles();
            managedOpenAIProfiles = normalizeManagedOpenAIProfiles(appBootstrap.chat_api_profiles);
            renderOpenAIProfileSelect();
            updateOpenAIProfileFields();
            showCachedOpenAIModels();
            openaiApiProfileSelect.addEventListener('change', () => {
                currentOpenAIProfileId = openaiApiProfileSelect.value || defaultOpenAIProfileId;
                saveOpenAIProfiles();
                updateOpenAIProfileFields();
                showCachedOpenAIModels();
                getOpenAIModels(true);
            });
            openaiModelSelect.addEventListener('change', () => {
                rememberOpenAISelectedModel();
            });
            saveOpenAIProfileButton.addEventListener('click', saveCurrentOpenAIProfile);
            deleteOpenAIProfileButton.addEventListener('click', deleteCurrentOpenAIProfile);
            openaiApiSettingsBackdrop?.addEventListener('click', closeOpenAISettings);
            closeOpenAISettingsButton?.addEventListener('click', closeOpenAISettings);
            document.addEventListener('keydown', event => {
                if (event.key === 'Escape' && openaiApiSettings?.open) closeOpenAISettings();
            });
        }

        initOpenAIProfiles();

        function updateXiaohongshuApiModelOptions() {
            const selectedApi = xiaohongshuApiSelect.value;
            xiaohongshuOpenAIOptions.style.display = selectedApi === 'openai' ? 'flex' : 'none';
            xiaohongshuPollinationsOptions.style.display = selectedApi === 'pollinations-text' ? 'flex' : 'none';
            xiaohongshuOllamaOptions.style.display = selectedApi === 'ollama' ? 'flex' : 'none';

            if (selectedApi === 'openai') {
                copySelectOptions(openaiModelSelect, xiaohongshuOpenAIModelSelect);
                getOpenAIModels();
            } else if (selectedApi === 'pollinations-text') {
                copySelectOptions(document.getElementById('pollinations-text-model-select'), xiaohongshuPollinationsModelSelect);
                socket.emit('get_pollinations_models', { auth_token: authToken });
            } else if (selectedApi === 'ollama') {
                autoLoadOllamaModels();
                updateSpecializedServerSelect('xiaohongshu');
            }
        }

        function setOpenAIModelStatus(message, ok) {
            openaiModelStatus.textContent = message;
            openaiModelStatus.className = ok ? 'api-status api-status-success' : 'api-status api-status-error';
            openaiModelStatus.style.display = message ? 'block' : 'none';
        }

        let openaiModelsLoading = false;

        function getOpenAIModels(force = false) {
            if (currentOpenAIProfile().managed) {
                openaiModelsLoading = false;
                showCachedOpenAIModels();
                return;
            }
            if (!authToken) {
                openaiModelsLoading = false;
                setOpenAIModelStatus('登录后自动获取最新模型', false);
                return;
            }
            if (openaiModelsLoading && !force) return;
            openaiModelsLoading = true;
            setOpenAIModelStatus('正在获取最新模型...', true);
            socket.emit('get_openai_models', { ...openAIRequestProfile(), auth_token: authToken });
        }

        socket.on('openai_models', function(data) {
            if (data?.profile_id && data.profile_id !== currentOpenAIProfileId) return;
            openaiModelsLoading = false;
            if (data?.auth_expired) {
                setCurrentUser(null, '');
                showLoginPrompt(data.error || '登录已失效，请重新登录');
                return;
            }
            const models = normalizeModelList(data?.models);
            const current = openaiModelSelect.value;
            if (models.length) {
                setOpenAIModelOptions(models, current);
                const profile = openAIProfiles.find(item => item.id === currentOpenAIProfileId);
                if (profile) {
                    profile.models = models;
                    profile.selected_model = openaiModelSelect.value;
                    saveOpenAIProfiles();
                }
            }
            setOpenAIModelStatus(
                models.length ? `已获取 ${models.length} 个模型` : (data?.error || '未获取到模型列表'),
                models.length && data?.api_success !== false
            );
        });

        function setOllamaStatus(message, ok = true) {
            ollamaModelStatus.textContent = message;
            ollamaModelStatus.className = ok ? 'api-status api-status-success' : 'api-status api-status-error';
            ollamaModelStatus.style.display = message ? 'inline-flex' : 'none';
        }

        function formatOllamaAvailabilityProgress(progress) {
            const value = Number(progress);
            const percent = Number.isFinite(value) ? Math.max(0, Math.min(100, Math.round(value))) : 0;
            return `正在检测模型可用性（${percent}%）`;
        }

        function autoLoadOllamaModels() {
            if (ollamaAutoLoading) return;
            if (ollamaAutoLoaded && hasAvailableModelsData()) {
                updateServerSelectWithModels();
                updateModelSelect();
                setOllamaStatus('已加载可用服务器和模型');
                return;
            }

            updateServerSelectWithModels();
            updateModelSelect();
            ollamaAutoLoading = true;
            ollamaAutoStep = 'servers';
            ollamaAutoLoaded = false;
            setOllamaStatus(hasAvailableModelsData()
                ? '已显示缓存模型，正在后台刷新...'
                : '已显示已知模型，正在后台检测最新可用性...', true);
            delete window.serverModelsData;
            socket.emit('check_servers');
        }

        function finishOllamaAutoLoad(ok, message) {
            ollamaAutoLoading = false;
            ollamaAutoStep = '';
            ollamaAutoLoaded = ok;
            setOllamaStatus(message, ok);
        }

        function isImageDataUrl(value) {
            return typeof value === 'string' && /^data:image\/(?:png|jpe?g|webp|gif);base64,/i.test(value);
        }

        const maxImageAttachmentChars = 5_000_000;
        const maxTotalImageAttachmentChars = maxImageAttachmentChars * 2;
        const maxTotalAttachmentBytes = Number(appBootstrap.max_total_attachment_bytes) || 5 * 1024 * 1024 * 1024;
        const maxUploadFileBytes = Number(appBootstrap.max_upload_file_bytes) || 30 * 1024 * 1024;
        const maxTotalFileTextChars = Number(appBootstrap.max_total_file_text_chars) || 80_000;

        function imageDataUrlBytes(dataUrl) {
            const encoded = String(dataUrl || '').split(',', 2)[1]?.replace(/\s/g, '') || '';
            return Math.max(0, Math.floor(encoded.length * 3 / 4) - (encoded.endsWith('==') ? 2 : encoded.endsWith('=') ? 1 : 0));
        }

        function attachedContentBytes() {
            return attachedImages.reduce((sum, item) => sum + (Number(item.size) || imageDataUrlBytes(item.data_url)), 0)
                + attachedFiles.reduce((sum, item) => sum + (Number(item.size) || 0), 0);
        }

        function normalizeUserFile(file) {
            if (!file || typeof file !== 'object') return null;
            return {
                name: String(file.name || '附件').trim() || '附件',
                text: typeof file.text === 'string' ? file.text : '',
                size: Math.max(0, Number(file.size) || 0),
                chars: Math.max(0, Number(file.chars) || String(file.text || '').length),
                token_estimate: Math.max(0, Number(file.token_estimate) || 0),
                truncated: file.truncated === true
            };
        }

        function parseUserRichContent(content) {
            let parsed = content;
            if (typeof content === 'string') {
                try {
                    parsed = JSON.parse(content);
                } catch (error) {
                    return { text: content, images: [], files: [] };
                }
            }
            if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
                return { text: typeof content === 'string' ? content : '', images: [], files: [] };
            }
            return {
                text: String(parsed.text || '').trim(),
                images: Array.isArray(parsed.images) ? parsed.images.filter(isImageDataUrl) : [],
                files: Array.isArray(parsed.files) ? parsed.files.map(normalizeUserFile).filter(Boolean) : []
            };
        }

        function parseUserVisionContent(content) {
            const rich = parseUserRichContent(content);
            return { text: rich.text, images: rich.images };
        }

        function userRichContent(text, images, files) {
            const hasFiles = Array.isArray(files) && files.length;
            return JSON.stringify({
                text: text || (hasFiles ? '请分析附件' : '请分析图片'),
                images: (images || []).filter(isImageDataUrl),
                files: (files || []).map(normalizeUserFile).filter(Boolean)
            });
        }

        function userVisionContent(text, images) {
            return JSON.stringify({ text: text || '请分析图片', images: images.filter(isImageDataUrl) });
        }

        function renderUserImages(parent, images) {
            if (!images.length) return;
            const grid = document.createElement('div');
            grid.className = 'user-image-grid';
            images.forEach((src, index) => {
                const img = document.createElement('img');
                img.src = src;
                img.alt = '用户粘贴图片 ' + (index + 1);
                img.loading = 'lazy';
                img.title = '双击预览';
                img.addEventListener('dblclick', () => openImagePreview(src));
                grid.appendChild(img);
            });
            parent.appendChild(grid);
        }

        function formatAttachmentSize(bytes) {
            const size = Math.max(0, Number(bytes) || 0);
            if (size < 1024) return size + ' B';
            if (size < 1024 * 1024) return (size / 1024).toFixed(size < 10 * 1024 ? 1 : 0) + ' KB';
            if (size >= 1024 * 1024 * 1024) {
                const gigabytes = size / 1024 / 1024 / 1024;
                return gigabytes.toFixed(Number.isInteger(gigabytes) ? 0 : 1) + ' GB';
            }
            const megabytes = size / 1024 / 1024;
            return megabytes.toFixed(Number.isInteger(megabytes) ? 0 : 1) + ' MB';
        }

        function attachmentBadge(name) {
            const lower = String(name || '').toLowerCase();
            const extension = lower.includes('.') ? lower.split('.').pop() : 'file';
            if (extension === 'm') return 'M';
            if (extension === 'py') return 'PY';
            return extension.slice(0, 4).toUpperCase() || 'FILE';
        }

        function renderUserFiles(parent, files, omitted = false, fallbackCount = 0) {
            const list = files.length ? files : Array.from({ length: fallbackCount }, (_, index) => ({
                name: '附件 ' + (index + 1), size: 0, chars: 0
            }));
            if (!list.length) return;
            const holder = document.createElement('div');
            holder.className = 'user-file-list';
            list.forEach(file => {
                const chip = document.createElement('div');
                chip.className = 'user-file-chip';
                const badge = document.createElement('span');
                badge.className = 'user-file-badge';
                badge.textContent = attachmentBadge(file.name);
                const details = document.createElement('span');
                details.className = 'user-file-details';
                const name = document.createElement('span');
                name.className = 'user-file-name';
                name.textContent = file.name;
                name.title = file.name;
                const meta = document.createElement('span');
                meta.className = 'user-file-meta';
                const parts = [];
                if (file.size) parts.push(formatAttachmentSize(file.size));
                if (file.chars) parts.push(Number(file.chars).toLocaleString('zh-CN') + ' 字');
                if (file.truncated) parts.push('已截断');
                if (omitted) parts.push('内容按需加载');
                meta.textContent = parts.join(' · ') || '已附加';
                details.append(name, meta);
                chip.append(badge, details);
                holder.appendChild(chip);
            });
            parent.appendChild(holder);
        }

        function renderImageAttachments() {
            imageAttachments.innerHTML = '';
            imageAttachments.classList.toggle('has-images', attachedImages.length > 0 || attachedFiles.length > 0);
            attachedImages.forEach((item, index) => {
                const chip = document.createElement('div');
                chip.className = 'image-attachment';

                const img = document.createElement('img');
                img.src = item.data_url;
                img.alt = item.name || '图片 ' + (index + 1);

                const removeButton = document.createElement('button');
                removeButton.type = 'button';
                removeButton.textContent = '×';
                removeButton.title = '移除图片';
                removeButton.setAttribute('aria-label', '移除图片');
                removeButton.addEventListener('click', () => {
                    attachedImages.splice(index, 1);
                    renderImageAttachments();
                });

                chip.appendChild(img);
                chip.appendChild(removeButton);
                imageAttachments.appendChild(chip);
            });
            attachedFiles.forEach((item, index) => {
                const chip = document.createElement('div');
                chip.className = 'file-attachment' + (item.status === 'loading' ? ' is-loading' : '');

                const badge = document.createElement('span');
                badge.className = 'file-attachment-badge';
                badge.textContent = attachmentBadge(item.name);

                const details = document.createElement('span');
                details.className = 'file-attachment-details';
                const name = document.createElement('span');
                name.className = 'file-attachment-name';
                name.textContent = item.name;
                name.title = item.name;
                const meta = document.createElement('span');
                meta.className = 'file-attachment-meta';
                meta.textContent = item.status === 'loading'
                    ? '正在读取…'
                    : formatAttachmentSize(item.size) + (item.truncated ? ' · 已截断' : '');
                details.append(name, meta);

                const removeButton = document.createElement('button');
                removeButton.type = 'button';
                removeButton.textContent = '×';
                removeButton.title = '移除附件';
                removeButton.setAttribute('aria-label', '移除附件 ' + item.name);
                removeButton.addEventListener('click', () => {
                    attachedFiles.splice(index, 1);
                    renderImageAttachments();
                });

                chip.append(badge, details, removeButton);
                imageAttachments.appendChild(chip);
            });
        }

        function readFileAsDataUrl(file) {
            return new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(reader.result);
                reader.onerror = reject;
                reader.readAsDataURL(file);
            });
        }

        async function imageFileToDataUrl(file) {
            const original = await readFileAsDataUrl(file);
            if (!isImageDataUrl(original) || file.type === 'image/gif') return original;
            return new Promise(resolve => {
                const img = new Image();
                img.onload = () => {
                    const maxEdge = 1024;
                    const scale = Math.min(1, maxEdge / Math.max(img.width, img.height));
                    const canvas = document.createElement('canvas');
                    canvas.width = Math.max(1, Math.round(img.width * scale));
                    canvas.height = Math.max(1, Math.round(img.height * scale));
                    const ctx = canvas.getContext('2d');
                    ctx.fillStyle = '#fff';
                    ctx.fillRect(0, 0, canvas.width, canvas.height);
                    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                    resolve(canvas.toDataURL('image/jpeg', 0.76));
                };
                img.onerror = () => resolve(original);
                img.src = original;
            });
        }

        async function attachImageFile(file) {
            if (!file || (!file.type?.startsWith('image/') && !/\.(?:png|jpe?g|webp|gif)$/i.test(file.name || ''))) return;
            const dataUrl = await imageFileToDataUrl(file);
            if (!isImageDataUrl(dataUrl)) {
                showToast('图片格式不支持');
                return;
            }
            if (dataUrl.length > maxImageAttachmentChars) {
                showToast('图片太大，请截图裁剪或压缩后再粘贴');
                return;
            }
            const imageBytes = imageDataUrlBytes(dataUrl);
            const imageChars = attachedImages.reduce((sum, item) => sum + String(item.data_url || '').length, 0) + dataUrl.length;
            if (imageChars > maxTotalImageAttachmentChars) {
                showToast('图片总大小过大，请压缩后重试');
                return;
            }
            if (attachedContentBytes() + imageBytes > maxTotalAttachmentBytes) {
                showToast(`附件总大小不能超过 ${formatAttachmentSize(maxTotalAttachmentBytes)}`);
                return;
            }
            attachedImages.push({ data_url: dataUrl, name: file.name || '粘贴图片', size: imageBytes });
            renderImageAttachments();
        }

        async function uploadTextAttachment(file) {
            const form = new FormData();
            form.append('file', file, file.name);
            const response = await fetch('/api/attachments/extract', {
                method: 'POST',
                headers: authHeaders(),
                body: form
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok || data.ok === false || !data.file) {
                throw new Error(data.error || '文件解析失败');
            }
            return normalizeUserFile(data.file);
        }

        async function attachSelectedFile(file) {
            if (!file) return;
            if (file.type?.startsWith('image/') || /\.(?:png|jpe?g|webp|gif)$/i.test(file.name || '')) {
                await attachImageFile(file);
                return;
            }
            if (file.size > maxUploadFileBytes) {
                throw new Error(`单个文件不能超过 ${formatAttachmentSize(maxUploadFileBytes)}`);
            }
            if (attachedContentBytes() + file.size > maxTotalAttachmentBytes) {
                throw new Error(`附件总大小不能超过 ${formatAttachmentSize(maxTotalAttachmentBytes)}`);
            }
            const pending = {
                name: file.name || '附件',
                size: file.size || 0,
                status: 'loading'
            };
            attachedFiles.push(pending);
            renderImageAttachments();
            try {
                const extracted = await uploadTextAttachment(file);
                const totalChars = attachedFiles
                    .filter(item => item !== pending)
                    .reduce((sum, item) => sum + String(item.text || '').length, 0)
                    + extracted.text.length;
                if (totalChars > maxTotalFileTextChars) {
                    throw new Error('附件提取文字总量不能超过 ' + maxTotalFileTextChars.toLocaleString('zh-CN') + ' 字');
                }
                Object.assign(pending, extracted, { status: 'ready' });
                renderImageAttachments();
                if (extracted.truncated) {
                    showToast(extracted.name + ' 内容较长，已明确截取可发送部分', 'success', 5200);
                }
            } catch (error) {
                const index = attachedFiles.indexOf(pending);
                if (index >= 0) attachedFiles.splice(index, 1);
                renderImageAttachments();
                throw error;
            }
        }

        function setAttachedContent(images, files = []) {
            attachedImages = (images || []).filter(isImageDataUrl).map((dataUrl, index) => ({
                data_url: dataUrl,
                name: '图片 ' + (index + 1),
                size: imageDataUrlBytes(dataUrl)
            }));
            attachedFiles = (files || []).map(normalizeUserFile).filter(file => file?.text)
                .map(file => ({ ...file, status: 'ready' }));
            renderImageAttachments();
        }

        function setAttachedImages(images) {
            setAttachedContent(images, []);
        }

        function setCheckProgress(progress) {
            const value = Number.isFinite(Number(progress)) ? Math.max(0, Math.min(100, Number(progress))) : 0;
            const progressBar = document.getElementById('check-progress');
            progressBar.style.width = value + '%';
            progressBar.setAttribute('aria-valuenow', String(value));
            document.getElementById('progress-text').textContent = value + '%';
        }

        async function sendMessage(editRequest = null) {
            if (!ensureLoggedIn()) return;
            const inlineEdit = editRequest && Number.isInteger(editRequest.editedIndex);
            if (!inlineEdit && messagesDiv.querySelector('.message-inline-editing')) {
                showToast('请先发送或取消正在编辑的消息');
                return;
            }
            const baseMessage = String(inlineEdit ? editRequest.text : userInput.value).trim();
            const requestImages = (inlineEdit ? editRequest.images || [] : attachedImages.map(item => item.data_url))
                .filter(isImageDataUrl);
            const requestFiles = (inlineEdit ? editRequest.files || [] : attachedFiles.filter(item => item.status === 'ready' && item.text))
                .map(normalizeUserFile).filter(Boolean);
            const apiType = apiTypeSelect.value;
            const activeModeTags = selectedModeTags();
            const qrModeActive = activeModeTags.includes(qrModeTag);
            if (!inlineEdit && attachedFiles.some(item => item.status === 'loading')) {
                showToast('请等待附件读取完成');
                return;
            }
            if (!baseMessage && !activeModeTags.length && !requestImages.length && !requestFiles.length) return;
            if (apiType === imageGenerationApiType && requestFiles.length) {
                showToast('AI 画图仅支持图片附件，请移除文档或代码文件');
                return;
            }
            if ((requestImages.length || requestFiles.length) && !['openai', 'ollama', imageGenerationApiType].includes(apiType)) {
                showToast('图片附件支持 AI 画图、OpenAI 兼容 API 和 Ollama API');
                return;
            }
            if (apiType === imageGenerationApiType && !baseMessage) {
                showToast('请输入图片生成或编辑描述');
                return;
            }
            if (qrModeActive && (requestImages.length || requestFiles.length)) {
                showToast('二维码模式不支持同时发送附件');
                return;
            }
            if (qrModeActive && !baseMessage) {
                showToast('请输入要生成二维码的内容');
                return;
            }
            const requestModeTags = activeModeTags.filter(tag => tag !== qrModeTag);
            const attachmentFallback = requestFiles.length ? '请分析附件' : (requestImages.length ? '请分析图片' : '');
            const question = baseMessage || attachmentFallback || selectedModeLabel(activeModeTags);
            const message = apiType === imageGenerationApiType
                ? baseMessage
                : buildFollowupMessage(
                    inlineEdit ? editRequest.quote : followupQuote,
                    question,
                    inlineEdit ? editRequest.source : followupSource
                );
            const requestMessage = messageWithModes(message, requestModeTags) || message;
            const userMessageType = requestFiles.length ? 'rich' : (requestImages.length ? 'vision' : 'text');
            const userMessageContent = requestFiles.length
                ? userRichContent(message, requestImages, requestFiles)
                : (requestImages.length ? userVisionContent(message, requestImages) : message);
            if (currentResponseChatId) {
                showToast('请等待当前回复完成后再发送');
                return;
            }

            // 确保先有会话，再渲染消息；否则 startNewChat 会清空刚追加的 DOM
            if (!currentChatId) {
                await startNewChat();
                if (!currentChatId) return;
            }

            if (apiTypeSelect.value !== apiType) {
                showToast('API 设置已变化，请确认后重新发送');
                return;
            }
            if (!await ensureAgentConsent() || currentResponseChatId) return;
            let chat = chats.find(c => c.id === currentChatId);
            const editedIndex = inlineEdit ? editRequest.editedIndex : null;
            const truncateFrom = editedIndex !== null ? chatAbsoluteIndexes(chat, [editedIndex])[0] : -1;
            if (editedIndex !== null && chat?.messages?.[editedIndex]?.role === 'user') {
                chat.messages = chat.messages.slice(0, editedIndex);
                chat.message_count = chatLoadedOffset(chat) + chat.messages.length;
                delete chat._contextUsage;
                renderCurrentChatMessages();
            }
            currentResponseChatId = currentChatId;
            const requestChatId = currentResponseChatId;
            currentResponseId = newChatId();
            const requestResponseId = currentResponseId;
            currentResponse = '';
            currentReasoning = '';
            currentToolActivities.clear();
            currentToolActivitiesExpanded = true;
            currentToolActivitiesAutoCollapsed = false;
            currentGeneratedImageCount = 0;
            setResponseActive(true);

            // 普通发送后清空底部输入框；行内编辑不会触碰用户尚未发送的草稿。
            if (!inlineEdit) {
                userInput.placeholder = defaultUserInputPlaceholder;
                userInput.value = '';
                setAttachedContent([], []);
                setFollowupQuote('');
                updateCharCount(userInput, document.getElementById('char-counter'));
            }

            // 保存消息到聊天记录
            chat = chats.find(c => c.id === currentChatId);
            const userMessageIndex = chat ? chat.messages.length : null;
            if (chat) {
                chat.messages.push({ role: 'user', content: userMessageContent, type: userMessageType });
                chat.message_count = Math.max(chat.message_count || 0, chatLoadedOffset(chat) + chat.messages.length);
                delete chat._contextUsage;
                renderContextUsage(localContextUsage(chat));

                // 如果是第一条消息，更新聊天标题
                if ((chat.message_count || chat.messages.length) === 1) {
                    chat.title = question.length > 20 ? question.substring(0, 20) + '...' : question;
                    updateChatList();
                    renameChatOnServer(chat).catch(error => setAuthStatus(error.message));
                }
            }

            // 添加用户消息到UI
            addMessageToUI('user', userMessageContent, userMessageType, userMessageIndex);
            currentRequestUserMessage = { role: 'user', content: userMessageContent, type: userMessageType };
            currentRequestTruncateFrom = truncateFrom;

            if (qrModeActive) {
                const qrImage = qrCodeImageUrl(baseMessage);
                addMessageToUI('assistant', qrImage, 'image');
                saveAssistantMessage(qrImage, 'image', false, requestChatId);
                persistLocalMessages(requestChatId, [
                    currentRequestUserMessage,
                    { role: 'assistant', content: qrImage, type: 'image' }
                ], truncateFrom).catch(error => setAuthStatus(error.message));
                currentRequestUserMessage = null;
                currentRequestTruncateFrom = -1;
                clearResponseState();
                return;
            }

            // 准备接收响应
            currentResponseDiv = addMessageToUI('assistant', '');
            currentResponse = '';
            currentReasoning = '';
            if (xSearchModeButton?.classList.contains('active')) {
                setActiveResponseLoading('正在搜索 X，请稍候...');
            } else if (webSearchModeButton?.classList.contains('active')) {
                setActiveResponseLoading('正在联网搜索，请稍候...');
            } else {
                setActiveResponseLoading();
            }

            // 根据选择的API类型发送消息
            currentResponsePersistence = (apiType === 'openai' || apiType === 'ollama') ? 'backend' : 'frontend';

            if (apiType === 'openai') {
                // 使用 OpenAI 兼容 API
                const model = openaiModelSelect.value;
                const openaiApi = openAIRequestProfile();
                socket.emit('message', {
                    message: requestMessage,
                    display_message: message,
                    api_type: 'openai',
                    model,
                    chat_model_id: openaiApi.chat_model_id || '',
                    openai_base_url: openaiApi.base_url || '',
                    openai_api_key: openaiApi.api_key || '',
                    reasoning_effort: effectiveReasoningEffort(),
                    web_search: webSearchModeButton?.classList.contains('active') === true,
                    search_mode: xSearchModeButton?.classList.contains('active')
                        ? 'x'
                        : (webSearchModeButton?.classList.contains('active') ? 'web' : ''),
                    search_model_id: xSearchModeButton?.classList.contains('active')
                        ? selectedXSearchModelId
                        : (webSearchModeButton?.classList.contains('active') ? selectedWebSearchModelId : ''),
                    images: requestImages,
                    files: requestFiles,
                    display_type: userMessageType,
                    chat_id: requestChatId,
                    response_id: requestResponseId,
                    auth_token: authToken,
                    truncate_from: truncateFrom
                });
            } else if (apiType === 'ollama') {
                // 使用Ollama API
                const server = serverSelect.value;
                const model = modelSelect.value;
                socket.emit('message', {
                    message: requestMessage,
                    display_message: message,
                    api_type: 'ollama',
                    server,
                    model,
                    images: requestImages,
                    files: requestFiles,
                    display_type: userMessageType,
                    chat_id: requestChatId,
                    response_id: requestResponseId,
                    auth_token: authToken,
                    truncate_from: truncateFrom
                });
            } else if (apiType === 'pollinations-text') {
                // 使用Pollinations文本API
                const model = document.getElementById('pollinations-text-model-select').value;
                const system = document.getElementById('pollinations-system-prompt').value;
                const stream = document.getElementById('pollinations-stream').checked;
                socket.emit('pollinations_text', { prompt: requestMessage, model, system, stream, chat_id: requestChatId, response_id: requestResponseId, auth_token: authToken });
            } else if (apiType === 'pollinations-image') {
                // 使用Pollinations图像API
                const model = document.getElementById('pollinations-image-model-select').value;
                const sizeOption = document.getElementById('image-size-select').value;
                const [width, height] = sizeOption.split('x').map(Number);
                const seed = document.getElementById('seed-input').value || null;

                // 显示生成中的消息
                currentResponsePersistence = 'frontend-image';
                currentResponse = '正在生成图像，请稍候...';
                renderAssistantTextMessage(currentResponseDiv, currentResponse);
                saveAssistantMessage(currentResponse, 'text', true, requestChatId);

                // 发送请求
                socket.emit('pollinations_image', { prompt: requestMessage, width, height, model, seed, chat_id: requestChatId, response_id: requestResponseId, auth_token: authToken });
            } else if (apiType === imageGenerationApiType) {
                currentResponsePersistence = 'frontend-image';
                currentResponse = requestImages.length ? '正在编辑图像，请稍候...' : '正在生成图像，请稍候...';
                renderAssistantTextMessage(currentResponseDiv, currentResponse);
                saveAssistantMessage(currentResponse, 'text', true, requestChatId);
                socket.emit('managed_image', {
                    prompt: message,
                    images: requestImages,
                    aspect_ratio: document.getElementById('image-aspect-ratio-select').value,
                    resolution: document.getElementById('image-resolution-select').value,
                    n: Number(document.getElementById('image-count-select').value) || 1,
                    image_model_id: selectedImageGenerationModelId,
                    chat_id: requestChatId,
                    response_id: requestResponseId,
                    auth_token: authToken
                });
            } else if (apiType === 'xiaohongshu-style') {
                // 使用小红书风格知识素材生成
                const subject = document.getElementById('xiaohongshu-subject-select').value;
                const style = document.getElementById('xiaohongshu-style-select').value;
                const xiaohongshuApi = document.getElementById('xiaohongshu-api-select').value;

                // 如果使用Ollama API，获取服务器和模型
                let server = null;
                let model = null;
                const openaiApi = openAIRequestProfile();
                if (xiaohongshuApi === 'openai') {
                    model = xiaohongshuOpenAIModelSelect.value;
                } else if (xiaohongshuApi === 'pollinations-text') {
                    model = xiaohongshuPollinationsModelSelect.value;
                } else if (xiaohongshuApi === 'ollama') {
                    server = document.getElementById('xiaohongshu-server-select').value;
                    model = document.getElementById('xiaohongshu-model-select').value;

                    // 检查是否选择了服务器和模型
                    if (!server || !model) {
                        const errorMessage = '错误: 请先选择可用的服务器和模型';
                        renderAssistantTextMessage(currentResponseDiv, errorMessage);
                        currentResponseDiv.classList.add('error-message');
                        currentResponse = errorMessage;
                        saveAssistantMessage(errorMessage, 'text', true, requestChatId);
                        clearResponseState();
                        return;
                    }
                }

                // 发送请求
                socket.emit('xiaohongshu_style', {
                    prompt: requestMessage,
                    subject: subject,
                    style: style,
                    api_type: xiaohongshuApi,
                    server: server,
                    model: model,
                    chat_model_id: openaiApi.chat_model_id || '',
                    openai_base_url: openaiApi.base_url || '',
                    openai_api_key: openaiApi.api_key || '',
                    chat_id: requestChatId,
                    response_id: requestResponseId,
                    auth_token: authToken
                });
            } else {
                const errorMessage = `错误: 不支持的API类型: ${apiType || '未知'}`;
                renderAssistantTextMessage(currentResponseDiv, errorMessage);
                currentResponseDiv.classList.add('error-message');
                currentResponse = errorMessage;
                saveAssistantMessage(errorMessage, 'text', true, requestChatId);
                clearResponseState();
            }
        }

        // 监听回车键发送消息
        userInput.addEventListener('keydown', function(event) {
            if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                sendMessage();
            }
        });

        // 接收服务器响应
        socket.on('agent_status', function(data) {
            if (isActiveResponseEvent(data) && data?.message) setActiveResponseLoading(data.message, 'agent');
        });
        socket.on('agent_notice', function(data) {
            if (data?.message) showToast(data.message);
        });

        socket.on('live_status', function(data) {
            if (!isActiveResponseEvent(data)) return;
            if (data?.message) setActiveResponseLoading(data.message, 'live');
        });

        socket.on('search_status', function(data) {
            if (!isActiveResponseEvent(data)) return;
            const message = typeof data?.message === 'string' ? data.message.trim() : '';
            if (message) setActiveResponseLoading(message, data?.temporary_model ? 'search-handoff' : 'search-auto');
        });

        socket.on('tool_status', function(data) {
            if (!isActiveResponseEvent(data)) return;
            const tool = data?.tool;
            if (!tool || typeof tool !== 'object' || typeof tool.id !== 'string' || !tool.id.trim()) return;
            const previous = currentToolActivities.get(tool.id) || {};
            currentToolActivities.set(tool.id, { ...previous, ...tool });
            clearActiveResponseLoading();
            if (responseIsVisible()) renderAssistantStreamMessage(currentResponseDiv);
        });

        socket.on('response', function(data) {
            if (!isActiveResponseEvent(data)) return;
            if (responseRecovering) clearResponseRecovery();
            const content = socketTextContent(data);
            const reasoningContent = typeof data?.reasoning_content === 'string' ? data.reasoning_content : null;
            if (content === null && reasoningContent === null) return;
            if (!currentResponseChatId) return;

            if (data?.snapshot === true) {
                clearActiveResponseLoading();
                currentReasoning = reasoningContent || '';
                currentResponse = content || '';
                if (responseIsVisible()) renderAssistantStreamMessage(currentResponseDiv);
                saveAssistantMessage(currentAssistantDisplayText(), 'text', true, currentResponseChatId || currentChatId);
                return;
            }

            // 处理不同类型的响应
            if (content === '正在生成回复...' && !reasoningContent && data?.replace !== true && data?.append !== true) {
                currentResponse = '';
                setActiveResponseLoading();
                return;
            }
            clearActiveResponseLoading();
            if (reasoningContent) {
                currentReasoning += reasoningContent;
            }
            if (content !== null && data.replace === true) {
                // 替换当前响应
                currentResponse = content;
                if (!reasoningContent && shouldClearReasoningForReplacement(content)) {
                    currentReasoning = '';
                }
            } else if (content !== null && data.append === true) {
                // 追加到当前响应
                currentResponse += content;
            } else if (content === '正在生成回复...') {
                // 显示生成中提示
                currentResponse = content;
            } else if (content !== null) {
                // 默认行为，累加内容
                currentResponse += content;
            }

            if (responseIsVisible()) {
                renderAssistantStreamMessage(currentResponseDiv);
            }

            // 保存到聊天记录
            saveAssistantMessage(currentAssistantDisplayText(), 'text', true, currentResponseChatId || currentChatId);

            // 使用统一的滚动函数
            if (responseIsVisible()) {
                scrollToBottom();
            }
        });

        socket.on('context_usage', function(data) {
            if (!isActiveResponseEvent(data)) return;
            const chatId = data?.chat_id || currentResponseChatId || currentChatId;
            const chat = chats.find(item => item.id === chatId);
            if (chat) chat._contextUsage = data;
            if (chatId === currentChatId) renderContextUsage(data);
        });

        function applyContextCompactionMarker(data) {
            const chatId = data?.chat_id;
            const marker = data?.marker;
            const chat = chats.find(item => item.id === chatId);
            if (!chat || !marker || chat.messages?.some(message => message.id && message.id === marker.id)) return;
            let insertAt = chat.messages.length;
            if (data.before_user && chatId === currentResponseChatId) {
                for (let index = chat.messages.length - 1; index >= 0; index--) {
                    if (chat.messages[index]?.role === 'user') {
                        insertAt = index;
                        break;
                    }
                }
            }
            chat.messages.splice(insertAt, 0, marker);
            chat.message_count = Math.max(chat.message_count || 0, chatLoadedOffset(chat) + chat.messages.length);
            if (data.context_usage) chat._contextUsage = data.context_usage;
            if (chatId !== currentChatId) return;
            const active = chatId === currentResponseChatId;
            const lastAssistant = renderCurrentChatMessages(false);
            if (active) {
                if (currentResponse || currentReasoning) {
                    currentResponseDiv = lastAssistant;
                    if (currentResponseDiv) renderAssistantStreamMessage(currentResponseDiv);
                } else {
                    currentResponseDiv = addMessageToUI('assistant', '');
                    setActiveResponseLoading('上下文压缩完成，正在生成回复...');
                }
            }
        }

        async function offerCompressedHistoryArchive(data) {
            const chatId = data?.chat_id;
            const marker = data?.marker;
            if (!chatId || !marker?.id || promptedCompressionArchives.has(marker.id)) return;
            const storedMarker = chats.find(chat => chat.id === chatId)?.messages?.find(message => message.id === marker.id);
            const summary = parseContextSummary(storedMarker?.content || marker.content);
            if (summary.archive_chat_id) return;
            promptedCompressionArchives.add(marker.id);
            const round = Math.max(0, Number(data.round) || Number(summary.round) || 0);
            const confirmed = await confirmAction(
                `是否将自动压缩前的全部内容转移到独立历史会话？归档会话会排列在当前会话下方；当前界面不会切换，之后可点击压缩节点查看。`,
                round ? `归档第 ${round} 轮前的内容？` : '归档压缩前内容？',
                '转移并归档',
                false
            );
            if (!confirmed) return;

            const result = await archiveCompressedHistory(chatId, marker.id);
            const sourceChat = chats.find(chat => chat.id === chatId);
            const archivedChat = result?.chat;
            if (!sourceChat || !archivedChat || !result.marker) throw new Error('归档结果无效');
            const markerIndex = sourceChat.messages.findIndex(message => message.id === marker.id);
            if (markerIndex >= 0) {
                sourceChat.messages = sourceChat.messages.slice(markerIndex);
                sourceChat.messages[0] = { ...sourceChat.messages[0], ...result.marker };
            }
            sourceChat._loadedOffset = 0;
            sourceChat._hasMore = false;
            sourceChat.message_count = Math.max(Number(result.current_message_count) || 0, sourceChat.messages.length);
            delete sourceChat._contextUsage;

            const existingArchive = chats.find(chat => chat.id === archivedChat.id);
            let archiveState = archivedChat;
            if (existingArchive) {
                Object.assign(existingArchive, {
                    title: archivedChat.title,
                    parent_chat_id: archivedChat.parent_chat_id,
                    message_count: archivedChat.message_count
                });
                archiveState = existingArchive;
            } else {
                archivedChat.messages = [];
                archivedChat._messagesLoaded = false;
                archivedChat._loadedOffset = Number(archivedChat.message_count) || 0;
                archivedChat._hasMore = false;
                chats.push(archivedChat);
            }
            const updatedAt = new Date().toISOString();
            sourceChat.updated_at = updatedAt;
            archiveState.updated_at = updatedAt;
            chats = orderChatsForSidebar(chats);
            updateChatList();

            if (currentChatId === chatId) {
                const active = chatId === currentResponseChatId;
                const lastAssistant = renderCurrentChatMessages(false);
                if (active) {
                    currentResponseDiv = lastAssistant || addMessageToUI('assistant', '');
                    if (currentResponse || currentReasoning) renderAssistantStreamMessage(currentResponseDiv);
                    else setActiveResponseLoading('正在生成回复...');
                }
            }
            showToast(`已归档 ${result.moved || archivedChat.message_count || 0} 条内容，点击压缩节点即可查看`, 'success', 6500);
        }

        socket.on('context_compaction', function(data) {
            const chatId = data?.chat_id || currentResponseChatId || currentChatId;
            const automatic = data?.automatic === true;
            if (automatic && data?.response_id && !isActiveResponseEvent(data)) return;
            if (data?.status === 'start') {
                setContextCompactionState(true, automatic);
                if (automatic && chatId === currentResponseChatId && !data.after_response) {
                    setActiveResponseLoading(`上下文达到 ${compactTokenCount(contextCompressionTriggerTokens)}，正在自动压缩...`);
                } else if (automatic && data.after_response) {
                    showToast('本轮回复已使上下文达到阈值，正在自动压缩…', 'success', 5000);
                } else {
                    showToast('正在压缩当前会话上下文，请稍候…', 'success', 5000);
                }
                return;
            }
            setContextCompactionState(false);
            if (data?.status === 'complete') {
                applyContextCompactionMarker(data);
                const before = compactTokenCount(data.before_tokens);
                const after = compactTokenCount(data.after_tokens);
                showToast(`上下文压缩完成：${before} → ${after} tokens`, 'success', 6500);
                if (automatic) {
                    offerCompressedHistoryArchive(data).catch(error => showToast(`历史归档失败：${error.message || error}`));
                }
                return;
            }
            if (data?.status === 'skipped') {
                if (data.context_usage && chatId === currentChatId) renderContextUsage(data.context_usage);
                showToast(data.reason || '当前上下文无需压缩', 'success', 5000);
                return;
            }
            if (data?.status === 'error') {
                showToast(`上下文压缩失败：${data.error || '未知错误'}`);
            }
        });

        // 接收图像响应
        socket.on('image_response', function(data) {
            if (!isActiveResponseEvent(data)) return;
            if (responseRecovering) clearResponseRecovery();
            const image = data?.image;
            if (!isImageDataUrl(image)) return;
            if (!currentResponseChatId) return;
            const prompt = typeof data?.prompt === 'string' ? data.prompt : '生成的图像';
            const visible = responseIsVisible();
            const firstImage = currentGeneratedImageCount === 0;
            if (visible) {
                if (firstImage) {
                    renderAssistantImageMessage(currentResponseDiv, image, prompt);
                } else {
                    addMessageToUI('assistant', image, 'image');
                }

                // 立即尝试滚动一次（以防图像已缓存）
                scrollToBottom();
            }

            saveAssistantMessage(image, 'image', firstImage, currentResponseChatId || currentChatId);
            currentGeneratedImageCount += 1;
            if (currentResponsePersistence === 'frontend-image') {
                const messages = [];
                const truncateFrom = currentRequestTruncateFrom;
                if (currentRequestUserMessage) messages.push(currentRequestUserMessage);
                messages.push({ role: 'assistant', content: image, type: 'image' });
                const chatId = currentResponseChatId || currentChatId;
                imagePersistenceChain = imagePersistenceChain
                    .then(() => persistLocalMessages(chatId, messages, truncateFrom))
                    .catch(error => setAuthStatus(error.message));
                currentRequestUserMessage = null;
                currentRequestTruncateFrom = -1;
            }
        });

        // 接收图像生成状态
        socket.on('image_generating', function(data) {
            if (!isActiveResponseEvent(data)) return;
            if (responseRecovering) clearResponseRecovery();
            if (currentResponseChatId && data?.status === 'generating') {
                const total = Math.max(1, Number(data?.total) || 1);
                currentResponse = total > 1 ? `正在生成 ${total} 张图像，请稍候...` : '正在生成图像，请稍候...';
                saveAssistantMessage(currentResponse, 'text', true, currentResponseChatId);
                if (responseIsVisible()) {
                    renderAssistantTextMessage(currentResponseDiv, currentResponse);
                }
            }
        });

        socket.on('response_done', function(data) {
            if (!isActiveResponseEvent(data)) return;
            const doneChatId = currentResponseChatId || currentChatId;
            const doneResponse = currentAssistantDisplayText();
            const doneMode = currentResponsePersistence;
            const doneUserMessage = currentRequestUserMessage;
            const doneTruncateFrom = currentRequestTruncateFrom;
            if (doneMode !== 'frontend-image' && responseIsVisible()) {
                renderAssistantStreamMessage(currentResponseDiv, true);
                scrollToBottom();
            }
            if (doneMode === 'frontend' && doneUserMessage && doneResponse && !isResponsePlaceholder(doneResponse)) {
                persistLocalMessages(doneChatId, [
                    doneUserMessage,
                    { role: 'assistant', content: doneResponse, type: 'text' }
                ], doneTruncateFrom).catch(error => setAuthStatus(error.message));
            }
            clearResponseState();
        });

        socket.on('connect', function() {
            if (authToken && !currentUser) restoreSession({ quiet: true });
            if (responseRecovering) requestResponseResume();
        });

        socket.on('response_resumed', function(data) {
            if (!isActiveResponseEvent(data)) return;
            clearResponseRecovery();
            showToast(data?.done ? '连接已恢复，正在补全回复' : '连接已恢复，回复继续生成', 'success');
        });

        socket.on('response_resume_unavailable', function(data) {
            if (!isActiveResponseEvent(data) || !responseRecovering) return;
            if (responseResumeAttempts < 3) {
                setTimeout(requestResponseResume, 1200);
            }
        });

        socket.on('disconnect', function() {
            beginResponseRecovery();
        });

        socket.on('connect_error', function() {
            beginResponseRecovery();
        });

        window.addEventListener('online', function() {
            if (authToken && !currentUser) restoreSession({ quiet: true });
        });

        document.addEventListener('visibilitychange', function() {
            if (!document.hidden && authToken && !currentUser) restoreSession({ quiet: true });
        });

        // 接收错误消息
        socket.on('error', function(data) {
            const errorMessage = `错误: ${data?.error || '未知错误'}`;
            if (data?.auth_expired) {
                // 登录已失效：清本地登录态与对话，弹出侧边栏引导重新登录
                logoutUser(false);
                showLoginPrompt('登录已失效，请重新登录');
                return;
            }
            if (data?.non_chat) {
                if (ollamaAutoLoading) {
                    finishOllamaAutoLoad(false, errorMessage);
                    return;
                }
                const modal = document.getElementById('server-check-modal');
                const checkStatus = document.getElementById('check-status');
                if (modal?.style.display === 'block' && checkStatus) {
                    checkStatus.textContent = errorMessage;
                } else {
                    showToast(errorMessage);
                }
                return;
            }
            if (!isActiveResponseEvent(data)) return;
            if (!currentResponseChatId) return;
            const activeChatId = currentResponseChatId || currentChatId;
            currentReasoning = '';
            const canReusePlaceholder = currentResponseChatId && (
                !currentResponseDiv || isResponsePlaceholder(messageRawContent(currentResponseDiv))
            );

            if (canReusePlaceholder) {
                if (responseIsVisible()) {
                    clearActiveResponseLoading();
                    renderAssistantTextMessage(currentResponseDiv, errorMessage);
                    currentResponseDiv.classList.add('error-message');
                }
                currentResponse = errorMessage;
                saveAssistantMessage(errorMessage, 'text', true, activeChatId);
            } else {
                const errorDiv = document.createElement('div');
                errorDiv.className = 'assistant-message error-message';
                renderAssistantTextMessage(errorDiv, errorMessage);
                messagesDiv.appendChild(errorDiv);
                saveAssistantMessage(errorMessage, 'text', false, activeChatId);
                scrollToBottom();
            }
        });

        // 获取Pollinations模型列表
        function getPollinationsModels() {
            if (!ensureLoggedIn()) return;
            // 显示模态框
            document.getElementById('pollinations-models-modal').style.display = 'block';

            // 发送请求获取模型列表
            socket.emit('get_pollinations_models', { auth_token: authToken });
        }

        // 接收Pollinations模型列表
        socket.on('pollinations_models', function(data) {
            data = plainObject(data);
            pollinationsModels = data;

            // 更新文本模型下拉列表
            const textModelSelect = document.getElementById('pollinations-text-model-select');
            fillModelSelect(textModelSelect, data.text_models);
            copySelectOptions(textModelSelect, xiaohongshuPollinationsModelSelect);

            // 更新图像模型下拉列表
            const imageModelSelect = document.getElementById('pollinations-image-model-select');
            fillModelSelect(imageModelSelect, data.image_models);

            // 更新模态框内容
            updatePollinationsModelsModal(data);

            // 显示API状态
            const apiStatusDiv = document.getElementById('api-status');
            if (apiStatusDiv) {
                if (data.api_success === false) {
                    apiStatusDiv.innerHTML = '<span class="api-status-error">API不可用，显示默认模型列表</span>';
                    apiStatusDiv.style.display = 'block';
                        } else {
                    apiStatusDiv.innerHTML = '<span class="api-status-success">API正常</span>';
                    apiStatusDiv.style.display = 'block';
                }

                // 5秒后隐藏状态信息
                setTimeout(() => {
                    apiStatusDiv.style.display = 'none';
                }, 5000);
            }
        });

        // 更新Pollinations模型模态框内容
        function updatePollinationsModelsModal(data) {
            data = plainObject(data);
            const textModelsList = document.getElementById('text-models-list');
            const imageModelsList = document.getElementById('image-models-list');

            textModelsList.innerHTML = '';
            imageModelsList.innerHTML = '';

            // 处理文本模型
            if (Array.isArray(data.text_models)) {
                // 创建表格
                const table = document.createElement('table');
                table.innerHTML = '<tr><th>模型名称</th><th>描述</th><th>提供商</th><th>其他信息</th></tr>';

                data.text_models.forEach(model => {
                    const row = document.createElement('tr');

                    // 模型名称
                    const nameCell = document.createElement('td');
                    if (typeof model === 'object' && model !== null) {
                        nameCell.textContent = model.name || model.model || '未知';
                    } else {
                        nameCell.textContent = model;
                    }
                    row.appendChild(nameCell);

                    // 描述
                    const descCell = document.createElement('td');
                    if (typeof model === 'object' && model !== null) {
                        descCell.textContent = model.description || '无描述';
                        } else {
                        descCell.textContent = '';
                    }
                    row.appendChild(descCell);

                    // 提供商
                    const providerCell = document.createElement('td');
                    if (typeof model === 'object' && model !== null) {
                        providerCell.textContent = model.provider || '未知';
                    } else {
                        providerCell.textContent = '';
                    }
                    row.appendChild(providerCell);

                    // 其他信息
                    const otherCell = document.createElement('td');
                    if (typeof model === 'object' && model !== null) {
                        let otherInfo = [];
                        if (model.vision) otherInfo.push('支持视觉');
                        if (model.audio) otherInfo.push('支持音频');
                        if (model.tools) otherInfo.push('支持工具');
                        if (model.tier) otherInfo.push(`等级: ${model.tier}`);
                        otherCell.textContent = otherInfo.join(', ') || '无其他信息';
                    } else {
                        otherCell.textContent = '';
                    }
                    row.appendChild(otherCell);

                    table.appendChild(row);
                });

                textModelsList.appendChild(table);
            } else if (data.text_models && typeof data.text_models === 'object') {
                // 创建表格
                const table = document.createElement('table');
                table.innerHTML = '<tr><th>模型名称</th><th>描述</th><th>提供商</th><th>其他信息</th></tr>';

                for (const [key, value] of Object.entries(data.text_models)) {
                    const row = document.createElement('tr');

                    // 模型名称
                    const nameCell = document.createElement('td');
                    if (typeof value === 'object' && value !== null) {
                        nameCell.textContent = value.name || value.model || key;
                    } else {
                        nameCell.textContent = key;
                    }
                    row.appendChild(nameCell);

                    // 描述
                    const descCell = document.createElement('td');
                    if (typeof value === 'object' && value !== null) {
                        descCell.textContent = value.description || '无描述';
                    } else {
                        descCell.textContent = value || '';
                    }
                    row.appendChild(descCell);

                    // 提供商
                    const providerCell = document.createElement('td');
                    if (typeof value === 'object' && value !== null) {
                        providerCell.textContent = value.provider || '未知';
                    } else {
                        providerCell.textContent = '';
                    }
                    row.appendChild(providerCell);

                    // 其他信息
                    const otherCell = document.createElement('td');
                    if (typeof value === 'object' && value !== null) {
                        let otherInfo = [];
                        if (value.vision) otherInfo.push('支持视觉');
                        if (value.audio) otherInfo.push('支持音频');
                        if (value.tools) otherInfo.push('支持工具');
                        if (value.tier) otherInfo.push(`等级: ${value.tier}`);
                        otherCell.textContent = otherInfo.join(', ') || '无其他信息';
                    } else {
                        otherCell.textContent = '';
                    }
                    row.appendChild(otherCell);

                    table.appendChild(row);
                }

                textModelsList.appendChild(table);
            }

            // 处理图像模型 (类似文本模型的处理方式)
            if (Array.isArray(data.image_models)) {
                // 创建表格
                const table = document.createElement('table');
                table.innerHTML = '<tr><th>模型名称</th><th>描述</th><th>其他信息</th></tr>';

                data.image_models.forEach(model => {
                    const row = document.createElement('tr');

                    // 模型名称
                    const nameCell = document.createElement('td');
                    if (typeof model === 'object' && model !== null) {
                        nameCell.textContent = model.name || model.model || '未知';
                    } else {
                        nameCell.textContent = model;
                    }
                    row.appendChild(nameCell);

                    // 描述
                    const descCell = document.createElement('td');
                    if (typeof model === 'object' && model !== null) {
                        descCell.textContent = model.description || '无描述';
                    } else {
                        descCell.textContent = '';
                    }
                    row.appendChild(descCell);

                    // 其他信息
                    const otherCell = document.createElement('td');
                    if (typeof model === 'object' && model !== null) {
                        let otherInfo = [];
                        if (model.width && model.height) otherInfo.push(`默认尺寸: ${model.width}x${model.height}`);
                        if (model.type) otherInfo.push(`类型: ${model.type}`);
                        otherCell.textContent = otherInfo.join(', ') || '无其他信息';
                    } else {
                        otherCell.textContent = '';
                    }
                    row.appendChild(otherCell);

                    table.appendChild(row);
                });

                imageModelsList.appendChild(table);
            } else if (data.image_models && typeof data.image_models === 'object') {
                // 创建表格
                const table = document.createElement('table');
                table.innerHTML = '<tr><th>模型名称</th><th>描述</th><th>其他信息</th></tr>';

                for (const [key, value] of Object.entries(data.image_models)) {
                    const row = document.createElement('tr');

                    // 模型名称
                    const nameCell = document.createElement('td');
                    if (typeof value === 'object' && value !== null) {
                        nameCell.textContent = value.name || value.model || key;
                    } else {
                        nameCell.textContent = key;
                    }
                    row.appendChild(nameCell);

                    // 描述
                    const descCell = document.createElement('td');
                    if (typeof value === 'object' && value !== null) {
                        descCell.textContent = value.description || '无描述';
                    } else {
                        descCell.textContent = value || '';
                    }
                    row.appendChild(descCell);

                    // 其他信息
                    const otherCell = document.createElement('td');
                    if (typeof value === 'object' && value !== null) {
                        let otherInfo = [];
                        if (value.width && value.height) otherInfo.push(`默认尺寸: ${value.width}x${value.height}`);
                        if (value.type) otherInfo.push(`类型: ${value.type}`);
                        otherCell.textContent = otherInfo.join(', ') || '无其他信息';
                    } else {
                        otherCell.textContent = '';
                    }
                    row.appendChild(otherCell);

                    table.appendChild(row);
                }

                imageModelsList.appendChild(table);
            }
        }

        // 关闭Pollinations模型模态框
        function closePollinationsModelsModal() {
            document.getElementById('pollinations-models-modal').style.display = 'none';
        }

        // 显示选项卡
        function showTab(tabId) {
            const modal = document.getElementById('pollinations-models-modal');
            // 隐藏所有选项卡内容
            modal.querySelectorAll('.tab-content').forEach(tab => {
                tab.classList.remove('active');
            });

            // 显示选中的选项卡内容
            document.getElementById(tabId).classList.add('active');

            // 更新选项卡按钮状态
            modal.querySelectorAll('.tab-btn').forEach(btn => {
                btn.classList.remove('active');
            });

            modal.querySelector(`.tab-btn[data-tab-target="${tabId}"]`)?.classList.add('active');
        }

        // 显示特定API类型选项
        function showApiType(type) {
            apiTypeSelect.value = type;
            setXiaohongshuModeActive(type === xiaohongshuApiType);

            // 隐藏顶部的API类型选择栏
            document.getElementById('general-api-selection').style.display = 'none';

            // 隐藏所有选项
            openaiOptions.style.display = 'none';
            ollamaOptions.style.display = 'none';
            pollinationsTextOptions.style.display = 'none';
            pollinationsImageOptions.style.display = 'none';
            managedImageOptions.style.display = 'none';
            document.getElementById('xiaohongshu-style-options').style.display = 'none'; // 隐藏小红书风格选项

            // 根据选择显示相应选项
            if (type === 'xiaohongshu-style') {
                document.getElementById('xiaohongshu-style-options').style.display = 'flex';
                updateXiaohongshuApiModelOptions();
            }
            refreshContextUsageFromChat();
        }

        // 显示通用对话选项
        function showGeneralChat() {
            setXiaohongshuModeActive(false);
            if (imageGenerationModeButton?.classList.contains('active')) deactivateImageGenerationMode(false);

            // 隐藏所有专门功能选项
            document.getElementById('xiaohongshu-style-options').style.display = 'none'; // 隐藏小红书风格选项

            // 显示通用对话选项
            document.getElementById('general-api-selection').style.display = 'flex';
            // 默认选择 OpenAI 兼容 API
            apiTypeSelect.value = 'openai';
            openaiOptions.style.display = 'flex';
            // 隐藏Ollama和Pollinations选项
            document.getElementById('ollama-options').style.display = 'none';
            document.getElementById('pollinations-text-options').style.display = 'none';
            document.getElementById('pollinations-image-options').style.display = 'none';
            managedImageOptions.style.display = 'none';
            refreshContextUsageFromChat();
        }

        // 初始化
        document.addEventListener('DOMContentLoaded', function() {
            restoreSession();
            /* 字符计数功能已改为静态提示，不再需要初始化和事件监听 */

            document.getElementById('auth-form').addEventListener('submit', event => {
                event.preventDefault();
                loginUser();
            });
            document.getElementById('register-button').addEventListener('click', registerUser);
            document.getElementById('logout-button').addEventListener('click', () => logoutUser());
            document.getElementById('delete-account-button').addEventListener('click', openDeleteAccountDialog);
            document.getElementById('new-chat-button').addEventListener('click', startNewChat);
            document.getElementById('general-chat-button').addEventListener('click', showGeneralChat);
            document.getElementById('pollinations-models-button').addEventListener('click', getPollinationsModels);
            document.getElementById('send-button').addEventListener('click', sendOrStop);
            document.getElementById('close-pollinations-models').addEventListener('click', closePollinationsModelsModal);
            document.getElementById('close-pollinations-models-footer').addEventListener('click', closePollinationsModelsModal);
            document.querySelectorAll('#pollinations-models-modal [data-tab-target]').forEach(button => {
                button.addEventListener('click', () => showTab(button.dataset.tabTarget));
            });

            const deleteAccountDialog = document.getElementById('delete-account-dialog');
            document.getElementById('delete-account-form').addEventListener('submit', event => {
                event.preventDefault();
                deleteCurrentAccount();
            });
            document.getElementById('cancel-delete-account').addEventListener('click', () => deleteAccountDialog.close());
            deleteAccountDialog.addEventListener('click', event => {
                if (event.target === deleteAccountDialog) deleteAccountDialog.close();
            });
            const actionConfirmDialog = document.getElementById('action-confirm-dialog');
            actionConfirmDialog.addEventListener('click', event => {
                if (event.target === actionConfirmDialog) actionConfirmDialog.close('cancel');
            });
            const adminUsersDialog = document.getElementById('admin-users-dialog');
            document.getElementById('admin-users-button').addEventListener('click', openAdminUsersDialog);
            document.getElementById('close-admin-users').addEventListener('click', () => adminUsersDialog.close());
            document.getElementById('refresh-admin-users').addEventListener('click', loadAdminUsers);
            document.getElementById('admin-users-search').addEventListener('input', renderAdminUsers);
            document.getElementById('admin-registration-enabled').addEventListener('change', async event => {
                const enabled = event.target.checked;
                event.target.disabled = true;
                try {
                    const data = await apiJson('/api/admin/settings/registration', {
                        method: 'PATCH',
                        body: JSON.stringify({ enabled })
                    });
                    registrationEnabled = data.registration_enabled !== false;
                    event.target.checked = registrationEnabled;
                    updateRegistrationUi();
                    showToast(registrationEnabled ? '已允许新用户注册' : '已暂停新用户注册', 'success');
                } catch (error) {
                    event.target.checked = registrationEnabled;
                    showToast(error.message);
                } finally {
                    event.target.disabled = false;
                }
            });
            document.getElementById('admin-api-form').addEventListener('submit', saveAdminApiConfig);
            document.getElementById('cancel-admin-api-edit').addEventListener('click', resetAdminApiForm);
            document.querySelectorAll('[data-admin-tab]').forEach(button => {
                button.addEventListener('click', () => setAdminPanelTab(button.dataset.adminTab));
            });
            // Keep the admin dialog open when a text selection ends on its backdrop.

            // 点击侧边栏内的链接后关闭侧边栏（在移动设备上）
            document.querySelectorAll('.chat-item, .new-chat-btn, .pollinations-models-btn, .general-chat-btn').forEach(item => {
                item.addEventListener('click', function() {
                    closeSidebarOnMobile();
                });
            });

            if (!authToken) showLoginPrompt();

            // 从本地存储加载可用模型数据
            try {
                const storedAvailableModels = localStorage.getItem('availableModelsData');
                if (storedAvailableModels) {
                    window.availableModelsData = normalizeModelMap(JSON.parse(storedAvailableModels));

                    // 更新服务器下拉菜单
                    updateServerSelectWithModels();
                }
            } catch (e) {
                console.error('无法从本地存储加载数据:', e);
            }

            // 初始化API选择事件监听器
            initApiSelectListeners();
            if (apiTypeSelect.value === 'openai') {
                getOpenAIModels();
            }
        });

        // 初始化API选择事件监听器
        function initApiSelectListeners() {
            // 小红书风格素材API选择
            xiaohongshuApiSelect.addEventListener('change', updateXiaohongshuApiModelOptions);
            updateXiaohongshuApiModelOptions();

            // 添加服务器选择变更事件处理
            document.getElementById('xiaohongshu-server-select').addEventListener('change', function() {
                updateSpecializedModelSelect('xiaohongshu', this.value);
            });
        }

        // 按Ctrl+Alt+R显示重置按钮
        document.addEventListener('keydown', function(e) {
            if (e.ctrlKey && e.altKey && e.key === 'r') {
                document.getElementById('reset-sidebar').style.display = 'block';
            }
        });

        document.getElementById('reset-sidebar').addEventListener('click', function() {
            localStorage.removeItem('sidebarCollapsed');
            location.reload();
        });

        // 服务器检测功能
        function checkServers() {
            // 显示模态框
            document.getElementById('server-check-modal').style.display = 'block';
            document.getElementById('check-status').innerText = '正在检测服务器...';
            setCheckProgress(0);
            document.getElementById('check-result').innerHTML = '';
            document.getElementById('model-result').innerHTML = '';
            document.getElementById('custom-check-container').style.display = 'none';
            document.getElementById('custom-check-mode-btn').style.display = 'none';
            delete window.serverModelsData;
            clearAvailableModelsCache();

            // 发送检测请求到服务器
            socket.emit('check_servers');
        }

        // 接收服务器检测进度
        socket.on('check_progress', function(data) {
            setCheckProgress(data?.progress);
            if (ollamaAutoLoading && ollamaAutoStep === 'servers') {
                setOllamaStatus(`正在检测可用服务器...${Number(data?.progress) || 0}%`, true);
            }
        });

        // 接收服务器检测结果
        socket.on('check_result', function(data) {
            document.getElementById('check-status').innerText = '检测完成！';
            setCheckProgress(100);
            const availableServers = normalizeServerList(data?.available);
            const totalServers = Number.isFinite(Number(data?.total)) ? Math.max(0, Number(data.total)) : availableServers.length;
            let resultHtml = `
                <p>共检测 ${totalServers} 个服务器</p>
                <p>可用服务器 ${availableServers.length} 个</p>
                <div class="server-list">
                    <h3>可用服务器列表：</h3>
                    <ul>
            `;

            availableServers.forEach(server => {
                resultHtml += `<li>${escapeHtml(server)}</li>`;
            });

            resultHtml += `
                    </ul>
                </div>
            `;

            document.getElementById('check-result').innerHTML = resultHtml;

            // 保存可用服务器列表到全局变量
            window.availableServers = availableServers;
            updateServerSelectWithModels();
            if (apiTypeSelect.value === 'ollama') {
                updateModelSelect();
            }
            if (document.getElementById('xiaohongshu-api-select').value === 'ollama') {
                updateSpecializedServerSelect('xiaohongshu');
            }

            if (ollamaAutoLoading && ollamaAutoStep === 'servers') {
                if (availableServers.length === 0) {
                    finishOllamaAutoLoad(false, '未检测到可用 Ollama 服务器');
                } else {
                    ollamaAutoStep = 'models';
                    setOllamaStatus(`已找到 ${availableServers.length} 个服务器，正在检测模型...`, true);
                    socket.emit('check_models');
                }
            }

            // 显示自定义检测模式按钮
            document.getElementById('custom-check-mode-btn').style.display = 'inline-block';
        });

        // 自定义检测模式
        document.getElementById('custom-check-mode-btn').addEventListener('click', function() {
            const customCheckContainer = document.getElementById('custom-check-container');
            const serverSelectionList = document.getElementById('server-selection-list');

            // 如果已经显示，则隐藏
            if (customCheckContainer.style.display === 'block') {
                customCheckContainer.style.display = 'none';
                return;
            }

            // 显示自定义检测容器
            customCheckContainer.style.display = 'block';

            // 清空服务器选择列表
            serverSelectionList.innerHTML = '';

            // 如果没有可用服务器
            if (!window.availableServers || window.availableServers.length === 0) {
                serverSelectionList.innerHTML = '<p>没有可用的服务器，请先进行服务器检测</p>';
                return;
            }

            // 生成服务器选择列表
            window.availableServers.forEach(server => {
                const serverItem = document.createElement('div');
                serverItem.className = 'server-item-check';

                const serverCheckbox = document.createElement('input');
                serverCheckbox.type = 'checkbox';
                serverCheckbox.id = `server-${server.replace(/\./g, '-').replace(/:/g, '-')}`;
                serverCheckbox.value = server;
                serverCheckbox.checked = true;

                const serverLabel = document.createElement('label');
                serverLabel.htmlFor = serverCheckbox.id;
                serverLabel.textContent = server;

                serverItem.appendChild(serverCheckbox);
                serverItem.appendChild(serverLabel);

                serverSelectionList.appendChild(serverItem);
            });
        });

        // 全选按钮
        document.getElementById('select-all-servers').addEventListener('click', function() {
            document.querySelectorAll('.server-item-check input[type="checkbox"]').forEach(checkbox => {
                checkbox.checked = true;
            });
        });

        // 取消全选按钮
        document.getElementById('deselect-all-servers').addEventListener('click', function() {
            document.querySelectorAll('.server-item-check input[type="checkbox"]').forEach(checkbox => {
                checkbox.checked = false;
            });
        });

        // 开始自定义检测
        document.getElementById('start-custom-check').addEventListener('click', function() {
            // 获取选中的服务器
            const selectedServers = [];
            document.querySelectorAll('.server-item-check input[type="checkbox"]:checked').forEach(checkbox => {
                selectedServers.push(checkbox.value);
            });

            // 如果没有选择任何服务器
            if (selectedServers.length === 0) {
                showToast('请至少选择一个服务器');
                return;
            }

            // 隐藏自定义检测容器
            document.getElementById('custom-check-container').style.display = 'none';

            // 修改标题和状态
            document.getElementById('modal-title').textContent = '模型检测';
            document.getElementById('check-status').textContent = '准备检测模型...';
            setCheckProgress(0);
            document.getElementById('check-result').innerHTML = '';
            document.getElementById('model-result').innerHTML = '';

            // 发送自定义模型检测请求
            socket.emit('check_models_custom', { servers: selectedServers });
        });

        // 接收自定义模型检测进度
        socket.on('model_check_progress_custom', function(data) {
            setCheckProgress(data?.progress);
            document.getElementById('check-status').textContent = data?.message || '正在检测模型...';
        });

        // 接收自定义模型检测结果
        socket.on('model_check_result_custom', function(data) {
            document.getElementById('check-status').textContent = '模型检测完成!';
            setCheckProgress(100);
            const modelsData = normalizeModelMap(data?.models);

            // 构建服务器-模型树形结构
            let resultHtml = '<div class="server-model-list">';

            // 遍历服务器和模型数据
            for (const server in modelsData) {
                resultHtml += `
                    <div class="server-item">
                        <strong>服务器: ${escapeHtml(server)}</strong>
                        <ul class="model-list">
                `;

                if (modelsData[server].length > 0) {
                    modelsData[server].forEach(model => {
                        resultHtml += `<li>${escapeHtml(model)}</li>`;
                    });
                } else {
                    resultHtml += `<li class="no-models">未检测到模型</li>`;
                }

                resultHtml += `
                        </ul>
                    </div>
                `;
            }

            resultHtml += '</div>';
            document.getElementById('model-result').innerHTML = resultHtml;

            // 保存检测到的模型数据
            window.serverModelsData = modelsData;

            // 自动进行模型可用性检测
            document.getElementById('modal-title').textContent = '模型可用性检测';
            document.getElementById('check-status').textContent = '准备检测模型可用性...';
            setCheckProgress(0);

            // 发送自定义模型可用性检测请求
            socket.emit('check_model_availability_custom', { servers: Object.keys(modelsData), models: modelsData });
        });

        // 接收自定义模型可用性检测进度
        socket.on('model_availability_progress_custom', function(data) {
            setCheckProgress(data?.progress);
            document.getElementById('check-status').textContent = formatOllamaAvailabilityProgress(data?.progress);
        });

        // 接收自定义模型可用性检测结果
        socket.on('model_availability_result_custom', function(data) {
            document.getElementById('check-status').textContent = '模型可用性检测完成!';
            setCheckProgress(100);
            const availableModelsData = normalizeModelMap(data?.available_models);

            // 构建可用模型树形结构
            let resultHtml = '<div class="server-model-list">';

            let availableCount = 0;
            let totalServers = 0;

            // 遍历服务器和可用模型数据
            for (const server in availableModelsData) {
                totalServers++;
                resultHtml += `
                    <div class="server-item">
                        <strong>服务器: ${escapeHtml(server)}</strong>
                        <ul class="model-list">
                `;

                if (availableModelsData[server].length > 0) {
                    availableCount += availableModelsData[server].length;
                    availableModelsData[server].forEach(model => {
                        resultHtml += `<li class="available-model">${escapeHtml(model)} ✓</li>`;
                    });
                } else {
                    resultHtml += `<li class="no-models">未检测到可用模型</li>`;
                }

                resultHtml += `
                        </ul>
                    </div>
                `;
            }

            resultHtml = `
                <div class="availability-summary">
                    <p>总共检测 ${totalServers} 个服务器</p>
                    <p>共发现 ${availableCount} 个可用模型</p>
                </div>
            ` + resultHtml;

            resultHtml += '</div>';
            document.getElementById('model-result').innerHTML = resultHtml;

            // 只有检测到新结果时才替换缓存；临时网络故障不能清空上次可用模型。
            if (availableCount > 0) {
                window.availableModelsData = availableModelsData;
                try {
                    localStorage.setItem('availableModelsData', JSON.stringify(availableModelsData));
                    localStorage.setItem('lastCheckTime', new Date().toISOString());
                } catch (e) {
                    console.error('无法保存到本地存储:', e);
                }
            }

            // 更新服务器下拉菜单
            updateServerSelectWithModels();
            if (document.getElementById('xiaohongshu-api-select').value === 'ollama') {
                updateSpecializedServerSelect('xiaohongshu');
            }

            // 如果当前选择的是Ollama API，更新模型下拉菜单
            if (apiTypeSelect.value === 'ollama') {
                updateModelSelect();
            }
        });

        // 更新服务器下拉菜单，显示可用模型
        function updateServerSelectWithModels() {
            const serverSelect = document.getElementById('server-select');
            serverSelect.innerHTML = ''; // 清空现有选项

            // 获取模型数据：可用性结果 > 本次检测结果 > 初始模型映射
            const sourceModels = getBestModelsData();
            // 只显示有可用模型的服务器
            for (const server in sourceModels) {
                if (hasModelList(sourceModels[server]) && isAllowedServer(server)) {
                    const option = document.createElement('option');
                    option.value = server;

                    option.textContent = server;

                    // 保留title属性以便鼠标悬停时显示完整信息
                    option.title = `可用模型: ${sourceModels[server].join(', ')}`;

                    serverSelect.appendChild(option);
                }
            }

            // 如果没有可用服务器，添加提示选项
            if (serverSelect.options.length === 0) {
                const option = document.createElement('option');
                option.value = "";
                option.textContent = "无可用服务器";
                option.disabled = true;
                serverSelect.appendChild(option);
            }
        }

        // 检测模型函数
        function checkModels() {
            // 显示模态框并修改标题
            document.getElementById('server-check-modal').style.display = 'block';
            document.getElementById('modal-title').textContent = '模型检测';
            document.getElementById('check-status').textContent = '准备检测模型...';
            setCheckProgress(0);
            document.getElementById('check-result').innerHTML = '';
            document.getElementById('model-result').innerHTML = '';
            document.getElementById('custom-check-container').style.display = 'none';
            delete window.serverModelsData;
            clearAvailableModelsCache();

            // 发送模型检测请求
            socket.emit('check_models');
        }

        // 模型检测事件处理
        socket.on('model_check_progress', function(data) {
            setCheckProgress(data?.progress);
            document.getElementById('check-status').textContent = data?.message || '正在检测模型...';
            if (ollamaAutoLoading && ollamaAutoStep === 'models') {
                setOllamaStatus(data?.message || '正在检测模型...', true);
            }
        });

        socket.on('model_check_result', function(data) {
            document.getElementById('check-status').textContent = '模型检测完成!';
            setCheckProgress(100);
            const modelsData = normalizeModelMap(data?.models);

            // 构建服务器-模型树形结构
            let resultHtml = '<div class="server-model-list">';

            // 遍历服务器和模型数据
            for (const server in modelsData) {
                resultHtml += `
                    <div class="server-item">
                        <strong>服务器: ${escapeHtml(server)}</strong>
                        <ul class="model-list">
                `;

                if (modelsData[server].length > 0) {
                    modelsData[server].forEach(model => {
                        resultHtml += `<li>${escapeHtml(model)}</li>`;
                    });
                } else {
                    resultHtml += `<li class="no-models">未检测到模型</li>`;
                }

                resultHtml += `
                        </ul>
                    </div>
                `;
            }

            resultHtml += '</div>';
            document.getElementById('model-result').innerHTML = resultHtml;

            // 保存检测到的模型数据
            window.serverModelsData = modelsData;
            updateServerSelectWithModels();

            if (apiTypeSelect.value === 'ollama') {
                updateModelSelect();
            }
            if (document.getElementById('xiaohongshu-api-select').value === 'ollama') {
                updateSpecializedServerSelect('xiaohongshu');
            }

            if (ollamaAutoLoading && ollamaAutoStep === 'models') {
                const modelCount = Object.values(modelsData).reduce((sum, models) => sum + models.length, 0);
                if (modelCount === 0) {
                    finishOllamaAutoLoad(false, '未检测到 Ollama 模型');
                } else {
                    ollamaAutoStep = 'availability';
                    setOllamaStatus(`已发现 ${modelCount} 个模型，正在检测可用性...`, true);
                    socket.emit('check_model_availability');
                }
            }
        });

        // 检测模型可用性函数
        function checkModelAvailability() {
            // 显示模态框并修改标题
            document.getElementById('server-check-modal').style.display = 'block';
            document.getElementById('modal-title').textContent = '模型可用性检测';
            document.getElementById('check-status').textContent = '准备检测模型可用性...';
            setCheckProgress(0);
            document.getElementById('check-result').innerHTML = '';
            document.getElementById('model-result').innerHTML = '';
            document.getElementById('custom-check-container').style.display = 'none';

            // 发送模型可用性检测请求
            socket.emit('check_model_availability');
        }

        // 模型可用性检测事件处理
        socket.on('model_availability_progress', function(data) {
            setCheckProgress(data?.progress);
            const message = formatOllamaAvailabilityProgress(data?.progress);
            document.getElementById('check-status').textContent = message;
            if (ollamaAutoLoading && ollamaAutoStep === 'availability') {
                setOllamaStatus(message, true);
            }
        });

        socket.on('model_availability_result', function(data) {
            document.getElementById('check-status').textContent = '模型可用性检测完成!';
            setCheckProgress(100);
            const availableModelsData = normalizeModelMap(data?.available_models);

            // 构建可用模型树形结构
            let resultHtml = '<div class="server-model-list">';

            let availableCount = 0;
            let totalServers = 0;

            // 遍历服务器和可用模型数据
            for (const server in availableModelsData) {
                totalServers++;
                resultHtml += `
                    <div class="server-item">
                        <strong>服务器: ${escapeHtml(server)}</strong>
                        <ul class="model-list">
                `;

                if (availableModelsData[server].length > 0) {
                    availableCount += availableModelsData[server].length;
                    availableModelsData[server].forEach(model => {
                        resultHtml += `<li class="available-model">${escapeHtml(model)} ✓</li>`;
                    });
                } else {
                    resultHtml += `<li class="no-models">未检测到可用模型</li>`;
                }

                resultHtml += `
                        </ul>
                    </div>
                `;
            }

            resultHtml = `
                <div class="availability-summary">
                    <p>总共检测 ${totalServers} 个服务器</p>
                    <p>共发现 ${availableCount} 个可用模型</p>
                </div>
            ` + resultHtml;

            resultHtml += '</div>';
            document.getElementById('model-result').innerHTML = resultHtml;

            // 只有检测到新结果时才替换缓存；临时网络故障不能清空上次可用模型。
            if (availableCount > 0) {
                window.availableModelsData = availableModelsData;
                try {
                    localStorage.setItem('availableModelsData', JSON.stringify(availableModelsData));
                    localStorage.setItem('lastCheckTime', new Date().toISOString());
                } catch (e) {
                    console.error('无法保存到本地存储:', e);
                }
            }

            // 更新服务器下拉菜单
            updateServerSelectWithModels();
            if (document.getElementById('xiaohongshu-api-select').value === 'ollama') {
                updateSpecializedServerSelect('xiaohongshu');
            }

            // 如果当前选择的是Ollama API，更新模型下拉菜单
            if (apiTypeSelect.value === 'ollama') {
                updateModelSelect();
            }
            if (ollamaAutoLoading && ollamaAutoStep === 'availability') {
                const availableServerCount = Object.values(availableModelsData).filter(hasModelList).length;
                const availableModelCount = Object.values(availableModelsData).reduce((sum, models) => sum + models.length, 0);
                const usingPreviousCache = availableModelCount === 0 && hasAvailableModelsData();
                finishOllamaAutoLoad(
                    availableModelCount > 0 || usingPreviousCache,
                    availableModelCount > 0
                        ? `已加载 ${availableServerCount} 个服务器、${availableModelCount} 个可用模型`
                        : (usingPreviousCache
                            ? '本次刷新未发现新结果，继续使用上次可用模型'
                            : '未检测到可用 Ollama 模型')
                );
            }
        });

        // 添加服务器选择变更事件处理
        serverSelect.addEventListener('change', function() {
            updateModelSelect();
        });

        // 添加更新模型选择下拉菜单的函数
        function clearAvailableModelsCache() {
            delete window.availableModelsData;
            try {
                localStorage.removeItem('availableModelsData');
                localStorage.removeItem('lastCheckTime');
            } catch (e) {
                console.error('无法清除旧模型缓存:', e);
            }
        }

        function hasAvailableModelsData() {
            return Object.keys(getAvailableModelsData()).length > 0;
        }

        function allowedModelMap(data) {
            const normalized = normalizeModelMap(data);
            const servers = Array.isArray(window.availableServers) ? window.availableServers : initialServers;
            if (!servers.length) return normalized;
            const allowed = new Set(servers);
            return Object.fromEntries(Object.entries(normalized).filter(([server]) => allowed.has(server)));
        }

        function getAvailableModelsData() {
            const liveData = allowedModelMap(window.availableModelsData);
            if (Object.keys(liveData).length > 0) return liveData;
            try {
                const localData = allowedModelMap(JSON.parse(localStorage.getItem('availableModelsData') || '{}'));
                if (Object.keys(localData).length > 0) return localData;
            } catch (e) {
                try {
                    localStorage.removeItem('availableModelsData');
                } catch (_) {}
            }
            return allowedModelMap(sharedAvailableModels);
        }

        function normalizeModelList(models) {
            if (!Array.isArray(models)) return [];
            const seen = new Set();
            return models
                .map(model => typeof model === 'string' ? model.trim() : '')
                .filter(model => model && !seen.has(model) && seen.add(model));
        }

        function normalizeServerAddress(server) {
            if (typeof server !== 'string') return '';
            const value = server.trim().toLowerCase();
            if (!value || /[\/\\@#?\[\]\s]/.test(value)) return '';
            const colonIndex = value.lastIndexOf(':');
            if (colonIndex <= 0 || colonIndex !== value.indexOf(':')) return '';
            const host = value.slice(0, colonIndex);
            const portText = value.slice(colonIndex + 1);
            if (!/^\d+$/.test(portText) || !/^[a-z0-9.-]+$/.test(host) || host.length > 253) return '';
            const port = Number(portText);
            const labels = host.split('.');
            if (!Number.isInteger(port) || port < 1 || port > 65535) return '';
            if (labels.some(label => !label || label.length > 63 || label.startsWith('-') || label.endsWith('-'))) return '';
            if (labels.length === 4 && labels.every(label => /^\d+$/.test(label)) && labels.some(label => Number(label) > 255)) return '';
            return `${host}:${port}`;
        }

        function normalizeServerList(servers) {
            if (!Array.isArray(servers)) return [];
            const seen = new Set();
            return servers
                .map(normalizeServerAddress)
                .filter(server => server && !seen.has(server) && seen.add(server));
        }

        function normalizeModelMap(data) {
            if (!data || typeof data !== 'object' || Array.isArray(data)) return {};
            const result = Object.create(null);
            const blockedKeys = new Set(['__proto__', 'constructor', 'prototype']);
            Object.entries(data).forEach(([server, models]) => {
                const normalizedServer = blockedKeys.has(server) ? '' : normalizeServerAddress(server);
                if (normalizedServer && Array.isArray(models)) {
                    result[normalizedServer] = normalizeModelList((result[normalizedServer] || []).concat(models));
                }
            });
            return result;
        }

        function hasModelList(models) {
            return Array.isArray(models) && models.length > 0;
        }

        function getBestModelsData() {
            const availableModelsData = getAvailableModelsData();
            if (hasAvailableModelsData()) {
                return availableModelsData;
            }
            const detectedModelsData = normalizeModelMap(window.serverModelsData);
            if (Object.values(detectedModelsData).some(hasModelList)) {
                return detectedModelsData;
            }
            return serverModels;
        }

        function modelsForServer(server) {
            const availableModelsData = getAvailableModelsData();
            if (hasAvailableModelsData()) {
                return availableModelsData[server] || [];
            }
            const detectedModels = normalizeModelMap(window.serverModelsData)[server];
            if (hasModelList(detectedModels)) {
                return detectedModels;
            }
            return serverModels[server] || [];
        }

        function isAllowedServer(server) {
            const hasCurrentServers = Array.isArray(window.availableServers);
            const allowedServers = new Set(hasCurrentServers ? window.availableServers : initialServers);
            return allowedServers.has(server) || (!hasCurrentServers && allowedServers.size === 0);
        }

        function updateModelSelect() {
            const selectedServer = serverSelect.value;
            const modelSelect = document.getElementById('model-select');

            // 清空现有选项
            modelSelect.innerHTML = '';

            const models = modelsForServer(selectedServer);
            if (models.length > 0) {
                models.forEach(model => {
                    const option = document.createElement('option');
                    option.value = model;
                    option.textContent = model;
                    modelSelect.appendChild(option);
                });
                return;
            }

            // 如果没有任何可用模型数据，添加一个提示选项
            const option = document.createElement('option');
            option.value = "";
            option.textContent = "无可用模型";
            option.disabled = true;
            modelSelect.appendChild(option);
        }

        // 更新小红书模式的模型选择
        function updateSpecializedModelSelect(mode, selectedServer) {
            const modelSelect = document.getElementById(`${mode}-model-select`);
            modelSelect.innerHTML = ''; // 清空现有选项

            const models = modelsForServer(selectedServer);
            if (models.length > 0) {
                models.forEach(model => {
                    const option = document.createElement('option');
                    option.value = model;
                    option.textContent = model;
                    modelSelect.appendChild(option);
                });
                return;
            }

            // 如果没有任何可用模型数据，添加一个提示选项
            const option = document.createElement('option');
            option.value = "";
            option.textContent = "无可用模型";
            option.disabled = true;
            modelSelect.appendChild(option);
        }

        // 关闭模态框
        document.querySelector('.close-modal').addEventListener('click', function() {
            document.getElementById('server-check-modal').style.display = 'none';
        });

        document.getElementById('close-check-modal').addEventListener('click', function() {
            document.getElementById('server-check-modal').style.display = 'none';
        });

        // 更新小红书模式的服务器选择
        function updateSpecializedServerSelect(mode) {
            const serverSelect = document.getElementById(`${mode}-server-select`);
            serverSelect.innerHTML = ''; // 清空现有选项

            // 获取模型数据：可用性结果 > 本次检测结果 > 初始模型映射
            const sourceModels = getBestModelsData();
            // 只显示有可用模型的服务器
            let hasServers = false;
            for (const server in sourceModels) {
                if (hasModelList(sourceModels[server]) && isAllowedServer(server)) {
                    const option = document.createElement('option');
                    option.value = server;

                    option.textContent = server;

                    // 保留title属性以便鼠标悬停时显示完整信息
                    option.title = `可用模型: ${sourceModels[server].join(', ')}`;

                    serverSelect.appendChild(option);
                    hasServers = true;
                }
            }

            // 如果没有可用服务器，添加提示选项
            if (!hasServers) {
                const option = document.createElement('option');
                option.value = "";
                option.textContent = "无可用服务器";
                option.disabled = true;
                serverSelect.appendChild(option);
                updateSpecializedModelSelect(mode, "");
            } else {
                // 更新模型选择
                updateSpecializedModelSelect(mode, serverSelect.value);
            }
        }

