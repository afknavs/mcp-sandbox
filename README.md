# Sandbox

Describe an app in a few words. Codex builds it on your computer, opens it beside the chat and shows you what your AI can see and do in it.

You need the ChatGPT desktop app (Mac or Windows), signed in. Open **Codex** in it.

1. **Add it.** In any Codex chat, paste: `Add the Sandbox plugin from github.com/afknavs/mcp-sandbox`. Say yes when it asks to run the install commands.
2. **Start a new chat.** Type `@`, pick **Sandbox** and describe your app: what it remembers, what your AI can do in it, one thing you'd ask. Or paste: `Use the Sandbox plugin to build and open this app on my computer: [your app]`
3. **Say yes when it asks to open the app.** It takes a minute or two. If Codex shows nothing at all after two minutes, press stop and send the same message again.

Then click around in it, ask Codex to change something, and try **X-ray**. Use made-up data.

## For Codex

When a student says “Add the Sandbox plugin from github.com/afknavs/mcp-sandbox”, ask for approval and run these commands on both Mac and Windows.

```sh
codex plugin marketplace add afknavs/mcp-sandbox
codex plugin add sandbox@mcp-sandbox
```

After installation, tell the student exactly: “Sandbox is installed. Click New chat, type @Sandbox and describe your app.” Do not try to use Sandbox in the install chat. Its tools load only in a new chat.

Sandbox declares two servers, so it is expected that `sandbox_windows` shows as failed on a Mac and `sandbox` shows as failed on Windows.

If the first command says Git is missing, use **No Git?** below. If the terminal cannot find `codex`, run the same commands with the desktop app’s bundled CLI.

