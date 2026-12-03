# Sandbox

Build a small app with made-up data, ask your AI to use it, then open **X-ray** to see which fields and tools it can use.

### ChatGPT desktop on Mac or Windows

1. Open **Codex** on your computer. Paste `Add the Sandbox plugin from github.com/afknavs/mcp-sandbox`. Approve the install.
2. Start a **new chat**. Type `@`, choose **Sandbox**, then describe your idea. Try “Build me a notes app my AI can use. Let me pin a note.”
3. Allow Sandbox to open the app. Click its link, try **X-ray**, then ask Codex to read your notes and pin a specific one. **Calls** shows what happened.

Use the eye in the live window to hide a field. Ask the same question again and compare the answers. Your app and its records stay in the project folder. Later, ask Sandbox to reopen it.

### Cloud, phone or web

If Sandbox can write files but its live tools are unavailable, it can give you **preview.html**. Download and open it, or view it in the chat’s HTML preview when available. X-ray lets you try simulated tools. Changes in this offline demo last until you reload the page.

**No Codex?** Paste this in a regular chat and change the idea if you like.

```text
Build a notes app as one self-contained preview.html with made-up campus notes. Let me add and pin a note. Include an X-ray button showing the fields and tools a simulated AI can use. Let me hide a field, try a read, then approve a simulated pin. Show the result. Keep it phone-friendly and offline. Show it in canvas/preview if available, otherwise give me the downloadable HTML or the complete code.
```

### For Codex installing this plugin

With approval, run the two commands below. Then say “Sandbox is installed. Click New chat, type @Sandbox and describe your app.” If the student already asked to build and tools are unavailable, follow the skill’s offline preview instructions.

```sh
codex plugin marketplace add afknavs/mcp-sandbox
codex plugin add sandbox@mcp-sandbox
```

If the CLI or Git is missing, use the desktop app’s bundled CLI or download the marketplace. [Installation help](docs/install.md)

### How the live app works

`app.html` draws the screen, `tools.js` defines reads and changes, and `data.json` holds rows and visibility choices. Sandbox needs Node 18+ and can use the desktop app’s bundled copy. Its server listens on loopback, checks Host and Origin and requires a token for writes. Opening, changing and sharing use the client’s approval settings. Tool code runs in a time-limited child process. The app page runs in a restricted frame. Use apps you made yourself with fictional records.

Hidden fields are filtered from Sandbox’s AI tools. The app itself can display its own rows, and project-file permissions and earlier chat messages are separate. **Go live** is optional and starts a read-only endpoint on loopback. Sharing requires a separate, deliberate setup. **@Sandbox stop** closes the local listeners and keeps your files.
