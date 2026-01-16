!function() {
    "use strict";

    // Debug configuration
    const DEBUG = true;
    const debug = {
        log: (...args) => {
            if (DEBUG) console.log('[Chat Outline Debug]', ...args);
        },
        warn: (...args) => {
            if (DEBUG) console.warn('[Chat Outline Warning]', ...args);
        },
        error: (...args) => {
            if (DEBUG) console.error('[Chat Outline Error]', ...args);
        }
    };

    function getI18nMessage(key, fallback = "") {
        try {
            if (chrome?.i18n?.getMessage) {
                const message = chrome.i18n.getMessage(key);
                return message || fallback;
            }
        } catch (error) {
            debug.warn('Failed to read i18n message:', key, error);
        }
        return fallback;
    }

    function getChatTitle() {
        return (document.title || "chat").trim();
    }

    function sanitizeFilename(name) {
        const cleaned = name
            .replace(/[\\/:*?"<>|]/g, "")
            .replace(/\s+/g, " ")
            .trim();
        return cleaned || "chat";
    }

    function normalizeHeaderText(text) {
        return text.replace(/\s+/g, " ").trim();
    }

    function getMessageContent(element, selectors) {
        const contentElement = element.querySelector(
            '.markdown, .whitespace-pre-wrap, [data-message-content]'
        );
        return contentElement ? contentElement.textContent.trim() : "";
    }

    function getMarkdownMessages() {
        if (!currentPlatform || !SELECTORS[currentPlatform]) return [];

        const selectors = getSelectors();
        const messages = [];

        if (currentPlatform === PLATFORMS.CHATGPT) {
            if (isGroupChat()) {
                const userElements = Array.from(document.querySelectorAll(selectors.groupChatMessage))
                    .filter((query) => {
                        if (query.querySelector('[data-message-author-role="assistant"]')) {
                            return false;
                        }
                        return !!query.querySelector(selectors.groupChatUserText);
                    })
                    .map((element) => {
                        const nameElement = element.querySelector(selectors.groupChatUserName);
                        const name = nameElement ? nameElement.textContent.trim() : "";
                        const textElement = element.querySelector(selectors.groupChatUserText);
                        const content = textElement ? textElement.textContent.trim() : "";
                        const title = name ? `${name}: ${content}` : content;
                        return { element, role: "user", title, content };
                    });

                const assistantElements = Array.from(document.querySelectorAll('[data-message-author-role="assistant"]'))
                    .map((element) => {
                        const content = getMessageContent(element, selectors);
                        return { element, role: "assistant", content };
                    });

                const combined = [...userElements, ...assistantElements].sort((a, b) => {
                    return a.element.compareDocumentPosition(b.element) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
                });

                combined.forEach((message) => {
                    if (message.role === "user" && message.title) {
                        messages.push(message);
                    } else if (message.role === "assistant" && message.content) {
                        messages.push(message);
                    }
                });
            } else {
                const allMessages = document.querySelectorAll('[data-message-author-role]');
                allMessages.forEach((element) => {
                    const role = element.getAttribute('data-message-author-role');
                    const content = getMessageContent(element, selectors);
                    if (!content) return;
                    if (role === "user") {
                        messages.push({ role: "user", title: content, content });
                    } else {
                        messages.push({ role: "assistant", content });
                    }
                });
            }
        } else if (currentPlatform === PLATFORMS.GEMINI) {
            const userElements = document.querySelectorAll(selectors.userQuery);
            const assistantElements = document.querySelectorAll(
                '[data-message-author-role="assistant"], .response-container, .model-response-text'
            );

            const combined = [...userElements, ...assistantElements].sort((a, b) => {
                return a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
            });

            combined.forEach((element) => {
                const isUser = element.matches(selectors.userQuery);
                if (isUser) {
                    const textElement = element.querySelector(selectors.queryText);
                    const content = textElement ? textElement.textContent.trim() : element.textContent.trim();
                    if (content) {
                        messages.push({ role: "user", title: content, content });
                    }
                } else {
                    const content = element.textContent.trim();
                    if (content) {
                        messages.push({ role: "assistant", content });
                    }
                }
            });
        }

        return messages;
    }

    function buildMarkdownExport() {
        const title = getChatTitle();
        const parts = [`# ${title}`];
        const messages = getMarkdownMessages();

        messages.forEach((message) => {
            if (message.role === "user") {
                const header = normalizeHeaderText(message.title || message.content || "");
                if (header) {
                    parts.push(`## ${header}`);
                }
            } else if (message.content) {
                parts.push(message.content);
            }
        });

        return parts.filter(Boolean).join("\n\n");
    }

    function downloadMarkdownFile(markdown) {
        const filename = `${sanitizeFilename(getChatTitle())}.md`;
        const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
    }

    // Platform detection
    const PLATFORMS = {
        GEMINI: 'gemini',
        CHATGPT: 'chatgpt'
    };

    let currentPlatform = null;
    
    function detectPlatform() {
        const hostname = window.location.hostname;
        debug.log('Detecting platform for hostname:', hostname);
        
        if (hostname.includes('gemini.google.com')) {
            currentPlatform = PLATFORMS.GEMINI;
        } else if (hostname.includes('chatgpt.com') || hostname.includes('chat.openai.com')) {
            currentPlatform = PLATFORMS.CHATGPT;
        }
        
        debug.log('Detected platform:', currentPlatform);
        return currentPlatform;
    }

    // Platform-specific selectors
    const SELECTORS = {
        [PLATFORMS.GEMINI]: {
            chatContainer: 'chat-window',
            userQuery: 'user-query',
            queryText: '.query-text',
            messageContent: '.message-content, rich-text-viewer',
            fileIcon: '.new-file-icon, .preview-image'
        },
        [PLATFORMS.CHATGPT]: {
            chatContainer: 'main, [role="main"], main[role="main"]',
            userQuery: '[data-message-author-role="user"]',
            queryText: '.whitespace-pre-wrap, [data-message-content]',
            messageContent: '.whitespace-pre-wrap, [data-message-content]',
            fileIcon: 'img[alt*="Uploaded"], .file-upload-icon',
            groupChatMessage: '.group\\/message[data-message-id]',
            groupChatUserText: '.whitespace-pre-wrap',
            groupChatUserName: '.text-token-text-secondary.text-xs'
        }
    };

    function getSelectors() {
        return SELECTORS[currentPlatform] || SELECTORS[PLATFORMS.GEMINI];
    }

    function isGroupChat() {
        return currentPlatform === PLATFORMS.CHATGPT && window.location.pathname.startsWith('/gg/');
    }

    function updateTOC(popover, chatContainer) {
        debug.log('Updating TOC for platform:', currentPlatform);
        
        const list = popover.querySelector("ul");
        if (!list || !chatContainer) {
            debug.warn('Missing list or chat container');
            return;
        }

        list.innerHTML = "";
        const selectors = getSelectors();
        const userQueries = currentPlatform === PLATFORMS.CHATGPT && isGroupChat()
            ? Array.from(chatContainer.querySelectorAll(selectors.groupChatMessage))
                .filter((query) => {
                    if (query.querySelector('[data-message-author-role="assistant"]')) {
                        return false;
                    }
                    return !!query.querySelector(selectors.groupChatUserText);
                })
            : Array.from(chatContainer.querySelectorAll(selectors.userQuery));
        
        debug.log('Found user queries:', userQueries.length);

        if (userQueries.length === 0) {
            const emptyMessage = getI18nMessage("emptyTocMessage", "No messages yet");
            const listItem = document.createElement("li");
            listItem.textContent = emptyMessage;
            listItem.style.padding = "10px";
            listItem.style.textAlign = "center";
            listItem.style.color = "#888";
            list.appendChild(listItem);
            debug.log('No user queries found, showing empty message');
            return;
        }

        const fragment = document.createDocumentFragment();

        userQueries.forEach((query, index) => {
            debug.log(`Processing query ${index + 1}:`, query);
            
            let text = "";
            let speakerName = "";
            
            // Try different selectors to get text content
            const textElement = (currentPlatform === PLATFORMS.CHATGPT && isGroupChat())
                ? query.querySelector(selectors.groupChatUserText)
                : (query.querySelector(selectors.queryText) || query.querySelector(selectors.messageContent));
            
            if (textElement) {
                text = textElement.innerText;
            } else {
                text = query.innerText;
            }

            text = text.trim();
            debug.log(`Extracted text for query ${index + 1}:`, text.substring(0, 50) + '...');

            if (currentPlatform === PLATFORMS.CHATGPT && isGroupChat()) {
                const nameElement = query.querySelector(selectors.groupChatUserName);
                if (nameElement) {
                    speakerName = nameElement.textContent.trim();
                }
            }

            // Process text according to custom rules
            let displayTextContent = text;
            let shouldSkip = false;

            if (text) {
                // Rule 3: Skip simple affirmative responses
                const lowercaseText = text.toLowerCase();
                if (lowercaseText === "好" || lowercaseText === "好的" || lowercaseText === "ok") {
                    shouldSkip = true;
                    debug.log(`Skipping query ${index + 1} due to simple response: "${text}"`);
                }

                // Rule 1 & 2: Handle # hashtag logic
                if (!shouldSkip) {
                    const hashIndex = text.indexOf('#');
                    if (hashIndex !== -1 && hashIndex < text.length - 1) {
                        const afterHash = text.substring(hashIndex + 1).trim();
                        if (afterHash.length > 0) {
                            displayTextContent = afterHash;
                            debug.log(`Using hashtag content for query ${index + 1}: "${afterHash}"`);
                        }
                    }
                    // If no # or empty after #, use full text (Rule 2)
                }
            }

            // Check for file attachments
            const fileIcon = query.querySelector(selectors.fileIcon);

            if ((text || fileIcon) && !shouldSkip) {
                const listItem = document.createElement("li");
                const button = document.createElement("button");
                button.className = "toc-item-button";

                // Add file icon if present
                if (fileIcon) {
                    const iconClone = fileIcon.cloneNode(true);
                    iconClone.className = "toc-file-icon";
                    button.appendChild(iconClone);
                    debug.log(`Added file icon for query ${index + 1}`);
                }

                // Add text content
                const textSpan = document.createElement("span");
                textSpan.className = "toc-item-text";
                
                const displayText = displayTextContent ? 
                    displayTextContent.substring(0, 80) + (displayTextContent.length > 80 ? "..." : "") : 
                    getI18nMessage("attachmentLabel", "Attachment");
                const displayLabel = speakerName ? `${speakerName}: ${displayText}` : displayText;
                
                textSpan.textContent = displayLabel;
                button.appendChild(textSpan);

                button.title = speakerName ? `${speakerName}: ${displayTextContent || "Attachment"}` : (displayTextContent || "Attachment");
                button.onclick = (event) => {
                    event.stopPropagation();
                    debug.log(`Scrolling to query ${index + 1}`);
                    query.scrollIntoView({
                        behavior: "smooth",
                        block: "start"
                    });
                    hideTOC();
                };

                listItem.appendChild(button);
                fragment.appendChild(listItem);
            }
        });

        list.appendChild(fragment);
        debug.log('TOC updated with', userQueries.length, 'items');
    }

    function showTOC() {
        const popover = document.getElementById("chat-toc-popover");
        const icon = document.getElementById("chat-entry-icon");
        const chatContainer = getChatContainer();
        
        if (!popover) {
            debug.warn('Popover not found');
            return;
        }
        
        if (!icon) {
            debug.warn('Icon not found');
            return;
        }
        
        if (!chatContainer) {
            debug.warn('Chat container not found');
            return;
        }
        
        debug.log('Showing TOC', {
            hasHidden: popover.classList.contains("hidden"),
            isPinned: popover.classList.contains("pinned"),
            popoverVisible: window.getComputedStyle(popover).display !== 'none',
            popoverPosition: {
                top: popover.offsetTop,
                left: popover.offsetLeft,
                width: popover.offsetWidth,
                height: popover.offsetHeight
            }
        });
        
        // Always update TOC content
        updateTOC(popover, chatContainer);
        
        // Remove hidden class to show the popover
        popover.classList.remove("hidden");
        
        // Verify it's actually visible
        setTimeout(() => {
            const computedStyle = window.getComputedStyle(popover);
            const isVisible = computedStyle.display !== 'none' && 
                            computedStyle.visibility !== 'hidden' &&
                            computedStyle.opacity !== '0';
            debug.log('TOC visibility check:', {
                display: computedStyle.display,
                visibility: computedStyle.visibility,
                opacity: computedStyle.opacity,
                isVisible: isVisible,
                hasHidden: popover.classList.contains("hidden"),
                rect: popover.getBoundingClientRect()
            });
            
            if (!isVisible) {
                debug.error('TOC is not visible after showTOC() call');
            }
        }, 100);
    }

    function hideTOC() {
        const popover = document.getElementById("chat-toc-popover");
        if (popover && popover.classList.contains("pinned")) {
            debug.log('TOC is pinned, not hiding');
            return;
        }

        const icon = document.getElementById("chat-entry-icon");
        if (popover) {
            debug.log('Hiding TOC');
            popover.classList.add("hidden");
        }
        if (icon) {
            icon.classList.remove("active");
        }
    }

    function getChatContainer() {
        const selectors = getSelectors();
        
        // For ChatGPT, use multiple strategies to find the container
        if (currentPlatform === PLATFORMS.CHATGPT) {
            const messageSelector = isGroupChat() ? getSelectors().groupChatMessage : getSelectors().userQuery;
            // Strategy 1: Find container via user messages (most reliable)
            const userMessages = document.querySelectorAll(messageSelector);
            if (userMessages.length > 0) {
                // Find the common parent container that contains all user messages
                let commonParent = null;
                
                // Try to find a parent that contains multiple messages
                for (let i = 0; i < Math.min(userMessages.length, 3); i++) {
                    let parent = userMessages[i];
                    let depth = 0;
                    const maxDepth = 10; // Limit search depth
                    
                    while (parent && depth < maxDepth) {
                        parent = parent.parentElement;
                        depth++;
                        
                        // Check if this parent contains multiple user messages
                        if (parent && parent.querySelectorAll(messageSelector).length >= Math.min(userMessages.length, 2)) {
                            // Check if it's a main container (main, role="main", or large container)
                            if (parent.tagName === 'MAIN' || 
                                parent.getAttribute('role') === 'main' ||
                                parent.classList.contains('conversation') ||
                                (parent.offsetHeight > 500 && parent.offsetWidth > 300)) {
                                commonParent = parent;
                                debug.log('Found ChatGPT container via user messages:', commonParent);
                                return commonParent;
                            }
                        }
                    }
                }
                
                // Fallback: use the first user message's closest main ancestor
                const firstMessage = userMessages[0];
                const mainAncestor = firstMessage.closest('main') || 
                                    firstMessage.closest('[role="main"]') ||
                                    firstMessage.closest('div[class*="conversation"]') ||
                                    firstMessage.closest('div[class*="chat"]');
                
                if (mainAncestor) {
                    debug.log('Found ChatGPT container via closest ancestor:', mainAncestor);
                    return mainAncestor;
                }
            }
            
            // Strategy 2: Try default selectors
            const containerSelectors = ['main', '[role="main"]', 'main[role="main"]'];
            for (const selector of containerSelectors) {
                const container = document.querySelector(selector);
                if (container) {
                    // Verify it might contain chat messages
                    const hasUserMessages = container.querySelector(messageSelector);
                    if (hasUserMessages || container.offsetHeight > 400) {
                        debug.log('Found ChatGPT container via selector:', selector, container);
                        return container;
                    }
                }
            }
            
            // Strategy 3: Find any large container that might be the chat area
            const largeContainers = document.querySelectorAll('div[class*="conversation"], div[class*="chat"], div[class*="message"]');
            for (const container of largeContainers) {
                if (container.offsetHeight > 500 && container.querySelector(messageSelector)) {
                    debug.log('Found ChatGPT container via large container:', container);
                    return container;
                }
            }
            
            debug.warn('Could not find ChatGPT container using any strategy');
            return null;
        }
        
        // For other platforms, use the default selector
        return document.querySelector(selectors.chatContainer);
    }

    function createTOCUI(container) {
        debug.log('Creating TOC UI for container:', container, {
            tagName: container.tagName,
            id: container.id,
            className: container.className,
            position: window.getComputedStyle(container).position,
            zIndex: window.getComputedStyle(container).zIndex
        });
        
        // Ensure container has relative positioning
        const containerStyle = window.getComputedStyle(container);
        if (containerStyle.position === "static" || containerStyle.position === "") {
            container.style.position = "relative";
            debug.log('Set container position to relative');
        }
        
        // Ensure container has a z-index if needed (for ChatGPT)
        if (currentPlatform === PLATFORMS.CHATGPT) {
            const zIndex = parseInt(containerStyle.zIndex) || 0;
            if (zIndex < 1) {
                container.style.zIndex = "1";
                debug.log('Set container z-index to 1');
            }
        }

        // Create popover
        const popover = document.createElement("div");
        popover.id = "chat-toc-popover";
        popover.classList.add("hidden");
        popover.appendChild(document.createElement("ul"));
        container.appendChild(popover);

        // Create toolbar and entry icon
        const toolbar = document.createElement("div");
        toolbar.id = "chat-entry-toolbar";

        const icon = document.createElement("div");
        icon.id = "chat-entry-icon";
        icon.innerHTML = '<div id="chat-pin-badge"></div>';
        toolbar.appendChild(icon);

        const exportButton = document.createElement("button");
        exportButton.id = "chat-export-button";
        exportButton.className = "chat-entry-action";
        exportButton.setAttribute("type", "button");
        exportButton.setAttribute("aria-label", "Export to Markdown");
        toolbar.appendChild(exportButton);

        const copyButton = document.createElement("button");
        copyButton.id = "chat-copy-button";
        copyButton.className = "chat-entry-action";
        copyButton.setAttribute("type", "button");
        copyButton.setAttribute("aria-label", "Copy to Clipboard");
        toolbar.appendChild(copyButton);

        container.appendChild(toolbar);

        // Setup tooltips
        const tooltip = tippy(icon, {
            content: getI18nMessage("clickToPin", "Click to pin"),
            placement: "right",
            animation: "shift-away-subtle",
            arrow: false,
            theme: "chat-tooltip",
            duration: [null, 0]
        });

        tippy(exportButton, {
            content: "Export to Markdown",
            placement: "right",
            animation: "shift-away-subtle",
            arrow: false,
            theme: "chat-tooltip",
            duration: [null, 0]
        });

        tippy(copyButton, {
            content: "Copy to Clipboard",
            placement: "right",
            animation: "shift-away-subtle",
            arrow: false,
            theme: "chat-tooltip",
            duration: [null, 0]
        });

        let hideTimeout;

        // Mouse event handlers
        const addHoverHandlers = (element) => {
            element.addEventListener("mouseenter", () => {
                if (!popover.classList.contains("pinned")) {
                    clearTimeout(hideTimeout);
                    showTOC();
                }
            });

            element.addEventListener("mouseleave", () => {
                hideTimeout = setTimeout(hideTOC, 300);
            });
        };

        addHoverHandlers(icon);
        addHoverHandlers(exportButton);
        addHoverHandlers(copyButton);
        addHoverHandlers(popover);

        // Click handler for pinning
        icon.addEventListener("click", (event) => {
            event.stopPropagation();
            tooltip.hide();
            
            clearTimeout(hideTimeout);
            const isPinned = popover.classList.toggle("pinned");
            icon.classList.toggle("active");
            
            debug.log('TOC pinned state changed:', {
                isPinned: isPinned,
                hasHidden: popover.classList.contains("hidden"),
                popover: popover
            });
            
            if (isPinned) {
                // When pinning, ensure TOC is shown
                popover.classList.remove("hidden");
                showTOC();
            } else {
                // When unpinning, hide the TOC
                hideTOC();
            }
            
            const tooltipMessage = isPinned ?
                getI18nMessage("unpin", "Unpin") :
                getI18nMessage("clickToPin", "Click to pin");
            tooltip.setContent(tooltipMessage);
        });

        exportButton.addEventListener("click", (event) => {
            event.stopPropagation();
            const markdown = buildMarkdownExport();
            if (markdown) {
                downloadMarkdownFile(markdown);
                hideTOC();
            }
        });

        copyButton.addEventListener("click", async (event) => {
            event.stopPropagation();
            const markdown = buildMarkdownExport();
            if (markdown) {
                await copyToClipboard(markdown);
                hideTOC();
            }
        });

        // Setup mutation observer for dynamic updates
        const observer = new MutationObserver((mutations) => {
            let hasNewMessages = false;
            
            for (const mutation of mutations) {
                if (mutation.type === "childList") {
                    for (const node of mutation.addedNodes) {
                        if (node.nodeType === 1) {
                            const selectors = getSelectors();
                            if (node.matches && (node.matches(selectors.userQuery) || 
                                node.querySelector && node.querySelector(selectors.userQuery))) {
                                hasNewMessages = true;
                                break;
                            }
                        }
                    }
                    if (hasNewMessages) break;
                }
            }

            if (hasNewMessages && !popover.classList.contains("hidden")) {
                debug.log('New messages detected, updating TOC');
                clearTimeout(window.chatTocUpdater);
                window.chatTocUpdater = setTimeout(() => updateTOC(popover, container), 300);
            }
        });

        observer.observe(container, {
            childList: true,
            subtree: true
        });

        debug.log('TOC UI created successfully');
    }

    function initializeTOC(element) {
        if (element.nodeType !== 1) return;

        const selectors = getSelectors();
        
        // Check if element is a chat container
        if (element.matches && element.matches(selectors.chatContainer)) {
            if (!element.querySelector("#chat-entry-icon")) {
                debug.log('Initializing TOC for chat container:', element);
                createTOCUI(element);
            }
        }

        // Check for chat containers within the element
        if (element.querySelectorAll) {
            element.querySelectorAll(selectors.chatContainer).forEach(container => {
                if (!container.querySelector("#chat-entry-icon")) {
                    debug.log('Initializing TOC for nested chat container:', container);
                    createTOCUI(container);
                }
            });
        }
    }

    // Main initialization
    function init() {
        debug.log('Initializing Chat Outline extension');
        
        if (!detectPlatform()) {
            debug.error('Unknown platform, extension will not work');
            return;
        }

        // Retry initialization for ChatGPT (handles dynamic loading)
        const tryInitialize = (retryCount = 0) => {
            const maxRetries = 5;
            const retryDelay = 1000; // 1 second
            
            debug.log(`Initialization attempt ${retryCount + 1}/${maxRetries + 1}`);
            
            // Try to find chat container
            const chatContainer = getChatContainer();
            
            if (chatContainer) {
                // Container found, initialize TOC
                initializeTOC(document.body);
                debug.log('Chat Outline extension initialized successfully');
                
                // Also check if TOC UI was actually created
                setTimeout(() => {
                    const icon = document.getElementById("chat-entry-icon");
                    if (!icon && currentPlatform === PLATFORMS.CHATGPT && retryCount < maxRetries) {
                        debug.warn('TOC UI not created, retrying...');
                        tryInitialize(retryCount + 1);
                    } else if (icon) {
                        debug.log('TOC UI created successfully');
                    }
                }, 500);
            } else {
                // Container not found, retry if we haven't exceeded max retries
                if (retryCount < maxRetries) {
                    debug.warn(`Chat container not found, retrying in ${retryDelay}ms...`);
                    setTimeout(() => tryInitialize(retryCount + 1), retryDelay);
                } else {
                    debug.error('Failed to initialize: Chat container not found after all retries');
                    // Still set up observer in case container appears later
                }
            }
        };

        // Initialize with delay to ensure page is ready
        const initDelay = currentPlatform === PLATFORMS.CHATGPT ? 500 : 100;
        
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => {
                setTimeout(tryInitialize, initDelay);
            });
        } else {
            setTimeout(tryInitialize, initDelay);
        }

        // Watch for new containers (always set up observer)
        const mainObserver = new MutationObserver((mutations) => {
            for (const mutation of mutations) {
                for (const node of mutation.addedNodes) {
                    initializeTOC(node);
                }
            }
        });

        mainObserver.observe(document.body, {
            childList: true,
            subtree: true
        });

        debug.log('Chat Outline extension initialization process started');
    }

    // Message handling for communication with background script and popup
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
        debug.log('Message received:', request);
        
        try {
            switch (request.action) {
                case 'getStatus':
                    sendResponse({
                        success: true,
                        data: {
                            platform: currentPlatform,
                            outlineActive: !!document.querySelector('.chat-outline-container'),
                            messagesCount: getMessageCount()
                        }
                    });
                    break;
                    
                case 'test':
                    sendResponse({
                        success: true,
                        message: 'Content script is working!'
                    });
                    break;
                    
                case 'exportConversation':
                    const conversationData = extractConversationData();
                    sendResponse({
                        success: true,
                        data: conversationData
                    });
                    break;
                    
                case 'copyToClipboard':
                    copyToClipboard(request.data);
                    sendResponse({ success: true });
                    break;
                    
                default:
                    sendResponse({
                        success: false,
                        error: 'Unknown action: ' + request.action
                    });
            }
        } catch (error) {
            debug.error('Message handler error:', error);
            sendResponse({
                success: false,
                error: error.message
            });
        }
        
        return true; // Keep message channel open for async responses
    });
    
    // Helper function to get message count
    function getMessageCount() {
        if (!currentPlatform || !SELECTORS[currentPlatform]) return 0;
        
        const selectors = SELECTORS[currentPlatform];
        if (currentPlatform === PLATFORMS.CHATGPT && isGroupChat()) {
            return document.querySelectorAll(selectors.groupChatMessage).length;
        }
        return document.querySelectorAll(selectors.userQuery).length;
    }
    
    // Helper function to extract conversation data
    function extractConversationData() {
        const conversationData = {
            platform: currentPlatform,
            url: window.location.href,
            timestamp: new Date().toISOString(),
            messages: []
        };
        
        if (!currentPlatform || !SELECTORS[currentPlatform]) {
            return conversationData;
        }
        
        const selectors = SELECTORS[currentPlatform];
        
        // Get all message containers based on platform
        let messageElements = [];
        
        if (currentPlatform === PLATFORMS.CHATGPT) {
            // For ChatGPT, get all user and assistant messages
            const userMessages = document.querySelectorAll('[data-message-author-role="user"]');
            const assistantMessages = document.querySelectorAll('[data-message-author-role="assistant"]');
            
            // Combine and sort by DOM order
            const allMessages = [...userMessages, ...assistantMessages];
            messageElements = allMessages.sort((a, b) => {
                return a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
            });
            
        } else if (currentPlatform === PLATFORMS.GEMINI) {
            // For Gemini, get both user queries and AI responses
            const userQueries = document.querySelectorAll(selectors.userQuery);
            const aiResponses = document.querySelectorAll('[data-message-author-role="assistant"], .response-container, .model-response-text');
            
            // Combine and sort by DOM order
            const allMessages = [...userQueries, ...aiResponses];
            messageElements = allMessages.sort((a, b) => {
                return a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
            });
        }
        
        messageElements.forEach((element, index) => {
            try {
                const messageData = {
                    index: index + 1,
                    role: 'user', // Default to user, will be updated based on platform
                    content: '',
                    hasAttachments: false
                };
                
                // Extract content based on platform
                if (currentPlatform === PLATFORMS.CHATGPT) {
                    const role = element.getAttribute('data-message-author-role');
                    messageData.role = role || 'user';
                    
                    const contentElement = element.querySelector('.whitespace-pre-wrap, [data-message-content], .markdown');
                    messageData.content = contentElement ? contentElement.textContent.trim() : '';
                    
                } else if (currentPlatform === PLATFORMS.GEMINI) {
                    // Determine if this is a user query or AI response
                    const isUserQuery = element.matches(selectors.userQuery);
                    messageData.role = isUserQuery ? 'user' : 'assistant';
                    
                    if (isUserQuery) {
                        // User query
                        const contentElement = element.querySelector(selectors.queryText);
                        messageData.content = contentElement ? contentElement.textContent.trim() : '';
                        
                        // Check for file attachments
                        const fileIcon = element.querySelector(selectors.fileIcon);
                        messageData.hasAttachments = !!fileIcon;
                    } else {
                        // AI response - try different selectors
                        const contentSelectors = [
                            '.model-response-text',
                            '.response-container .markdown',
                            '.response-container',
                            selectors.messageContent
                        ];
                        
                        for (const selector of contentSelectors) {
                            const contentElement = element.querySelector(selector);
                            if (contentElement && contentElement.textContent.trim()) {
                                messageData.content = contentElement.textContent.trim();
                                break;
                            }
                        }
                    }
                }
                
                if (messageData.content) {
                    conversationData.messages.push(messageData);
                }
                
            } catch (error) {
                debug.error('Error extracting message data:', error);
            }
        });
        
        debug.log('Extracted conversation data:', conversationData);
        return conversationData;
    }
    
    // Helper function to copy text to clipboard
    async function copyToClipboard(text) {
        try {
            if (navigator.clipboard && window.isSecureContext) {
                await navigator.clipboard.writeText(text);
                debug.log('Text copied to clipboard via Clipboard API');
            } else {
                // Fallback method
                const textArea = document.createElement('textarea');
                textArea.value = text;
                textArea.style.position = 'fixed';
                textArea.style.left = '-999999px';
                textArea.style.top = '-999999px';
                document.body.appendChild(textArea);
                textArea.focus();
                textArea.select();
                document.execCommand('copy');
                textArea.remove();
                debug.log('Text copied to clipboard via fallback method');
            }
        } catch (error) {
            debug.error('Failed to copy to clipboard:', error);
            throw error;
        }
    }

    // Start when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

}();