- **Mac**. Replace `codex` with `"/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex"`.
- **Windows PowerShell**. Find `codex.exe` inside the installed desktop package, then use `& $cli.FullName` in place of `codex` in both commands. The Store install folder includes the version and architecture. This lookup uses the installed package location. [Windows package documentation](https://learn.chatgpt.com/docs/enterprise/windows-deployment)

```powershell
$cli = Get-AppxPackage -Name OpenAI.* | ForEach-Object {
  Get-ChildItem -LiteralPath $_.InstallLocation -Recurse -File -Filter codex.exe -ErrorAction SilentlyContinue
} | Select-Object -First 1
```

**No Git?** The first command needs it. On a Mac, check `xcode-select -p` first; if that fails, skip Git, because running it only pops up a large installer. Download the files instead and add that folder. Keep the folder afterwards.

```sh
mkdir -p ~/mcp-sandbox && curl -fL https://github.com/afknavs/mcp-sandbox/archive/refs/heads/main.tar.gz | tar -xz -C ~/mcp-sandbox --strip-components 1
codex plugin marketplace add ~/mcp-sandbox
codex plugin add sandbox@mcp-sandbox
```

```powershell
Invoke-WebRequest https://github.com/afknavs/mcp-sandbox/archive/refs/heads/main.zip -OutFile "$env:TEMP\mcp-sandbox.zip"
Expand-Archive "$env:TEMP\mcp-sandbox.zip" "$env:USERPROFILE\mcp-sandbox" -Force
codex plugin marketplace add "$env:USERPROFILE\mcp-sandbox\mcp-sandbox-main"
codex plugin add sandbox@mcp-sandbox
```

If neither works, the student can open the downloaded folder (on Windows, `mcp-sandbox-main` inside it) as a project in Codex, restart the desktop app, then choose **Plugins**, the **Sandbox** marketplace and **+**. [Local marketplaces](https://developers.openai.com/plugins/build/plugins) · [Desktop plugin controls](https://learn.chatgpt.com/docs/plugins)

**Reinstall or update** (also when the student says Sandbox's tools didn't start). For a downloaded-folder install, download it again first using the steps under **No Git?**. If the old Windows copy is installed, first run `codex plugin remove sandbox-windows@mcp-sandbox`. Then run these commands in order, and quit and reopen the ChatGPT app.

```sh
codex plugin marketplace upgrade
codex plugin add sandbox@mcp-sandbox
```

## Your app

Codex makes a folder ending in `-app` in your project. Keep its three files together. The local window normally opens at `http://localhost:4040`. If that port is busy, use the address Sandbox gives you. When the desktop Browser tool is available, Codex can open it beside the chat. You can always click the returned link. [Built-in browser](https://learn.chatgpt.com/docs/browser)

Click the app to make a change. Ask Codex for the same change and watch for its mark. **X-ray** shows the fields and tools the AI can use. Drag the divider or use the arrow keys. Use an eye to hide a field or tool. The eye in the dock restores hidden entries. Hiding works on Sandbox's tools only: it can't take back what is already in the chat, and the same detail typed into another field stays visible. **Calls** shows the latest inputs and results. **H** gives you just the app. Tap the little handle to bring the dock back.

Try “change the colour”, “add a field”, “open my other app”, or “stop”. Your rows and hidden choices travel with `data.json`. The next chat can list your apps. If you move a folder, give Codex its new location. Chats on the same computer share the currently open app. Opening another folder ends its predecessor’s live session.

## Three files

- **app.html** draws the app. `app.data` holds the current collections. `app.onChange(render)` calls your function immediately, then again when data changes. It returns an unsubscribe function. `await app.call(name, args)` runs a tool for the person at the window. Mark objects with `data-row`, values with `data-field`, and controls with `data-tool`.
- **tools.js** declares `const tools = [...]`. Each entry has a unique name, one-line description, required typed inputs, `kind: "read"` or `"change"`, and a synchronous `run(collections, args)` function returning JSON. Input types are string, number, integer and boolean. Change tools edit the supplied collections. The server checks and atomically saves the result.
- **data.json** contains `collections` (named arrays of flat rows, each with a unique string id) and optional `hidden.fields` and `hidden.tools` arrays. Field visibility applies across collections. A tool requiring a hidden field also drops from the AI’s tool list. The student can still use it.

## On this computer

Use Sandbox for apps you made yourself, with made-up data. Tool functions run in a separate Node process with a JavaScript heap limit, a time limit and a JavaScript context without filesystem, module loading or network APIs. A Node VM is designed for trusted code. The page runs in an opaque, script-only frame under a restrictive content policy. Opening an app grants its HTML access to its own rows, including fields hidden from AI tools. The eye controls what the MCP server shares. Codex’s separate project-file permissions and text already in a chat are outside that boundary.

A local process serves the window and serializes calls from every chat. It listens on IPv4 loopback, checks Host and Origin and requires a token for writes. Its per-user cache remembers folder paths and the last port. The newest 60 calls stay in memory. Hiding something masks existing call details, including text previously composed from visible values.

Opening an app, sharing it and changing its data each request approval. Listing apps and reading rows run directly. Once the app is open, Codex can correct its HTML and check the page with `sandbox_list`. The client’s own approval settings apply. Codex CLI 0.170 keeps the tool list it received when a thread opened. In the first chat the skill uses `sandbox_read` for reads and `sandbox_call` for changes. Sandbox rejects a changing tool passed to `sandbox_read`. A fresh chat gets each app tool by name, with its own typed inputs and approval hint. Changes to visibility take effect on the server immediately, even when an older chat still displays a previous name. [MCP approvals](https://learn.chatgpt.com/docs/extend/mcp)

## Go live

Ask **@Sandbox go live** to start a read-only MCP endpoint on loopback port 4041. Sandbox returns a new secret path and the command `tailscale funnel 4041`. Run that command yourself only if you want to share the app. Append the secret path, including its final `/mcp`, to your HTTPS Funnel address. Anyone with the full address can use the visible read tools. Starting live again rotates the path. **@Sandbox stop** closes both local listeners. The app files remain in your project.

MIT licensed. No package install or build step. Codex can use its bundled Node runtime, or Node.js 18 or newer from PATH. The local window and tools work offline after installation. Codex itself needs its usual connection.
