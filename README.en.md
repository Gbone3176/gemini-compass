# Gemini Compass

[简体中文](README.md) · **English**

## Demo

![Gemini Compass demo: sample chat alongside a conversation outline and branch buttons](docs/readme-cover.png)

## Features

- **Conversation outline:** Search prompts in the current Gemini or ChatGPT chat and click to jump to them.
- **Branch from a reply:** Start a branch in a new tab without changing the original conversation. Requires the site’s native branch action and a saved chat with an identifiable reply.
- **Prompt library:** Save, search, and reuse prompts with template variables, a customizable trigger, and JSON import/export.

## How to use

1. On GitHub, click **Code → Download ZIP**, then unzip the archive.
2. Open `chrome://extensions` (Edge: `edge://extensions`), enable **Developer mode**, select **Load unpacked**, and choose the folder containing `manifest.json`.
3. Open or refresh [Gemini](https://gemini.google.com/app) or [ChatGPT](https://chatgpt.com/), then click the pig icon on the right to open the panel.
4. Type `/` in an empty message box to find a template. Press Enter to select it and fill in any variables. Prompts are inserted as drafts, not sent. The two sites share one local prompt library. Press Esc to keep the literal trigger character.

## Acknowledgments

- [Prompster](https://github.com/LucasAschenbach/prompster) inspired the prompt picker and template variables. Its JSON export format is supported.
- [GPT Master](https://gptmaster.app/) inspired in-chat navigation through its Minimap.
