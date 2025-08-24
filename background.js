// Chat Outliner Extension - Background Script
// Service Worker for handling context menus, API calls, and extension lifecycle

const DEBUG = true;

// Helper function for debug logging
function debugLog(message, data = null) {
  if (DEBUG) {
    console.log(`[Chat Outliner Background] ${message}`, data || '');
  }
}

// Load prompts configuration
let PROMPTS_CONFIG = [];

async function loadPromptsConfig() {
  try {
    const response = await fetch(chrome.runtime.getURL('prompts.json'));
    const prompts = await response.json();
    PROMPTS_CONFIG = prompts;
    console.log('[Chat Outliner Background] Prompts loaded:', PROMPTS_CONFIG.length);
    return prompts;
  } catch (error) {
    console.error('[Chat Outliner Background] Failed to load prompts.json:', error);
    // Fallback to default prompts
    PROMPTS_CONFIG = [{
      id: 'summary',
      title: 'AI 摘要',
      prompt: '请用中文生成这个内容的摘要，控制在200字以内，突出核心要点',
      active: true,
      category: 'summary'
    }];
    return PROMPTS_CONFIG;
  }
}

// Configuration constants
const CONFIG = {
  CONTEXT_MENU_ID: 'chat-outliner-menu',
  STORAGE_KEYS: {
    API_KEYS: 'apiKeys',
    FEATURES: 'features',
    PREFERENCES: 'preferences'
  },
  APIS: {
    GOOGLE_AI: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent',
    JINA_READER: 'https://r.jina.ai/'
  }
};

// Default configuration
const DEFAULT_CONFIG = {
  apiKeys: {
    googleAI: '',
    jinaReader: ''
  },
  features: {
    autoOutline: true,
    contextMenus: true,
    exportEnabled: true,
    summaryEnabled: true
  },
  preferences: {
    summaryLength: 'medium',
    exportFormat: 'markdown',
    outputLanguage: 'zh-CN'
  }
};

// Extension lifecycle events
chrome.runtime.onInstalled.addListener(async (details) => {
  debugLog('Extension installed/updated', details);
  console.log('[Chat Outliner Background] Extension installed/updated:', details);
  
  // Load prompts configuration
  await loadPromptsConfig();
  
  if (details.reason === 'install') {
    // First installation - setup default configuration
    await initializeDefaultConfig();
    debugLog('Default configuration initialized');
  }
  
  // Create context menus
  await createContextMenus();
  debugLog('Context menus created');
  console.log('[Chat Outliner Background] Context menus setup completed');
});

chrome.runtime.onStartup.addListener(async () => {
  debugLog('Extension startup');
  console.log('[Chat Outliner Background] Extension startup');
  await loadPromptsConfig();
  await createContextMenus();
});

// Initialize default configuration
async function initializeDefaultConfig() {
  try {
    const existingConfig = await chrome.storage.sync.get([
      CONFIG.STORAGE_KEYS.API_KEYS,
      CONFIG.STORAGE_KEYS.FEATURES,
      CONFIG.STORAGE_KEYS.PREFERENCES
    ]);
    
    const configToSet = {};
    
    if (!existingConfig[CONFIG.STORAGE_KEYS.API_KEYS]) {
      configToSet[CONFIG.STORAGE_KEYS.API_KEYS] = DEFAULT_CONFIG.apiKeys;
    }
    
    if (!existingConfig[CONFIG.STORAGE_KEYS.FEATURES]) {
      configToSet[CONFIG.STORAGE_KEYS.FEATURES] = DEFAULT_CONFIG.features;
    }
    
    if (!existingConfig[CONFIG.STORAGE_KEYS.PREFERENCES]) {
      configToSet[CONFIG.STORAGE_KEYS.PREFERENCES] = DEFAULT_CONFIG.preferences;
    }
    
    if (Object.keys(configToSet).length > 0) {
      await chrome.storage.sync.set(configToSet);
      debugLog('Saved default configuration', configToSet);
    }
  } catch (error) {
    console.error('Failed to initialize default configuration:', error);
  }
}

