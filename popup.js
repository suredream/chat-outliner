// Chat Outliner Extension - Popup Script
// Handles the popup interface for quick settings and status display

const DEBUG = true;

// Helper function for debug logging
function debugLog(message, data = null) {
  if (DEBUG) {
    console.log(`[Chat Outliner Popup] ${message}`, data || '');
  }
}

// DOM elements
let elements = {};

// Current configuration cache
let currentConfig = null;
let currentTab = null;

// Configuration storage keys (must match background.js)
const CONFIG_KEYS = {
  API_KEYS: 'apiKeys',
  FEATURES: 'features',
  PREFERENCES: 'preferences'
};

// Initialize popup when DOM is loaded
document.addEventListener('DOMContentLoaded', async () => {
  debugLog('Popup DOM loaded, initializing...');
  
  try {
    // Get all DOM elements
    initializeElements();
    
    // Load current configuration
    await loadConfiguration();
    
    // Check if we should use smart action mode
    const shouldUseActionMode = await checkActionMode();
    
    if (shouldUseActionMode) {
      // Execute smart action instead of showing settings
      await executeSmartAction();
    } else {
      // Show settings interface
      await initializeSettingsMode();
    }
    
    debugLog('Popup initialization completed');
  } catch (error) {
    console.error('Popup initialization failed:', error);
    showNotification('Error', 'Failed to initialize popup', 'error');
  }
});

// Initialize DOM elements
function initializeElements() {
  elements = {
    // Status elements
    outlineStatus: document.getElementById('outline-status-value'),
    outlineIndicator: document.getElementById('outline-indicator'),
    
    // API Key elements
    googleApiKey: document.getElementById('google-api-key'),
    googleApiStatus: document.getElementById('google-api-status'),
    saveGoogleApi: document.getElementById('save-google-api'),
    
    // Feature toggles
    contextMenusToggle: document.getElementById('context-menus-toggle'),
    exportToggle: document.getElementById('export-toggle'),
    summaryToggle: document.getElementById('summary-toggle'),
    
    // Action buttons
    testCurrentTab: document.getElementById('test-current-tab'),
    openOptions: document.getElementById('open-options'),
    helpLink: document.getElementById('help-link'),
    
    // UI elements
    loadingOverlay: document.getElementById('loading-overlay'),
    notification: document.getElementById('notification'),
    notificationIcon: document.querySelector('.notification-icon'),
    notificationText: document.querySelector('.notification-text')
  };
  
  debugLog('DOM elements initialized');
}

// Load configuration from storage
async function loadConfiguration() {
  try {
    debugLog('Loading configuration...');
    
    const result = await chrome.storage.sync.get([
      CONFIG_KEYS.API_KEYS,
      CONFIG_KEYS.FEATURES,
      CONFIG_KEYS.PREFERENCES
    ]);
    
    debugLog('Configuration loaded', result);
    
    // Cache configuration
    currentConfig = {
      apiKeys: result[CONFIG_KEYS.API_KEYS] || {},
      features: result[CONFIG_KEYS.FEATURES] || {
        contextMenus: true,
        exportEnabled: true,
        summaryEnabled: true
      },
      preferences: result[CONFIG_KEYS.PREFERENCES] || {
        summaryLength: 'medium',
        exportFormat: 'markdown'
      }
    };
    
    // Load API keys
    if (currentConfig.apiKeys.googleAI) {
      elements.googleApiKey.value = currentConfig.apiKeys.googleAI;
      elements.googleApiStatus.textContent = 'Configured';
      elements.googleApiStatus.className = 'api-status configured';
    } else {
      elements.googleApiStatus.textContent = 'Not Set';
      elements.googleApiStatus.className = 'api-status not-set';
    }
    
    // Load feature settings
    elements.contextMenusToggle.checked = currentConfig.features.contextMenus;
    elements.exportToggle.checked = currentConfig.features.exportEnabled;
    elements.summaryToggle.checked = currentConfig.features.summaryEnabled;
    
    // Enable save button if API key is present
    elements.saveGoogleApi.disabled = !elements.googleApiKey.value.trim();
    
  } catch (error) {
    console.error('Failed to load configuration:', error);
    throw error;
  }
}

