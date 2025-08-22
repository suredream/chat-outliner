# Chat Outline for Gemini & ChatGPT

Author: Jun Xiong (junxiong360@gmail.com)

A Chrome browser extension that adds a navigable table of contents (outline) to your AI chat conversations, helping you quickly jump to specific parts of long discussions.

## Features

- **Multi-Platform Support**: Works seamlessly with both Google Gemini and ChatGPT
- **Smart Content Detection**: Automatically extracts meaningful titles from your messages
- **Hashtag Support**: Use `#` to create custom outline labels (e.g., "Long question here #Main Topic")
- **Pin/Unpin Interface**: Keep the outline visible or let it auto-hide
- **Smooth Navigation**: Click any outline item to scroll to that conversation point
- **Theme Adaptive**: Automatically matches light/dark themes of both platforms
- **File Attachment Icons**: Shows visual indicators for messages with attachments
- **Multi-Language Support**: Available in 9 languages

## How It Works

The extension monitors your chat conversations and creates a clickable outline based on your user messages. It uses intelligent content processing:

1. **Hashtag Labels**: If your message contains `#`, everything after the `#` becomes the outline label
   - Example: "Can you help me write a Python script for data analysis #Python Script" → Outline shows: "Python Script"

2. **Full Content**: If no `#` is present, the first 80 characters of your message are used
   - Example: "What's the best approach for machine learning?" → Outline shows: "What's the best approach for machine learning?"

3. **Smart Filtering**: Simple responses like "OK", "好", "好的" are automatically excluded from the outline

## Installation

### From Chrome Web Store
*(Coming soon)*

### Manual Installation (Developer Mode)
1. Download or clone this repository
2. Open Chrome and navigate to `chrome://extensions/`
3. Enable "Developer mode" in the top right
4. Click "Load unpacked" and select the project folder
5. The extension is now installed and ready to use

## Usage

1. **Navigate to a supported platform**:
   - Google Gemini: `https://gemini.google.com/`
   - ChatGPT: `https://chatgpt.com/` or `https://chat.openai.com/`

2. **Start a conversation** with multiple messages

3. **Access the outline**:
   - Look for the outline icon (≡) in the top-left corner of the chat
   - Hover over the icon to see the outline popup
   - Click the icon to pin/unpin the outline for persistent visibility

4. **Navigate your conversation**:
   - Click any item in the outline to scroll to that message
   - Use hashtags (`#`) in your messages to create custom outline labels

## Advanced Features

### Custom Outline Labels
Add `#` followed by your desired label anywhere in your message:

```
"I need help with a complex data visualization project using D3.js. The data comes from multiple APIs and needs to be updated in real-time. Can you provide a complete solution? #D3.js Dashboard"
```
Outline will show: **"D3.js Dashboard"**

### Pinning the Outline
- **Hover mode**: Outline appears when hovering over the icon, disappears when mouse leaves
- **Pinned mode**: Click the icon to pin the outline in place until clicked again

### File Attachments
Messages with file attachments are marked with special icons in the outline for easy identification.

## Supported Platforms

| Platform | URL Patterns | Status |
|----------|-------------|--------|
| Google Gemini | `https://gemini.google.com/*` | ✅ Full Support |
| ChatGPT | `https://chatgpt.com/*` | ✅ Full Support |
| ChatGPT (Legacy) | `https://chat.openai.com/*` | ✅ Full Support |

## Development

### Debug Mode
Enable detailed console logging by setting `DEBUG = true` in `content.js`:

```javascript
const DEBUG = true; // Set to false for production
```

Then open Developer Tools (F12) → Console to see detailed logs prefixed with `[Chat Outline Debug]`.

### Project Structure
```
/
├── manifest.json           # Chrome extension configuration
├── content.js              # Main functionality script
├── styles.css              # UI styling with theme support
├── _locales/               # Internationalization files
│   ├── en/messages.json    # English translations
│   └── .../               # Other languages (9 total)
├── images/                 # Extension icons
├── vendor/                 # Third-party dependencies
│   ├── tippy-bundle.umd.min.js
│   ├── popper.min.js
│   └── tippy.css
└── _metadata/              # Chrome Web Store metadata
```

### Adding New Platforms
1. Add platform detection in `detectPlatform()` function
2. Define selectors in `SELECTORS` object
3. Test extensively on the new platform

## Privacy

This extension:
- ✅ Runs only on specified chat websites
- ✅ Does not collect or transmit any data
- ✅ Does not require special permissions
- ✅ Works entirely locally in your browser
- ✅ Does not access your conversations outside the current tab

## Browser Compatibility

- **Chrome**: Full support (Manifest V3)
- **Edge**: Compatible (Chromium-based)
- **Firefox**: Not yet supported (different extension API)

## Contributing

Contributions are welcome! Please feel free to submit issues, feature requests, or pull requests.

## License

This project is open source. Please check the license file for details.

## Changelog

### v0.0.2
- Added ChatGPT support
- Implemented hashtag-based outline labels
- Added smart content filtering
- Enhanced debug logging
- Improved multi-platform compatibility

### v0.0.1
- Initial release with Google Gemini support
- Basic outline functionality
- Pin/unpin interface
- Theme adaptation