// Create context menus
async function createContextMenus() {
  try {
    console.log('[Chat Outliner Background] Creating context menus...');
    
    // Remove existing menus first
    await chrome.contextMenus.removeAll();
    console.log('[Chat Outliner Background] Existing menus removed');
    
    // Check if context menus are enabled - but don't fail if config doesn't exist yet
    let features = DEFAULT_CONFIG.features; // Use defaults first
    try {
      const config = await chrome.storage.sync.get([CONFIG.STORAGE_KEYS.FEATURES]);
      if (config[CONFIG.STORAGE_KEYS.FEATURES]) {
        features = config[CONFIG.STORAGE_KEYS.FEATURES];
      }
      console.log('[Chat Outliner Background] Features loaded:', features);
    } catch (configError) {
      console.log('[Chat Outliner Background] Using default features due to config error:', configError);
    }
    
    if (!features.contextMenus) {
      debugLog('Context menus disabled in settings');
      console.log('[Chat Outliner Background] Context menus disabled in settings');
      return;
    }
    
    // Create main menu
    chrome.contextMenus.create({
      id: CONFIG.CONTEXT_MENU_ID,
      title: 'Chat Outliner Tools',
      contexts: ['page']
      // Remove documentUrlPatterns to allow menu on all pages
    });
    console.log('[Chat Outliner Background] Main menu created');
    
    // Export conversation submenu (only for chat pages)
    if (features.exportEnabled) {
      chrome.contextMenus.create({
        id: 'export-conversation',
        parentId: CONFIG.CONTEXT_MENU_ID,
        title: 'Download Conversation as Markdown',
        contexts: ['page'],
        documentUrlPatterns: [
          'https://gemini.google.com/*',
          'https://chatgpt.com/*',
          'https://chat.openai.com/*'
        ]
      });
      console.log('[Chat Outliner Background] Export conversation menu created');
    }
    
    // Jina Reader submenu (for all pages)
    chrome.contextMenus.create({
      id: 'copy-page-content',
      parentId: CONFIG.CONTEXT_MENU_ID,
      title: 'Copy Page Content (via Jina Reader)',
      contexts: ['page']
    });
    console.log('[Chat Outliner Background] Copy page content menu created');
    
    // Create dynamic AI prompt submenus
    if (features.summaryEnabled && PROMPTS_CONFIG.length > 0) {
      const activePrompts = PROMPTS_CONFIG.filter(prompt => prompt.active);
      console.log('[Chat Outliner Background] Creating', activePrompts.length, 'AI prompt menus');
      
      for (const prompt of activePrompts) {
        chrome.contextMenus.create({
          id: `ai-prompt-${prompt.id}`,
          parentId: CONFIG.CONTEXT_MENU_ID,
          title: prompt.title,
          contexts: ['page']
        });
        console.log('[Chat Outliner Background] AI prompt menu created:', prompt.title);
      }
    }
    
    // Settings submenu
    chrome.contextMenus.create({
      id: 'open-settings',
      parentId: CONFIG.CONTEXT_MENU_ID,
      title: 'Settings',
      contexts: ['page']
    });
    console.log('[Chat Outliner Background] Settings menu created');
    
    debugLog('Context menus created successfully');
  } catch (error) {
    console.error('Failed to create context menus:', error);
  }
}

// Handle context menu clicks
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  debugLog('Context menu clicked', { menuItemId: info.menuItemId, pageUrl: info.pageUrl });
  console.log('[Chat Outliner Background] Context menu clicked:', info.menuItemId, 'on page:', info.pageUrl);
  
  try {
    // Handle dynamic AI prompt menus
    if (info.menuItemId.startsWith('ai-prompt-')) {
      const promptId = info.menuItemId.replace('ai-prompt-', '');
      debugLog('Handling AI prompt:', promptId);
      console.log('[Chat Outliner Background] Starting AI prompt for:', tab.url, 'with prompt:', promptId);
      await handleAIPrompt(tab, promptId);
      return;
    }
    
    switch (info.menuItemId) {
      case 'export-conversation':
        debugLog('Handling export conversation...');
        await handleExportConversation(tab);
        break;
        
      case 'copy-page-content':
        debugLog('Handling copy page content...');
        await handleCopyPageContent(tab);
        break;
        
      case 'ai-summary':
        debugLog('Handling AI summary...');
        console.log('[Chat Outliner Background] Starting AI summary for:', tab.url);
        await handleAISummary(tab);
        break;
        
      case 'open-settings':
        debugLog('Opening settings...');
        await chrome.runtime.openOptionsPage();
        break;
        
      default:
        debugLog('Unknown menu item clicked', info.menuItemId);
        console.warn('[Chat Outliner Background] Unknown menu item:', info.menuItemId);
    }
  } catch (error) {
    console.error('[Chat Outliner Background] Context menu action failed:', error);
    debugLog('Context menu action failed', error);
    // Show notification to user
    await showNotification('Error', `Failed to execute action: ${error.message}`);
  }
});