// Setup event listeners
function setupEventListeners() {
  debugLog('Setting up event listeners...');
  
  // API key input handling
  elements.googleApiKey.addEventListener('input', (e) => {
    const hasValue = e.target.value.trim().length > 0;
    elements.saveGoogleApi.disabled = !hasValue;
    
    if (!hasValue) {
      elements.googleApiStatus.textContent = 'Not Set';
      elements.googleApiStatus.className = 'api-status not-set';
    }
  });
  
  // Save API key
  elements.saveGoogleApi.addEventListener('click', async () => {
    await saveApiKey();
  });
  
  // Feature toggles
  elements.contextMenusToggle.addEventListener('change', async (e) => {
    await updateFeatureSetting('contextMenus', e.target.checked);
  });
  
  elements.exportToggle.addEventListener('change', async (e) => {
    await updateFeatureSetting('exportEnabled', e.target.checked);
  });
  
  elements.summaryToggle.addEventListener('change', async (e) => {
    await updateFeatureSetting('summaryEnabled', e.target.checked);
  });
  
  // Action buttons
  elements.testCurrentTab.addEventListener('click', async () => {
    await testCurrentTab();
  });
  
  elements.openOptions.addEventListener('click', () => {
    chrome.runtime.openOptionsPage();
    window.close();
  });
  
  elements.helpLink.addEventListener('click', (e) => {
    e.preventDefault();
    chrome.tabs.create({
      url: 'https://github.com/suredream/chat-outliner#readme'
    });
  });
  
  // Enter key for API key input
  elements.googleApiKey.addEventListener('keypress', (e) => {
    if (e.key === 'Enter' && !elements.saveGoogleApi.disabled) {
      saveApiKey();
    }
  });
}

// Save API key
async function saveApiKey() {
  const apiKey = elements.googleApiKey.value.trim();
  
  if (!apiKey) {
    showNotification('Error', 'Please enter an API key', 'error');
    return;
  }
  
  try {
    showLoading(true);
    debugLog('Saving API key...');
    
    // Get current API keys
    const result = await chrome.storage.sync.get([CONFIG_KEYS.API_KEYS]);
    const apiKeys = result[CONFIG_KEYS.API_KEYS] || {};
    
    // Update Google AI key
    apiKeys.googleAI = apiKey;
    
    // Save to storage
    await chrome.storage.sync.set({
      [CONFIG_KEYS.API_KEYS]: apiKeys
    });
    
    // Update UI
    elements.googleApiStatus.textContent = 'Configured';
    elements.googleApiStatus.className = 'api-status configured';
    elements.saveGoogleApi.disabled = true;
    
    showNotification('Success', 'API key saved successfully', 'success');
    debugLog('API key saved successfully');
    
  } catch (error) {
    console.error('Failed to save API key:', error);
    showNotification('Error', 'Failed to save API key', 'error');
  } finally {
    showLoading(false);
  }
}

// Update feature setting
async function updateFeatureSetting(feature, enabled) {
  try {
    debugLog(`Updating feature setting: ${feature} = ${enabled}`);
    
    // Get current features
    const result = await chrome.storage.sync.get([CONFIG_KEYS.FEATURES]);
    const features = result[CONFIG_KEYS.FEATURES] || {};
    
    // Update feature
    features[feature] = enabled;
    
    // Save to storage
    await chrome.storage.sync.set({
      [CONFIG_KEYS.FEATURES]: features
    });
    
    // Notify background script to update context menus
    await chrome.runtime.sendMessage({
      action: 'updateConfig',
      data: { [CONFIG_KEYS.FEATURES]: features }
    });
    
    showNotification('Success', `${feature} ${enabled ? 'enabled' : 'disabled'}`, 'success');
    debugLog(`Feature setting updated: ${feature} = ${enabled}`);
    
  } catch (error) {
    console.error('Failed to update feature setting:', error);
    showNotification('Error', 'Failed to update setting', 'error');
  }
}

