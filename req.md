# Chat Outliner Extension - Requirements Analysis & Functional Design

## 1. Project Overview
基于现有的 Chrome 扩展（支持 ChatGPT 和 Gemini 对话大纲功能），扩展新的功能模块，提供配置管理、对话导出、页面内容获取和 AI 摘要等增强功能。

## 2. Requirements Analysis

### 2.1 Core Requirements (现有功能保持)
- ✅ ChatGPT 和 Gemini 对话大纲生成
- ✅ 多语言支持 (9 种语言)
- ✅ 主题适配 (明暗主题)
- ✅ 固定/取消固定界面

### 2.2 New Feature Requirements (新增需求)

#### 2.2.1 Configuration Management (配置管理)
**需求描述**: 提供统一的配置管理界面，存储用户设置和 API 密钥
- Google API Key 存储和管理
- 扩展功能开关设置
- 用户偏好设置保存

#### 2.2.2 Platform Detection & Auto Activation (平台检测与自动激活)
**需求描述**: 自动检测当前标签页是否为支持的聊天平台，自动激活大纲功能
- 自动识别 ChatGPT (chatgpt.com, chat.openai.com)
- 自动识别 Google Gemini (gemini.google.com)
- 动态注入大纲功能组件

#### 2.2.3 Context Commands (上下文命令)
**需求描述**: 提供右键菜单或快捷操作，执行特定功能

**Feature 1: Download Conversation to Markdown**
- 导出当前对话为 Markdown 格式文件
- 保持对话结构和格式
- 支持文件附件引用记录

**Feature 2: Jina Reader Integration**
- 集成 Jina Reader API 获取当前页面干净内容
- 将页面内容复制到剪贴板
- 支持多种页面类型解析

**Feature 3: AI Summary**
- 调用 Google AI API 对当前页面内容生成摘要
- 将摘要结果复制到剪贴板
- 支持自定义摘要长度和风格

## 3. Functional Design

### 3.1 Architecture Extensions

```
现有架构基础上新增:
├── background.js           # Background script for API calls
├── popup.html/popup.js     # Settings popup interface  
├── options.html/options.js # Options page for configuration
├── config.js               # Configuration management module
├── api/                    # API integration modules
│   ├── google-ai.js        # Google AI API integration
│   ├── jina-reader.js      # Jina Reader API integration
│   └── storage.js          # Chrome storage management
└── contexts/               # Context menu handlers
    ├── export.js           # Conversation export functionality
    ├── reader.js           # Page content reading
    └── summary.js          # AI summary generation
```

### 3.2 Component Specifications

#### 3.2.1 Configuration System
**Storage Schema:**
```json
{
  "apiKeys": {
    "googleAI": "encrypted_key",
    "jinaReader": "optional_key"
  },
  "features": {
    "autoOutline": true,
    "contextMenus": true,
    "exportEnabled": true,
    "summaryEnabled": true
  },
  "preferences": {
    "summaryLength": "medium",
    "exportFormat": "markdown"
  }
}
```

#### 3.2.2 Context Menu Structure
- **父菜单**: "Chat Outliner Tools"
  - Download Conversation as Markdown
  - Copy Page Content (via Jina Reader)  
  - AI Summary to Clipboard
  - Settings

#### 3.2.3 API Integration Points
1. **Google AI Gemini API**: 用于内容摘要生成
2. **Jina Reader API**: 用于页面内容提取
3. **Chrome Storage API**: 用于配置数据持久化
4. **Chrome Downloads API**: 用于文件导出

### 3.3 User Interaction Flow

#### 3.3.1 首次使用流程
1. 安装扩展后显示欢迎页面
2. 引导用户配置 Google API Key
3. 选择启用的功能模块
4. 自动检测并激活大纲功能

#### 3.3.2 日常使用流程
1. **自动模式**: 访问 ChatGPT/Gemini 时自动显示大纲
2. **导出对话**: 右键选择导出为 Markdown
3. **页面摘要**: 右键获取当前页面 AI 摘要
4. **内容提取**: 右键复制页面干净内容

## 4. Technical Implementation Plan

### 4.1 Phase 1: Core Infrastructure
- [ ] 扩展 manifest.json 权限配置
- [ ] 实现配置管理模块和存储系统
- [ ] 创建 popup 和 options 页面
- [ ] 实现 background script 基础架构

### 4.2 Phase 2: API Integration
- [ ] 集成 Google AI Gemini API
- [ ] 集成 Jina Reader API  
- [ ] 实现 API 密钥安全存储
- [ ] 错误处理和重试机制

### 4.3 Phase 3: Context Commands
- [ ] 实现对话导出功能
- [ ] 实现页面内容提取功能
- [ ] 实现 AI 摘要生成功能
- [ ] 添加右键菜单集成

### 4.4 Phase 4: Testing & Polish
- [ ] 功能完整性测试
- [ ] 不同平台兼容性测试
- [ ] 性能优化和用户体验提升
- [ ] 错误场景处理完善

## 5. Development Priority & Next Steps

### 高优先级 (立即开始)
1. **配置系统搭建** - 为所有功能提供基础支撑
2. **API 集成架构** - 建立可扩展的 API 调用框架
3. **权限和安全** - 确保 API 密钥安全存储

### 中优先级 (第二阶段)  
1. **对话导出功能** - 实用性最高的功能
2. **右键菜单集成** - 提升用户体验

### 低优先级 (最后完善)
1. **页面内容提取** - 锦上添花功能
2. **AI 摘要生成** - 高级功能，依赖 API 稳定性
