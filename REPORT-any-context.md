# Sandbox for the 2 pm workshop · 4 December 2026

**Yes, I’d merge 0.4.0 before class.** The released 0.3.0 and the 0.4.0 candidate both passed on Windows, macOS and Ubuntu. The reason to merge is the fallback. A student who can’t open the live app can still build one and see what its tools can read. On current main, students need the explicit fallback prompt. [Released-version checks](https://github.com/afknavs/mcp-sandbox/actions/runs/47178038067) · [Final 0.4.0 checks](https://github.com/afknavs/mcp-sandbox/actions/runs/47179804367)

## What to put on screen

**Install in desktop Codex** — paste `Add the Sandbox plugin from github.com/afknavs/mcp-sandbox` and approve. Start a new chat, type `@`, select **Sandbox**, and paste `Build me a notes app my AI can use. Let me add and pin campus notes.` Allow it to open. Skip the separate hello. For the first change, name a note you can see.

**No Codex? Paste this into ChatGPT.**

```text
Build a notes app as one self-contained preview.html with made-up campus notes. Let me add and pin a note. Include an X-ray button showing the fields and tools a simulated AI can use. Let me hide a field, try a read, then approve a simulated pin. Show the result. Keep it phone-friendly and offline. Show it in canvas/preview if available, otherwise give me the downloadable HTML or the complete code.
```

**Projector version** — `Build a phone-friendly notes app in one offline HTML file. Add X-ray, hide a field, try a simulated read and approve a pin. Show the preview.`

**Stuck?** — `Make the offline version of my idea with fresh made-up data. Give me preview.html with X-ray, a simulated read and a change I can approve.`

**Deck and Live card** — keep install and New chat. Replace “pair up” as the only no-install route with the paste block. Replace stop/resend or reinstall advice with **Stuck?** The public workshop feed had the setup prompt, a “Pair up on one laptop” entry and no active card when checked. The deck and site are separate from this change. [Workshop feed](https://osc-cu.in/api/live)

## What worked

| Surface | Result and evidence |
|---|---|
| This Mac, released 0.3.0 | The exact install prompt finished in 48.3 s. Timed separately, the two commands took 1.02 s and 0.05 s. In a fresh desktop-bundled CLI session, tools loaded by 40.6 s, files existed by 65.2 s, the window opened by 72.7 s and a read returned six notes by 82.1 s. Automatic approval review declined the first pin because it lacked a specific note. The explicit retry pinned “Lab check-in” in 3.53 s and a read confirmed it. [Timings](evidence/mac-session.txt) · [X-ray](evidence/mac-xray.png) · [Calls](evidence/mac-calls.png) |
| Windows, macOS and Linux runners | Both versions installed from a branch into an empty Codex home without login. Codex CLI 0.173.0 itself started the manifest server, initialized MCP, listed tools, opened an app, read a row, changed it and fetched the window and call history. Each passed again with Node off PATH and an explicit runtime path. 0.4.0 also passed a raw stdio launch with the exact manifest command, args and cwd. CI tests the installed plugin and HTTP, not a desktop approval dialog. [0.3.0](https://github.com/afknavs/mcp-sandbox/actions/runs/47178038067) · [0.4.0](https://github.com/afknavs/mcp-sandbox/actions/runs/47179804367) |
| Missing tools, 0.4.0 | Given the skill in a fresh chat without the server, Codex explained the fallback at 15 s and delivered the three app files plus a standalone preview by 45 s. Offline Chromium opened the generated app, read six notes and approved a simulated pin. On the packed preview I also tested add, field hiding and a tool disappearing when its input was hidden. [390 px](evidence/preview-390.png) · [1100 px](evidence/preview-1100.png) |
| No Codex | The exact paste block produced a standalone page in a separate model session in 48 s. Offline Chromium at phone width passed add, hide, read, cancel and approve. You can download the tested example if someone needs a head start. ChatGPT web and the in-app browser both returned “The browser access host is unavailable.” Actual mobile canvas and a physical handset remain unverified. [Try the HTML](https://github.com/afknavs/mcp-sandbox/raw/refs/heads/simpler/evidence/no-codex.html) · [Phone-sized screenshot](evidence/no-codex-phone.png) |

## What cloud means here

Official docs checked **4 December 2026**. For desktop-only plugins, OpenAI says “Users can mention them only in threads that run locally.” For cloud computer access, “Local MCP servers and transports may not be available in the cloud.” A registered remote executor can be configured for stdio. I found no documented path that automatically moves this GitHub desktop install into a new hosted task. Ubuntu CI proves the server can run in a Linux environment with the CLI installed. An actual hosted Sandbox conversation remains unverified. [Desktop-only plugins](https://developers.openai.com/plugins/deploy/desktop-only) · [Local marketplaces](https://developers.openai.com/plugins/build/plugins) · [MCP environments](https://learn.chatgpt.com/docs/extend/mcp)

A cloud task with Browser Use can show its own server. “Here, `localhost` refers to the task’s cloud computer.” Students can watch via **Desktop** when offered. Cloud environments also offer private HTTP previews on supported accounts. Compatibility of that proxy with Sandbox’s strict Host and Origin checks is unverified. Use the HTML file when no same-task browser is available. [Cloud browser](https://learn.chatgpt.com/docs/browser#use-the-cloud-browser-or-computer) · [Private HTTP previews](https://learn.chatgpt.com/docs/environments/cloud-environments#preview-an-app-or-connect-over-ssh)

## What merging changes

0.4.0 declares one server. Unix starts its shell launcher and Windows starts a 1.9 MiB x64 adapter built from included Go source. CI rebuilds it and compares every byte. The final package also passed locally with the Mac desktop app’s actual bundled Node. The skill can pack a fictional app into an offline file with X-ray and simulated tools. The live server retains loopback binding, Host/Origin checks, write tokens, hidden-field filtering and approval settings. Save buttons now work in script-only frames without granting form or navigation permissions.

The first baseline Windows run hit a Python decoding error. Its one retry used UTF-8 and passed. The first candidate’s script returned an empty tool list on Ubuntu. The native-launch retry passed all three, as did the final X-ray layout. The first offline preview blocked native form submission. The corrected controls passed offline. [Windows test-reader failure](https://github.com/afknavs/mcp-sandbox/actions/runs/47177792533) · [Ubuntu launcher failure](https://github.com/afknavs/mcp-sandbox/actions/runs/47178624179) · [Launcher retry](https://github.com/afknavs/mcp-sandbox/actions/runs/47179327700)

**Limits.** The Mac test used the ChatGPT app’s bundled CLI and its automatic approval reviewer. The GUI install chip, physical Windows laptops, Windows ARM, school device restrictions and the Store package’s runtime layout remain unverified. The runner supplied a runtime path. On this Mac the default CLI profile began with six marketplaces and no Sandbox installed. I verified the same state afterward. The throwaway live window stopped. No tunnel was started.

**Merge command for Abhinav**, from a clean clone when ready. The tested product commit is `661747d`. Only the report and evidence follow it on `simpler`. Main was still `1f982e7` at handoff.

```sh
git fetch origin && git switch main && git merge --ff-only origin/simpler && git push origin main
```
