# Installation help for Codex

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

**Update only when the student asks.** For a downloaded-folder install, download it again first using the steps under **No Git?**. If the old Windows copy is installed, first run `codex plugin remove sandbox-windows@mcp-sandbox`. Then run these commands in order, and quit and reopen the ChatGPT app.

```sh
codex plugin marketplace upgrade
codex plugin add sandbox@mcp-sandbox
```
