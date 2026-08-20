# Timestamp Tool

[![Chrome Extension](https://img.shields.io/badge/Chrome-Manifest%20V3-4285F4?logo=googlechrome&logoColor=white)](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

一款轻量、离线、零依赖的 Chrome Unix 时间戳转换与时间计算工具。

## 功能特性

这是一个使用 Chrome Extension Manifest V3、HTML、CSS 和原生 JavaScript 编写的离线时间戳工具，不依赖第三方框架，也不申请任何浏览器权限。

- 当前日期时间、秒级时间戳和毫秒级时间戳每秒更新
- Unix 秒/毫秒时间戳自动识别并转为所选时区、UTC 和 ISO 8601
- 日期时间转秒级、毫秒级时间戳
- 秒级与毫秒级时间戳互转
- 今天、昨天、明天的开始和结束时间快捷计算
- 两个日期时间或时间戳之间的时间差计算
- 本地时间、UTC、UTC+8、东京、纽约、伦敦时区切换
- 复制按钮、Enter 快捷执行及友好错误提示

## 项目结构

```text
timestamp-tool/
├── LICENSE
├── .gitignore
├── manifest.json
├── popup.html
├── popup.css
├── popup.js
├── README.md
└── icons/
    ├── icon.svg
    ├── icon16.png
    ├── icon32.png
    ├── icon48.png
    └── icon128.png
```

## 技术栈

- Chrome Extension Manifest V3
- HTML5
- CSS3
- 原生 JavaScript

项目无构建步骤、无运行时依赖，下载后即可作为已解压扩展加载。

## 核心文件

- `manifest.json`：Manifest V3 配置，仅声明 Popup 和图标，不申请权限。
- `popup.html`：完整三 Tab 语义化页面结构。
- `popup.css`：408px 现代开发者工具风格、自适应窄窗口且无横向滚动。
- `popup.js`：时间解析、格式化、时区换算、复制及全部交互逻辑。

## 图标说明

`icons/` 中已包含 Chrome 所需的 16、32、48、128 像素 PNG 图标。`icon.svg` 是可继续编辑的矢量源文件；Manifest 实际引用 PNG 文件。

## 安装与使用

1. 在 Chrome 地址栏打开 `chrome://extensions/`。
2. 开启右上角的“开发者模式”。
3. 点击“加载已解压的扩展程序”。
4. 选择本项目根目录。
5. 点击工具栏中的扩展图标即可使用。

更新代码后，在扩展管理页点击本插件的“重新加载”按钮即可。

## 功能测试

1. **当前时间**：打开“当前时间”Tab，确认日期时间和两个时间戳每秒变化。
2. **秒级时间戳**：在“时间戳 → 日期时间”输入 `1787201538`，应识别为秒级。
3. **毫秒级时间戳**：输入 `1787201538000`，应识别为毫秒级，且与上一项表示同一时刻。
4. **日期转时间戳**：选择 `UTC+8 / 上海`，输入 `2026-08-20 15:32:18`，应得到秒级 `1787211138` 和毫秒级 `1787211138000`。
5. **单位转换**：输入 `1787201538`，应得到 `1787201538000`；反向输入应得到原秒值。
6. **复制功能**：点击任一“复制”按钮，按钮应短暂显示“已复制”，剪贴板内容应与结果一致。
7. **非法输入**：输入 `abc`、小数或超出 JavaScript Date 范围的值，应显示友好错误，不出现 `Invalid Date` 或 `NaN`。
8. **时间差**：开始时间输入 `2026-08-20 09:00:00`，结束时间输入 `2026-08-22 12:21:15`，应得到 `2天 3小时 21分钟 15秒`、总秒数 `184875`、总毫秒 `184875000`。
9. **快捷时间**：切换时区后点击今天/昨天/明天按钮，确认结果日期和边界时刻随所选时区变化。

所有计算均在本地完成，不会向网络发送输入内容。

## 隐私与权限

扩展不申请 `tabs`、`history`、`cookies`、`webRequest` 等权限，也不会收集或上传任何数据。剪贴板写入仅在用户点击“复制”按钮时触发。

## 开发

直接编辑 `popup.html`、`popup.css` 或 `popup.js`，然后在 `chrome://extensions/` 中点击扩展的“重新加载”按钮即可查看修改。

语法检查：

```bash
node --check popup.js
python3 -m json.tool manifest.json
```

## License

本项目采用 [MIT License](LICENSE) 开源。
