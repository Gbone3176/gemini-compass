# Gemini Compass

[简体中文](README.md) · **English**

Gemini Compass is a browser extension for navigating long Gemini chats and inserting reusable prompt templates. It runs at [gemini.google.com](https://gemini.google.com/app) and does not send messages on your behalf.

![Gemini Compass demo screenshot: a sample conversation beside the extension’s conversation outline and branch buttons](docs/readme-cover.png)

## Install

1. Download this repository as a ZIP and extract it.
2. Open `chrome://extensions` in Chrome or `edge://extensions` in Edge. Turn on **Developer mode**.
3. Choose **Load unpacked**, select the folder that contains `manifest.json`, and refresh Gemini.

No build step, API key, or additional extension is required for normal use. If you already have Gemini Compass, copy the new files into your **existing extension folder**, click **Reload** on its extension card, and refresh Gemini. Do not uninstall or load a second copy if you want to retain the same local library.

## Use

- **Navigate a thread:** Click the floating pig icon and select **当前对话** (Current conversation). Search your questions and click to jump. The extension indexes turns Gemini has loaded, not all conversation history. Drag the icon to move it.
- **Branch after a reply:** Click **分支** (Branch) beside a turn. The extension opens a new tab, locates the corresponding **Gemini reply**, and invokes Gemini's native branch action. The original tab is not refreshed. If the answer or its native menu cannot be identified, the extension stops rather than branching from another turn.
- **Quick insert:** Type the trigger symbol, `/` by default, in an empty composer or on a blank line at the end of a draft. Search by keyword, use the arrow keys to pick a result, then press **Enter** to insert without sending. **Esc** in the search box closes it and inserts one literal trigger symbol at the original cursor position.
- **Template variables:** Use square brackets, e.g. `Translate [text] into [language].` A repeated variable is filled only once. Set defaults, required fields, and multiline fields in the template editor. **Tab** and **Shift+Tab** move between fields in order. **Ctrl+Enter** (macOS: **Cmd+Enter**) confirms even from a multiline field. **Esc** inside the variable form cancels without inserting the trigger.
- **Settings and backup:** **Alt+Shift+P** opens the prompt library, where you can change or disable the trigger and export/import JSON. Import merges without overwriting existing templates and accepts Prompster's keyword-to-text JSON.

The extension's on-page interface is currently in Simplified Chinese. The documentation is bilingual.

## Privacy and permissions

The extension runs only on `gemini.google.com`. Prompts and settings are stored in the current browser profile, without cloud sync. Exported JSON is unencrypted. The extension does not read cookies, call a private Gemini API, or automatically send chat messages. Branching uses Google's visible controls; the corresponding tab keeps a short-lived conversation address and reply identifier, not a copy of the message text.

## Development and testing

```bash
node --test tests/unit.cjs
npm install --no-save --package-lock=false playwright quill
npx playwright install chromium
node tests/e2e.cjs
```

The automated browser test uses a local Gemini-like fixture and Quill, not a signed-in Google account. Native branching was checked manually on the live site, and the repaired automatic branch flow was subsequently confirmed by a user. Gemini interface changes can still affect selectors.

## Acknowledgments

- [Prompster](https://github.com/LucasAschenbach/prompster) inspired the prompt picker and template variables. Gemini Compass also supports its JSON export format.
- [GPT Master](https://gptmaster.app/) and its Minimap for long ChatGPT conversations inspired the in-conversation navigation.

Gemini Compass is independently implemented and is not affiliated with either project or Google.
