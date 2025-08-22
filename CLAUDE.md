# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a Chrome browser extension that adds a table of contents (outline) feature to both Google Gemini and ChatGPT chat conversations. The extension creates a navigable outline of user queries in long conversations to help users quickly jump to specific parts of their chat history.

## Architecture

### Core Components

- **manifest.json**: Chrome extension manifest (v3) that defines permissions, content scripts, and metadata
- **content.js**: Main content script that injects the TOC functionality into both Gemini and ChatGPT pages
- **styles.css**: CSS styles for the outline UI, including dark theme support
- **_locales/**: Internationalization files supporting 9 languages (English, German, Spanish, French, Japanese, Korean, Portuguese, Chinese Simplified, Chinese Traditional)

### Key Features

- **Multi-Platform Support**: Works on both Google Gemini and ChatGPT/OpenAI Chat
- **Platform Detection**: Automatically detects which chat platform is being used
- **Dynamic Outline Generation**: Scans user message elements and builds a clickable outline
- **Pinnable Interface**: Users can pin/unpin the outline for persistent visibility
- **Smooth Scrolling Navigation**: Clicking outline items scrolls to corresponding chat sections
- **Theme Support**: Automatic light/dark theme detection and styling
- **File Attachment Handling**: Shows attachment indicators for queries with files
- **Debug Logging**: Comprehensive console logging for development and troubleshooting
- **Immersive Mode Support**: Adapts positioning for Gemini's immersive mode

### Technical Implementation

The extension uses:
- **Platform Detection**: Automatically identifies Gemini vs ChatGPT based on hostname
- **Adaptive Selectors**: Uses different DOM selectors for each platform's message structure
- **MutationObserver**: Watches for new chat messages and updates the outline dynamically
- **Tippy.js**: Provides tooltip functionality for the pin/unpin feature
- **Content Script Injection**: Runs on both `https://gemini.google.com/*` and `https://chatgpt.com/*` / `https://chat.openai.com/*` pages
- **CSS Custom Properties**: Theme-aware styling system
- **Debug System**: Configurable console logging with `DEBUG` flag

## File Structure

```
/
├── manifest.json           # Extension configuration
├── content.js              # Main functionality (minified)
├── styles.css              # UI styling with theme support
├── _locales/               # Internationalization
│   ├── en/messages.json    # English translations
│   ├── de/messages.json    # German translations
│   └── ...                 # Other language files
├── images/                 # Extension icons and assets
├── vendor/                 # Third-party dependencies
│   ├── tippy-bundle.umd.min.js
│   ├── popper.min.js
│   └── tippy.css
└── _metadata/              # Chrome Web Store metadata
```

## Development Guidelines

### Content Script Development
- The main logic is in `content.js` (readable version with extensive debug logging)
- **Platform Support**: Currently supports Gemini and ChatGPT - when adding new platforms:
  1. Add platform detection logic in `detectPlatform()`
  2. Add selectors for the new platform in `SELECTORS` object
  3. Test extensively on the target platform
- **Debug Mode**: Set `DEBUG = true` in content.js for detailed console logging
- Test with both light and dark themes on both platforms
- Verify behavior in both normal and immersive modes (Gemini-specific)

### Styling Changes
- Use CSS custom properties defined in `:root` for theme consistency
- Test dark theme overrides under `body.dark-theme, :root[theme=dark]`
- Maintain responsive design for different screen sizes
- Follow Material Design principles to match Gemini's UI

### Internationalization
- Add new strings to all language files in `_locales/`
- Use `chrome.i18n.getMessage()` API for retrieving localized text
- Test with different languages to ensure UI layout remains functional

### Extension Permissions
- Currently has minimal permissions (no host permissions required)
- Content script runs on both Gemini and ChatGPT domains
- No background scripts or persistent storage

## Testing

Since this is a browser extension:
- Load unpacked extension in Chrome Developer Mode
- **Test on Gemini**: Navigate to `https://gemini.google.com/`
- **Test on ChatGPT**: Navigate to `https://chatgpt.com/` or `https://chat.openai.com/`
- Test outline generation with various conversation lengths on both platforms
- Verify pin/unpin functionality works consistently
- Test theme switching behavior on both platforms
- Check internationalization by changing browser language
- **Debug Testing**: Open Developer Console to view debug logs when `DEBUG = true`

### Debug Information

The extension includes comprehensive debug logging controlled by the `DEBUG` constant in `content.js`:

- **Platform Detection**: Logs which platform is detected and hostname
- **Selector Usage**: Shows which selectors are being used for each platform
- **User Query Detection**: Reports number of user queries found and text extraction
- **UI State Changes**: Logs when TOC is shown/hidden, pinned/unpinned
- **File Attachments**: Reports when file icons are detected and added
- **Mutation Events**: Logs when new messages are detected and TOC updates triggered

To enable debug mode:
1. Set `DEBUG = true` in line 5 of `content.js`
2. Reload the extension
3. Open Developer Console (F12 → Console tab)
4. Look for messages prefixed with `[Chat Outline Debug]`

## Browser Extension Development

This project follows Chrome Extension Manifest V3 specifications. Key considerations:
- Content scripts are the primary mechanism for page interaction
- No remote code execution (all code is bundled)
- Uses declarative content script injection via manifest
- Web accessible resources limited to image assets