// Handle export conversation
async function handleExportConversation(tab) {
  debugLog('Handling export conversation for tab', tab.id);
  
  try {
    // Send message to content script to get conversation data
    const response = await chrome.tabs.sendMessage(tab.id, {
      action: 'exportConversation'
    });
    
    if (response && response.success) {
      // Generate markdown content
      const markdownContent = generateMarkdown(response.data);
      
      // Create download
      const filename = `conversation_${new Date().toISOString().slice(0, 10)}.md`;
      const blob = new Blob([markdownContent], { type: 'text/markdown' });
      const url = URL.createObjectURL(blob);
      
      await chrome.downloads.download({
        url: url,
        filename: filename,
        saveAs: true
      });
      
      await showNotification('Export Complete', `Conversation exported as ${filename}`);
      debugLog('Conversation exported successfully', filename);
    } else {
      throw new Error('Failed to get conversation data from content script');
    }
  } catch (error) {
    debugLog('Export conversation failed', error);
    throw error;
  }
}

// Handle copy page content via Jina Reader
async function handleCopyPageContent(tab) {
  debugLog('Handling copy page content for tab', tab.url);
  
  try {
    const jinaUrl = `${CONFIG.APIS.JINA_READER}${encodeURIComponent(tab.url)}`;
    
    const response = await fetch(jinaUrl, {
      method: 'GET',
      headers: {
        'Accept': 'text/plain'
      }
    });
    
    if (!response.ok) {
      throw new Error(`Jina Reader API failed: ${response.status}`);
    }
    
    const content = await response.text();
    
    // Copy to clipboard using scripting API
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: copyTextToClipboard,
      args: [content]
    });
    
    await showNotification('Content Copied', 'Page content copied to clipboard via Jina Reader');
    debugLog('Page content copied successfully');
  } catch (error) {
    debugLog('Copy page content failed', error);
    throw error;
  }
}

// Handle AI prompt (new dynamic function)
async function handleAIPrompt(tab, promptId) {
  console.log('[Chat Outliner Background] handleAIPrompt called for:', tab.url, 'with prompt:', promptId);
  
  try {
    // Find the prompt configuration
    const promptConfig = PROMPTS_CONFIG.find(p => p.id === promptId);
    if (!promptConfig) {
      throw new Error(`Prompt configuration not found: ${promptId}`);
    }
    
    console.log('[Chat Outliner Background] Using prompt:', promptConfig.title);
    
    // Get API key
    console.log('[Chat Outliner Background] Getting API key...');
    const config = await chrome.storage.sync.get([CONFIG.STORAGE_KEYS.API_KEYS]);
    const apiKeys = config[CONFIG.STORAGE_KEYS.API_KEYS];
    
    if (!apiKeys || !apiKeys.googleAI) {
      const errorMsg = 'Google AI API key not configured. Please set it in Settings.';
      console.error('[Chat Outliner Background]', errorMsg);
      throw new Error(errorMsg);
    }
    
    console.log('[Chat Outliner Background] API key found, proceeding...');
    
    // Get page content via Jina Reader
    const jinaUrl = `${CONFIG.APIS.JINA_READER}${encodeURIComponent(tab.url)}`;
    console.log('[Chat Outliner Background] Fetching page content from Jina:', jinaUrl);
    
    const jinaResponse = await fetch(jinaUrl, {
      method: 'GET',
      headers: {
        'Accept': 'text/plain'
      }
    });
    
    console.log('[Chat Outliner Background] Jina response status:', jinaResponse.status);
    
    if (!jinaResponse.ok) {
      const errorMsg = `Failed to fetch page content: ${jinaResponse.status}`;
      console.error('[Chat Outliner Background]', errorMsg);
      throw new Error(errorMsg);
    }
    
    const pageContent = await jinaResponse.text();
    console.log('[Chat Outliner Background] Page content length:', pageContent.length);
    
    // Generate AI response using custom prompt
    console.log('[Chat Outliner Background] Calling AI with custom prompt...');
    const aiResponse = await generateAIResponse(pageContent, promptConfig.prompt, apiKeys.googleAI);
    console.log('[Chat Outliner Background] AI response generated, length:', aiResponse.length);
    
    // Copy to clipboard
    console.log('[Chat Outliner Background] Copying to clipboard...');
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: copyTextToClipboard,
        args: [aiResponse]
      });
      console.log('[Chat Outliner Background] Clipboard copy successful');
    } catch (clipboardError) {
      console.error('[Chat Outliner Background] Clipboard copy failed:', clipboardError);
      throw new Error('Failed to copy to clipboard. Please try again.');
    }
    
    await showNotification(promptConfig.title, 'AI response copied to clipboard');
    console.log('[Chat Outliner Background] AI prompt process completed successfully');
    
  } catch (error) {
    console.error('[Chat Outliner Background] AI prompt failed:', error);
    throw error;
  }
}