// Check current tab status
async function checkCurrentTabStatus() {
  try {
    debugLog('Checking current tab status...');
    
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    const currentTab = tabs[0];
    
    if (!currentTab) {
      debugLog('No current tab found');
      return;
    }
    
    const url = currentTab.url;
    debugLog('Current tab URL:', url);
    
    // Check if current tab is supported
    const supportedDomains = [
      'gemini.google.com',
      'chatgpt.com',
      'chat.openai.com'
    ];
    
    const isSupported = supportedDomains.some(domain => url.includes(domain));
    
    if (isSupported) {
      elements.outlineStatus.textContent = 'Active';
      elements.outlineIndicator.className = 'status-indicator active';
      elements.testCurrentTab.disabled = false;
      
      // Try to communicate with content script to get more detailed status
      try {
        const response = await chrome.tabs.sendMessage(currentTab.id, {
          action: 'getStatus'
        });
        
        if (response && response.success) {
          debugLog('Content script status:', response.data);
          // Could update UI with more detailed status from content script
        }
      } catch (contentScriptError) {
        debugLog('Content script not responsive (this is normal on first load)');
      }
      
    } else {
      elements.outlineStatus.textContent = 'Not Available';
      elements.outlineIndicator.className = 'status-indicator inactive';
      elements.testCurrentTab.disabled = true;
    }
    
  } catch (error) {
    console.error('Failed to check current tab status:', error);
    elements.outlineStatus.textContent = 'Unknown';
    elements.outlineIndicator.className = 'status-indicator unknown';
  }
}

// Test current tab functionality
async function testCurrentTab() {
  try {
    debugLog('Testing current tab...');
    
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    const currentTab = tabs[0];
    
    if (!currentTab) {
      throw new Error('No current tab found');
    }
    
    showLoading(true);
    
    // Try to send a test message to content script
    const response = await chrome.tabs.sendMessage(currentTab.id, {
      action: 'test'
    });
    
    if (response && response.success) {
      showNotification('Success', 'Extension is working on this tab!', 'success');
      debugLog('Tab test successful');
    } else {
      throw new Error('Content script not responding');
    }
    
  } catch (error) {
    console.error('Tab test failed:', error);
    showNotification('Warning', 'Try refreshing the page and test again', 'warning');
  } finally {
    showLoading(false);
  }
}

// Show/hide loading overlay
function showLoading(show) {
  if (show) {
    elements.loadingOverlay.classList.remove('hidden');
  } else {
    elements.loadingOverlay.classList.add('hidden');
  }
}

// Show notification
function showNotification(title, message, type = 'info') {
  debugLog(`Notification: ${title} - ${message} (${type})`);
  
  // Update notification content
  elements.notificationIcon.textContent = getNotificationIcon(type);
  elements.notificationText.textContent = message;
  
  // Update notification class
  elements.notification.className = `notification ${type}`;
  
  // Show notification
  elements.notification.classList.remove('hidden');
  
  // Auto hide after 3 seconds
  setTimeout(() => {
    elements.notification.classList.add('hidden');
  }, 3000);
}

// Get notification icon based on type
function getNotificationIcon(type) {
  switch (type) {
    case 'success': return '✅';
    case 'error': return '❌';
    case 'warning': return '⚠️';
    default: return 'ℹ️';
  }
}

// Check if should use action mode (has API key configured)
async function checkActionMode() {
  try {
    // Must have Google AI API key configured
    const hasApiKey = currentConfig && currentConfig.apiKeys && currentConfig.apiKeys.googleAI && currentConfig.apiKeys.googleAI.trim().length > 0;
    
    if (!hasApiKey) {
      debugLog('No API key configured, showing settings mode');
      return false;
    }
    
    // Get current tab info
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    currentTab = tabs[0];
    
    if (!currentTab) {
      debugLog('No current tab found');
      return false;
    }
    
    debugLog('API key configured and tab available, using action mode', currentTab.url);
    return true;
    
  } catch (error) {
    console.error('Failed to check action mode:', error);
    return false;
  }
}

// Execute smart action based on current page
async function executeSmartAction() {
  try {
    debugLog('Executing smart action for URL:', currentTab.url);
    
    // Update popup for action mode
    document.body.classList.add('action-mode');
    hideSettingsInterface();
    showActionInterface();
    
    // Determine action based on current page
    const url = currentTab.url;
    const isChatPage = url.includes('chatgpt.com') || url.includes('chat.openai.com') || url.includes('gemini.google.com');
    
    if (isChatPage) {
      await extractAndCopyConversation();
    } else {
      await extractAndCopyPageContent();
    }
    
  } catch (error) {
    console.error('Smart action failed:', error);
    showActionError('Failed to execute action: ' + error.message);
  }
}

