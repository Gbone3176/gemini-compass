# Gemini Compass

**简体中文** · [English](README.en.md)

## 应用展示

![Gemini Compass 演示：左侧是示例对话，右侧是对话目录和分支按钮](docs/readme-cover.png)

## 功能说明

- **对话目录**：搜索当前 Gemini 或 ChatGPT 对话中的提问，点击即可跳转。
- **回答分支**：在指定回答旁点击「分支」，在新标签页继续，保留原对话。依赖网站原生分支功能，仅在能定位到该回答的已保存会话中可用。
- **提示词库**：保存、搜索和复用提示词，支持模板变量、可自定义的触发符号和 JSON 导入导出。

## 使用方式

1. 在 GitHub 点击 **Code → Download ZIP** 并解压。
2. 打开 `chrome://extensions`（Edge：`edge://extensions`），启用「开发者模式」，点击「加载已解压的扩展程序」，选择包含 `manifest.json` 的文件夹。
3. 打开或刷新 [Gemini](https://gemini.google.com/app) 或 [ChatGPT](https://chatgpt.com/)，点击右侧的小猪图标打开面板。
4. 在空输入框键入 `/`，搜索模板后按 Enter 插入；有变量时先填写，不会自动发送。两个网站共用当前浏览器的提示词库。按 Esc 可保留原符号。

## 致谢

- [Prompster](https://github.com/LucasAschenbach/prompster)：提示词搜索、模板变量和 JSON 导入格式的参考。
- [GPT Master](https://gptmaster.app/)：Minimap 启发了对话内跳转。
