// Chat Outliner Extension - Options Page Script
// Handles advanced settings and configuration management

const DEBUG = true;

// Helper function for debug logging
function debugLog(message, data = null) {
  if (DEBUG) {
    console.log(`[Chat Outliner Options] ${message}`, data || '');
  }
}

// Configuration storage keys (must match background.js and popup.js)
const CONFIG_KEYS = {
  API_KEYS: 'apiKeys',
  FEATURES: 'features',
  PREFERENCES: 'preferences'
};

// Default configuration (must match background.js)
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
    exportFormat: 'markdown'
  }
};

// DOM elements
let elements = {};

// Track unsaved changes
let hasUnsavedChanges = false;

// Initialize options page when DOM is loaded
document.addEventListener('DOMContentLoaded', async () => {
  debugLog('Options page DOM loaded, initializing...');
  
  try {
    // Get all DOM elements
    initializeElements();
    
    // Load current configuration
    await loadConfiguration();
    
    // Setup event listeners
    setupEventListeners();
    
    // Update version info
    updateVersionInfo();
    
    debugLog('Options page initialization completed');
  } catch (error) {
    console.error('Options page initialization failed:', error);
    showToast('Error', 'Failed to initialize options page', 'error');
  }
});

// Initialize DOM elements
function initializeElements() {
  elements = {
    // API Keys
    googleApiKey: document.getElementById('google-api-key'),
    jinaApiKey: document.getElementById('jina-api-key'),
    toggleVisibility: document.getElementById('toggle-visibility'),
    
    // Features
    autoOutline: document.getElementById('auto-outline'),
    contextMenus: document.getElementById('context-menus'),
    exportEnabled: document.getElementById('export-enabled'),
    summaryEnabled: document.getElementById('summary-enabled'),
    
    // Preferences
    summaryLength: document.getElementById('summary-length'),
    exportFormat: document.getElementById('export-format'),
    outputLanguage: document.getElementById('output-language'),
    
    // Actions
    resetSettings: document.getElementById('reset-settings'),
    exportSettings: document.getElementById('export-settings'),
    saveChanges: document.getElementById('save-changes'),
    discardChanges: document.getElementById('discard-changes'),
    
    // UI Elements
    saveBar: document.getElementById('save-bar'),
    loadingOverlay: document.getElementById('loading-overlay'),
    toastContainer: document.getElementById('toast-container'),
    version: document.getElementById('version'),
    lastUpdated: document.getElementById('last-updated')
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
    
    // Load API keys
    const apiKeys = result[CONFIG_KEYS.API_KEYS] || DEFAULT_CONFIG.apiKeys;
    elements.googleApiKey.value = apiKeys.googleAI || '';
    elements.jinaApiKey.value = apiKeys.jinaReader || '';
    
    // Load features
    const features = result[CONFIG_KEYS.FEATURES] || DEFAULT_CONFIG.features;
    elements.autoOutline.checked = features.autoOutline;
    elements.contextMenus.checked = features.contextMenus;
    elements.exportEnabled.checked = features.exportEnabled;
    elements.summaryEnabled.checked = features.summaryEnabled;
    
    // Load preferences
    const preferences = result[CONFIG_KEYS.PREFERENCES] || DEFAULT_CONFIG.preferences;
    elements.summaryLength.value = preferences.summaryLength;
    elements.exportFormat.value = preferences.exportFormat;
    elements.outputLanguage.value = preferences.outputLanguage || 'zh-CN';
    
    // Reset unsaved changes flag
    hasUnsavedChanges = false;
    updateSaveBar();
    
  } catch (error) {
    console.error('Failed to load configuration:', error);
    throw error;
  }
}