// Handle AI summary (legacy function, kept for backward compatibility)
async function handleAISummary(tab) {
  debugLog('Handling AI summary for tab', tab.url);
  console.log('[Chat Outliner Background] handleAISummary called for:', tab.url);
  
  try {
    // Get API key
    console.log('[Chat Outliner Background] Getting API key...');
    const config = await chrome.storage.sync.get([CONFIG.STORAGE_KEYS.API_KEYS]);
    const apiKeys = config[CONFIG.STORAGE_KEYS.API_KEYS];
    console.log('[Chat Outliner Background] API keys config:', apiKeys ? 'found' : 'not found');
    
    if (!apiKeys || !apiKeys.googleAI) {
      const errorMsg = 'Google AI API key not configured. Please set it in Settings.';
      console.error('[Chat Outliner Background]', errorMsg);
      throw new Error(errorMsg);
    }
    
    console.log('[Chat Outliner Background] API key found, proceeding...');
    
    // First get page content via Jina Reader
    const jinaUrl = `${CONFIG.APIS.JINA_READER}${encodeURIComponent(tab.url)}`;
    console.log('[Chat Outliner Background] Fetching page content from Jina:', jinaUrl);
    
    const jinaResponse = await fetch(jinaUrl, {
      method: 'GET',
      headers: {
        'Accept': 'text/plain'
      }
    });
    
    console.log('[Chat Outliner Background] Jina response status:', jinaResponse.status);
    
    if (!jinaResponse.ok) {
      const errorMsg = `Failed to fetch page content: ${jinaResponse.status}`;
      console.error('[Chat Outliner Background]', errorMsg);
      throw new Error(errorMsg);
    }
    
    const pageContent = await jinaResponse.text();
    console.log('[Chat Outliner Background] Page content length:', pageContent.length);
    
    // Get preferences for summary length
    const prefConfig = await chrome.storage.sync.get([CONFIG.STORAGE_KEYS.PREFERENCES]);
    const preferences = prefConfig[CONFIG.STORAGE_KEYS.PREFERENCES] || DEFAULT_CONFIG.preferences;
    console.log('[Chat Outliner Background] Summary preferences:', preferences);
    
    // Generate AI summary
    console.log('[Chat Outliner Background] Calling AI to generate summary...');
    const summary = await generateAISummary(pageContent, preferences.summaryLength, apiKeys.googleAI);
    console.log('[Chat Outliner Background] AI summary generated, length:', summary.length);
    
    // Copy to clipboard using scripting API
    console.log('[Chat Outliner Background] Copying to clipboard...');
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: copyTextToClipboard,
        args: [summary]
      });
      console.log('[Chat Outliner Background] Clipboard copy successful');
    } catch (clipboardError) {
      console.error('[Chat Outliner Background] Clipboard copy failed:', clipboardError);
      throw new Error('Failed to copy to clipboard. Please try again.');
    }
    
    await showNotification('AI Summary Ready', 'AI summary copied to clipboard');
    console.log('[Chat Outliner Background] AI summary process completed successfully');
    debugLog('AI summary generated and copied successfully');
  } catch (error) {
    debugLog('AI summary failed', error);
    throw error;
  }
}