// Initialize settings mode (original behavior)
async function initializeSettingsMode() {
  // Setup event listeners
  setupEventListeners();
  
  // Check current tab status
  await checkCurrentTabStatus();
  
  // Show settings interface
  document.body.classList.add('settings-mode');
}

// Extract and copy conversation from chat pages
async function extractAndCopyConversation() {
  try {
    showActionProgress('Connecting to page...');
    debugLog('Extracting conversation from chat page');
    
    // First, try to ensure content script is loaded
    let response = null;
    let retryCount = 0;
    const maxRetries = 3;
    
    while (retryCount < maxRetries && !response) {
      try {
        if (retryCount > 0) {
          showActionProgress(`Retrying connection (${retryCount}/${maxRetries})...`);
          await new Promise(resolve => setTimeout(resolve, 1000)); // Wait 1 second
        }
        
        // Test content script connection first
        response = await chrome.tabs.sendMessage(currentTab.id, {
          action: 'test'
        });
        
        if (response && response.success) {
          debugLog('Content script connection successful');
          break;
        }
        
      } catch (error) {
        debugLog(`Connection attempt ${retryCount + 1} failed:`, error.message);
        retryCount++;
        
        if (retryCount >= maxRetries) {
          // Try to inject content script manually
          showActionProgress('Injecting content script...');
          await injectContentScript();
          
          // Wait a bit for injection to complete
          await new Promise(resolve => setTimeout(resolve, 1500));
          
          // Try one more time after injection
          try {
            response = await chrome.tabs.sendMessage(currentTab.id, {
              action: 'test'
            });
          } catch (injectionError) {
            throw new Error('Content script not responding. Please refresh the page and try again.');
          }
        }
      }
    }
    
    if (!response || !response.success) {
      throw new Error('Unable to connect to page content. Please refresh the page and try again.');
    }
    
    showActionProgress('Extracting conversation...');
    
    // Now get conversation data
    const conversationResponse = await chrome.tabs.sendMessage(currentTab.id, {
      action: 'exportConversation'
    });
    
    if (!conversationResponse || !conversationResponse.success) {
      throw new Error('Failed to extract conversation data');
    }
    
    const conversationData = conversationResponse.data;
    debugLog('Conversation data received:', conversationData);
    
    if (!conversationData.messages || conversationData.messages.length === 0) {
      throw new Error('No conversation messages found on this page');
    }
    
    // Format as markdown with the requested format
    const markdown = formatConversationAsMarkdown(conversationData);
    
    showActionProgress('Copying to clipboard...');
    
    // Copy to clipboard
    await copyToClipboard(markdown);
    
    showActionSuccess(`✅ Conversation copied to clipboard!\n\n${conversationData.messages.length} messages from ${conversationData.platform}`);
    debugLog('Conversation successfully copied to clipboard');
    
  } catch (error) {
    debugLog('Conversation extraction failed:', error);
    throw error;
  }
}

// Extract and copy page content using Jina Reader
async function extractAndCopyPageContent() {
  try {
    showActionProgress('Extracting page content...');
    debugLog('Extracting page content using Jina Reader for URL:', currentTab.url);
    
    const jinaUrl = `https://r.jina.ai/${encodeURIComponent(currentTab.url)}`;
    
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
    debugLog('Page content extracted, length:', content.length);
    
    showActionProgress('Copying to clipboard...');
    
    // Copy to clipboard
    await copyToClipboard(content);
    
    const wordCount = content.split(/\s+/).length;
    showActionSuccess(`✅ Page content copied to clipboard!\n\n~${wordCount} words extracted from:\n${currentTab.title}`);
    debugLog('Page content successfully copied to clipboard');
    
  } catch (error) {
    debugLog('Page content extraction failed:', error);
    throw error;
  }
}

// Format conversation data as markdown
function formatConversationAsMarkdown(conversationData) {
  let markdown = '';
  
  conversationData.messages.forEach((message, index) => {
    // Add header based on role
    if (message.role === 'user' || !message.role) {
      markdown += `# 用户输入\n\n`;
    } else {
      markdown += `# AI 回答\n\n`;
    }
    
    // Add message content
    markdown += `${message.content}\n\n`;
    
    // Add file attachment indicator if present
    if (message.hasAttachments) {
      markdown += `*[此消息包含文件附件]*\n\n`;
    }
    
    // Add separator between conversation rounds (not after the last message)
    if (index < conversationData.messages.length - 1) {
      markdown += `---\n\n`;
    }
  });
  
  return markdown;
}

