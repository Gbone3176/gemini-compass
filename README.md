# Gemini Compass

**简体中文** · [English](README.en.md)

## 应用展示

![Gemini Compass 演示：左侧是示例对话，右侧是对话目录和分支按钮](docs/readme-cover.png)

## 本次更新 · 0.3.3

- **支持 ChatGPT 和 Gemini**：两站共用当前浏览器的提示词库。ChatGPT 在同一标签页切换会话时，目录会自动更新。
- **长对话滚动不丢目录**：ChatGPT 保留已见的提问和已识别回答的「分支」按钮；跳转时按需加载，分支在新标签页从指定回答开始，不改原对话。
- **内置 169 条默认提示词**：包含论文阅读、研究构思、写作和编程模板。空提示词库首次使用时自动载入；升级时有自存提示词则不动。要添加默认库，在「提示词」里点击「载入默认提示词」，不会覆盖已有条目。

## 功能说明

- **对话目录**：搜索当前 Gemini 或 ChatGPT 对话中的提问，点击即可跳转。
- **回答分支**：在指定回答旁点击「分支」，在新标签页继续，保留原对话。依赖网站原生分支功能，仅在能定位到该回答的已保存会话中可用。
- **提示词库**：保存、搜索和复用提示词，支持模板变量、可自定义的触发符号和 JSON 导入导出。

## 使用方式

1. 在 GitHub 点击 **Code → Download ZIP** 并解压。
2. 打开 `chrome://extensions`（Edge：`edge://extensions`），启用「开发者模式」，点击「加载已解压的扩展程序」，选择包含 `manifest.json` 的文件夹。
3. 打开或刷新 [Gemini](https://gemini.google.com/app) 或 [ChatGPT](https://chatgpt.com/)，点击右侧的小猪图标打开面板。
4. 在空输入框键入 `/`，搜索模板后按 Enter 插入；有变量时先填写，不会自动发送。两个网站共用当前浏览器的提示词库。按 Esc 可保留原符号。

**已有用户升级**：把新 ZIP 解压到原扩展目录并覆盖文件，在扩展管理页点「重新加载」，确认版本为 `0.3.3`，再刷新 Gemini 或 ChatGPT。无需卸载或重新选文件夹，原有提示词仍留在当前浏览器。

## 致谢

- [Prompster](https://github.com/LucasAschenbach/prompster)：提示词搜索、模板变量和 JSON 导入格式的参考。
- [GPT Master](https://gptmaster.app/)：Minimap 启发了对话内跳转。
- [Awesome ChatGPT Prompts（prompts.chat）](https://github.com/f/prompts.chat)：部分内置英文提示词来自该社区，按 [CC0](https://github.com/f/prompts.chat/blob/main/LICENSE) 发布。