// Generate AI response using custom prompt
async function generateAIResponse(content, customPrompt, apiKey) {
  console.log('[Chat Outliner Background] generateAIResponse called with content length:', content.length);
  console.log('[Chat Outliner Background] Custom prompt:', customPrompt);
  
  // Limit content length to prevent API errors
  let processedContent = content;
  if (content.length > 30000) {
    processedContent = content.substring(0, 30000) + '\n\n[Content truncated due to length...]';
    console.log('[Chat Outliner Background] Content truncated from', content.length, 'to', processedContent.length);
  }
  
  const prompt = `${customPrompt}\n\nContent:\n${processedContent}`;
  console.log('[Chat Outliner Background] Final prompt prepared, length:', prompt.length);
  
  const apiUrl = `${CONFIG.APIS.GOOGLE_AI}?key=${apiKey}`;
  console.log('[Chat Outliner Background] Calling Google AI API...');
  
  const response = await fetch(apiUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      contents: [{
        parts: [{
          text: prompt
        }]
      }]
    })
  });
  
  console.log('[Chat Outliner Background] Google AI API response status:', response.status);
  
  if (!response.ok) {
    const errorText = await response.text();
    console.error('[Chat Outliner Background] Google AI API error:', response.status, errorText);
    
    // Provide more user-friendly error messages
    if (response.status === 400) {
      throw new Error('Invalid API request. Please check your API key and try again.');
    } else if (response.status === 401 || response.status === 403) {
      throw new Error('Invalid API key or insufficient permissions. Please check your Google AI API key in Settings.');
    } else if (response.status === 404) {
      throw new Error('AI model not available. The extension may need to be updated.');
    } else if (response.status === 429) {
      throw new Error('AI API rate limit exceeded. Please try again later.');
    } else {
      throw new Error(`AI service error (${response.status}). Please try again later.`);
    }
  }
  
  const data = await response.json();
  console.log('[Chat Outliner Background] Google AI API response received');
  
  if (!data.candidates || !data.candidates[0] || !data.candidates[0].content) {
    console.error('[Chat Outliner Background] Invalid AI response structure:', data);
    throw new Error('Invalid response from Google AI API');
  }
  
  const responseText = data.candidates[0].content.parts[0].text;
  console.log('[Chat Outliner Background] AI response extracted, length:', responseText.length);
  
  return responseText;
}

// Generate AI summary using Google AI (legacy function)
async function generateAISummary(content, summaryLength, apiKey) {
  console.log('[Chat Outliner Background] generateAISummary called with content length:', content.length, 'summary length:', summaryLength);
  
  const lengthPrompts = {
    short: 'Provide a concise summary in 2-3 sentences.',
    medium: 'Provide a comprehensive summary in 1-2 paragraphs.',
    long: 'Provide a detailed summary with key points and main takeaways.'
  };
  
  // Limit content length to prevent API errors (roughly 30K characters)
  let processedContent = content;
  if (content.length > 30000) {
    processedContent = content.substring(0, 30000) + '\n\n[Content truncated due to length...]';
    console.log('[Chat Outliner Background] Content truncated from', content.length, 'to', processedContent.length);
  }
  
  const prompt = `Please summarize the following content. ${lengthPrompts[summaryLength] || lengthPrompts.medium}\n\nContent:\n${processedContent}`;
  console.log('[Chat Outliner Background] AI prompt prepared, length:', prompt.length);
  
  const apiUrl = `${CONFIG.APIS.GOOGLE_AI}?key=${apiKey}`;
  console.log('[Chat Outliner Background] Calling Google AI API...');
  
  const response = await fetch(apiUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      contents: [{
        parts: [{
          text: prompt
        }]
      }]
    })
  });
  
  console.log('[Chat Outliner Background] Google AI API response status:', response.status);
  
  if (!response.ok) {
    const errorText = await response.text();
    console.error('[Chat Outliner Background] Google AI API error:', response.status, errorText);
    
    // Provide more user-friendly error messages
    if (response.status === 400) {
      throw new Error('Invalid API request. Please check your API key and try again.');
    } else if (response.status === 401 || response.status === 403) {
      throw new Error('Invalid API key or insufficient permissions. Please check your Google AI API key in Settings.');
    } else if (response.status === 404) {
      throw new Error('AI model not available. The extension may need to be updated.');
    } else if (response.status === 429) {
      throw new Error('AI API rate limit exceeded. Please try again later.');
    } else {
      throw new Error(`AI service error (${response.status}). Please try again later.`);
    }
  }
  
  const data = await response.json();
  console.log('[Chat Outliner Background] Google AI API response received');
  
  if (!data.candidates || !data.candidates[0] || !data.candidates[0].content) {
    console.error('[Chat Outliner Background] Invalid AI response structure:', data);
    throw new Error('Invalid response from Google AI API');
  }
  
  const summaryText = data.candidates[0].content.parts[0].text;
  console.log('[Chat Outliner Background] AI summary extracted, length:', summaryText.length);
  
  return summaryText;
}