// Setup event listeners
function setupEventListeners() {
  debugLog('Setting up event listeners...');
  
  // API key visibility toggle
  elements.toggleVisibility.addEventListener('click', () => {
    const isPassword = elements.googleApiKey.type === 'password';
    elements.googleApiKey.type = isPassword ? 'text' : 'password';
    elements.jinaApiKey.type = isPassword ? 'text' : 'password';
    elements.toggleVisibility.textContent = isPassword ? '🙈' : '👁️';
  });
  
  // Track changes for all inputs
  const watchedElements = [
    elements.googleApiKey,
    elements.jinaApiKey,
    elements.autoOutline,
    elements.contextMenus,
    elements.exportEnabled,
    elements.summaryEnabled,
    elements.summaryLength,
    elements.exportFormat,
    elements.outputLanguage
  ];
  
  watchedElements.forEach(element => {
    const eventType = element.type === 'checkbox' ? 'change' : 'input';
    element.addEventListener(eventType, () => {
      hasUnsavedChanges = true;
      updateSaveBar();
    });
  });
  
  // Action buttons
  elements.saveChanges.addEventListener('click', saveConfiguration);
  elements.discardChanges.addEventListener('click', discardChanges);
  elements.resetSettings.addEventListener('click', resetToDefaults);
  elements.exportSettings.addEventListener('click', exportConfiguration);
  
  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey) {
      switch (e.key) {
        case 's':
          e.preventDefault();
          if (hasUnsavedChanges) saveConfiguration();
          break;
        case 'z':
          if (hasUnsavedChanges) {
            e.preventDefault();
            discardChanges();
          }
          break;
      }
    }
  });
  
  // Warn about unsaved changes before leaving
  window.addEventListener('beforeunload', (e) => {
    if (hasUnsavedChanges) {
      e.preventDefault();
      e.returnValue = 'You have unsaved changes. Are you sure you want to leave?';
    }
  });
}

// Update version information
function updateVersionInfo() {
  const manifest = chrome.runtime.getManifest();
  elements.version.textContent = manifest.version;
  elements.lastUpdated.textContent = new Date().toLocaleDateString();
}

// Save configuration
async function saveConfiguration() {
  if (!hasUnsavedChanges) return;
  
  try {
    showLoading(true);
    debugLog('Saving configuration...');
    
    // Collect current values
    const apiKeys = {
      googleAI: elements.googleApiKey.value.trim(),
      jinaReader: elements.jinaApiKey.value.trim()
    };
    
    const features = {
      autoOutline: elements.autoOutline.checked,
      contextMenus: elements.contextMenus.checked,
      exportEnabled: elements.exportEnabled.checked,
      summaryEnabled: elements.summaryEnabled.checked
    };
    
    const preferences = {
      summaryLength: elements.summaryLength.value,
      exportFormat: elements.exportFormat.value,
      outputLanguage: elements.outputLanguage.value
    };
    
    // Save to storage
    await chrome.storage.sync.set({
      [CONFIG_KEYS.API_KEYS]: apiKeys,
      [CONFIG_KEYS.FEATURES]: features,
      [CONFIG_KEYS.PREFERENCES]: preferences
    });
    
    // Notify background script
    await chrome.runtime.sendMessage({
      action: 'updateConfig',
      data: {
        [CONFIG_KEYS.API_KEYS]: apiKeys,
        [CONFIG_KEYS.FEATURES]: features,
        [CONFIG_KEYS.PREFERENCES]: preferences
      }
    });
    
    hasUnsavedChanges = false;
    updateSaveBar();
    
    showToast('Success', 'Settings saved successfully', 'success');
    debugLog('Configuration saved successfully');
    
  } catch (error) {
    console.error('Failed to save configuration:', error);
    showToast('Error', 'Failed to save settings', 'error');
  } finally {
    showLoading(false);
  }
}

// Discard changes
async function discardChanges() {
  if (!hasUnsavedChanges) return;
  
  try {
    await loadConfiguration();
    showToast('Info', 'Changes discarded', 'info');
    debugLog('Changes discarded');
  } catch (error) {
    console.error('Failed to discard changes:', error);
    showToast('Error', 'Failed to discard changes', 'error');
  }
}