// UI Functions for Action Mode
function hideSettingsInterface() {
  const settingsElements = [
    '.status-section',
    '.settings-section', 
    '.actions-section',
    '.popup-footer'
  ];
  
  settingsElements.forEach(selector => {
    const element = document.querySelector(selector);
    if (element) {
      element.style.display = 'none';
    }
  });
}

function showActionInterface() {
  // Create action interface if it doesn't exist
  let actionContainer = document.querySelector('.action-container');
  if (!actionContainer) {
    actionContainer = document.createElement('div');
    actionContainer.className = 'action-container';
    actionContainer.innerHTML = `
      <div class="action-content">
        <div class="action-status">
          <div class="action-icon">⚡</div>
          <div class="action-text">
            <div class="action-title">Processing...</div>
            <div class="action-description">Please wait...</div>
          </div>
        </div>
        <div class="action-footer">
          <button id="action-settings" class="btn-secondary btn-sm">⚙️ Settings</button>
        </div>
      </div>
    `;
    
    document.querySelector('.popup-container').appendChild(actionContainer);
    
    // Add settings button handler
    document.getElementById('action-settings').addEventListener('click', () => {
      window.location.reload(); // Reload to show settings
    });
  }
  
  actionContainer.style.display = 'block';
}

function showActionProgress(message) {
  const actionTitle = document.querySelector('.action-title');
  const actionDescription = document.querySelector('.action-description');
  const actionIcon = document.querySelector('.action-icon');
  
  if (actionTitle) actionTitle.textContent = 'Processing...';
  if (actionDescription) actionDescription.textContent = message;
  if (actionIcon) actionIcon.textContent = '⏳';
}

function showActionSuccess(message) {
  const actionTitle = document.querySelector('.action-title');
  const actionDescription = document.querySelector('.action-description');
  const actionIcon = document.querySelector('.action-icon');
  
  if (actionTitle) actionTitle.textContent = 'Success!';
  if (actionDescription) {
    actionDescription.style.whiteSpace = 'pre-line';
    actionDescription.textContent = message;
  }
  if (actionIcon) actionIcon.textContent = '✅';
  
  // Auto close after 3 seconds
  setTimeout(() => {
    window.close();
  }, 3000);
}

function showActionError(message) {
  const actionTitle = document.querySelector('.action-title');
  const actionDescription = document.querySelector('.action-description');
  const actionIcon = document.querySelector('.action-icon');
  
  if (actionTitle) actionTitle.textContent = 'Error';
  if (actionDescription) actionDescription.textContent = message;
  if (actionIcon) actionIcon.textContent = '❌';
}

// Inject content script manually if needed
async function injectContentScript() {
  try {
    debugLog('Manually injecting content script...');
    
    // Inject the content script files
    await chrome.scripting.executeScript({
      target: { tabId: currentTab.id },
      files: ['vendor/popper.min.js', 'vendor/tippy-bundle.umd.min.js', 'content.js']
    });
    
    // Inject the CSS files
    await chrome.scripting.insertCSS({
      target: { tabId: currentTab.id },
      files: ['vendor/tippy.css', 'styles.css']
    });
    
    debugLog('Content script injected successfully');
    
  } catch (error) {
    debugLog('Failed to inject content script:', error);
    throw new Error('Failed to inject content script: ' + error.message);
  }
}

// Copy text to clipboard (popup context)
async function copyToClipboard(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      // Use modern Clipboard API
      await navigator.clipboard.writeText(text);
      debugLog('Text copied to clipboard via Clipboard API');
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
      
      if (!successful) {
        throw new Error('Copy command failed');
      }
      
      debugLog('Text copied to clipboard via fallback method');
    }
  } catch (error) {
    debugLog('Failed to copy to clipboard:', error);
    
    // Final fallback - try via content script if possible
    try {
      await chrome.tabs.sendMessage(currentTab.id, {
        action: 'copyToClipboard',
        data: text
      });
      debugLog('Text copied via content script fallback');
    } catch (contentScriptError) {
      throw new Error('Failed to copy to clipboard: ' + error.message);
    }
  }
}

debugLog('Popup script loaded');