// Generate markdown from conversation data
function generateMarkdown(conversationData) {
  let markdown = `# Chat Conversation Export\n\n`;
  markdown += `**Exported from:** ${conversationData.platform}\n`;
  markdown += `**Date:** ${new Date().toLocaleString()}\n`;
  markdown += `**URL:** ${conversationData.url}\n\n`;
  markdown += `---\n\n`;
  
  conversationData.messages.forEach((message, index) => {
    markdown += `## ${message.role === 'user' ? 'User' : 'Assistant'} Message ${index + 1}\n\n`;
    
    if (message.hasAttachments) {
      markdown += `*[Message includes file attachments]*\n\n`;
    }
    
    markdown += `${message.content}\n\n`;
    markdown += `---\n\n`;
  });
  
  return markdown;
}

// Show notification
async function showNotification(title, message) {
  try {
    // Try to create a system notification if permission is available
    if (chrome.notifications) {
      await chrome.notifications.create({
        type: 'basic',
        iconUrl: 'images/logo_48.png',
        title: title,
        message: message
      });
      debugLog(`Notification shown: ${title} - ${message}`);
    } else {
      // Fallback to console log
      debugLog(`Notification: ${title} - ${message}`);
    }
  } catch (error) {
    // Fallback to console log
    debugLog(`Notification: ${title} - ${message}`);
    debugLog('Failed to show notification', error);
  }
}

// Handle messages from content scripts
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  debugLog('Message received from content script', request);
  
  (async () => {
    try {
      switch (request.action) {
        case 'getConfig':
          const config = await chrome.storage.sync.get([
            CONFIG.STORAGE_KEYS.API_KEYS,
            CONFIG.STORAGE_KEYS.FEATURES,
            CONFIG.STORAGE_KEYS.PREFERENCES
          ]);
          sendResponse({ success: true, data: config });
          break;
          
        case 'updateConfig':
          await chrome.storage.sync.set(request.data);
          await createContextMenus(); // Recreate menus if settings changed
          sendResponse({ success: true });
          break;
          
        default:
          sendResponse({ success: false, error: 'Unknown action' });
      }
    } catch (error) {
      console.error('Message handler error:', error);
      sendResponse({ success: false, error: error.message });
    }
  })();
  
  return true; // Keep message channel open for async response
});

// Function to be injected into page for clipboard operations
function copyTextToClipboard(text) {
  return new Promise((resolve, reject) => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        // Use modern Clipboard API
        navigator.clipboard.writeText(text).then(() => {
          console.log('[Chat Outliner Injected] Text copied to clipboard via Clipboard API');
          resolve('success');
        }).catch((error) => {
          console.error('[Chat Outliner Injected] Clipboard API failed:', error);
          reject(error);
        });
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
        
        const successful = document.execCommand('copy');
        document.body.removeChild(textArea);
        
        if (successful) {
          console.log('[Chat Outliner Injected] Text copied to clipboard via fallback method');
          resolve('success');
        } else {
          reject(new Error('Copy command failed'));
        }
      }
    } catch (error) {
      console.error('[Chat Outliner Injected] Clipboard copy failed:', error);
      reject(error);
    }
  });
}

debugLog('Background script loaded successfully');