// Reset to defaults
async function resetToDefaults() {
  const confirmed = confirm('This will reset all settings to their default values. Are you sure?');
  
  if (!confirmed) return;
  
  try {
    showLoading(true);
    debugLog('Resetting to defaults...');
    
    // Set default values in UI
    elements.googleApiKey.value = DEFAULT_CONFIG.apiKeys.googleAI;
    elements.jinaApiKey.value = DEFAULT_CONFIG.apiKeys.jinaReader;
    elements.autoOutline.checked = DEFAULT_CONFIG.features.autoOutline;
    elements.contextMenus.checked = DEFAULT_CONFIG.features.contextMenus;
    elements.exportEnabled.checked = DEFAULT_CONFIG.features.exportEnabled;
    elements.summaryEnabled.checked = DEFAULT_CONFIG.features.summaryEnabled;
    elements.summaryLength.value = DEFAULT_CONFIG.preferences.summaryLength;
    elements.exportFormat.value = DEFAULT_CONFIG.preferences.exportFormat;
    elements.outputLanguage.value = DEFAULT_CONFIG.preferences.outputLanguage;
    
    hasUnsavedChanges = true;
    updateSaveBar();
    
    showToast('Info', 'Settings reset to defaults (not saved yet)', 'info');
    debugLog('Settings reset to defaults');
    
  } catch (error) {
    console.error('Failed to reset settings:', error);
    showToast('Error', 'Failed to reset settings', 'error');
  } finally {
    showLoading(false);
  }
}

// Export configuration
async function exportConfiguration() {
  try {
    debugLog('Exporting configuration...');
    
    const result = await chrome.storage.sync.get([
      CONFIG_KEYS.API_KEYS,
      CONFIG_KEYS.FEATURES,
      CONFIG_KEYS.PREFERENCES
    ]);
    
    // Remove sensitive information
    const exportData = {
      ...result,
      [CONFIG_KEYS.API_KEYS]: {
        googleAI: result[CONFIG_KEYS.API_KEYS]?.googleAI ? '[CONFIGURED]' : '',
        jinaReader: result[CONFIG_KEYS.API_KEYS]?.jinaReader ? '[CONFIGURED]' : ''
      },
      exportedAt: new Date().toISOString(),
      version: chrome.runtime.getManifest().version
    };
    
    const dataStr = JSON.stringify(exportData, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = `chat-outliner-settings-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    showToast('Success', 'Settings exported successfully', 'success');
    debugLog('Configuration exported successfully');
    
  } catch (error) {
    console.error('Failed to export configuration:', error);
    showToast('Error', 'Failed to export settings', 'error');
  }
}

// Update save bar visibility
function updateSaveBar() {
  if (hasUnsavedChanges) {
    elements.saveBar.classList.add('visible');
  } else {
    elements.saveBar.classList.remove('visible');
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

// Show toast notification
function showToast(title, message, type = 'info') {
  debugLog(`Toast: ${title} - ${message} (${type})`);
  
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  
  const icon = getToastIcon(type);
  toast.innerHTML = `
    <div class="toast-content">
      <span class="toast-icon">${icon}</span>
      <div class="toast-text">
        <strong>${title}</strong>
        <p>${message}</p>
      </div>
      <button class="toast-close">&times;</button>
    </div>
  `;
  
  // Close button functionality
  const closeBtn = toast.querySelector('.toast-close');
  closeBtn.addEventListener('click', () => {
    toast.classList.add('toast-closing');
    setTimeout(() => {
      if (toast.parentNode) {
        elements.toastContainer.removeChild(toast);
      }
    }, 300);
  });
  
  // Add to container
  elements.toastContainer.appendChild(toast);
  
  // Auto remove after 5 seconds
  setTimeout(() => {
    if (toast.parentNode) {
      toast.classList.add('toast-closing');
      setTimeout(() => {
        if (toast.parentNode) {
          elements.toastContainer.removeChild(toast);
        }
      }, 300);
    }
  }, 5000);
}

// Get toast icon based on type
function getToastIcon(type) {
  switch (type) {
    case 'success': return '✅';
    case 'error': return '❌';
    case 'warning': return '⚠️';
    case 'info': return 'ℹ️';
    default: return 'ℹ️';
  }
}

debugLog('Options script loaded');