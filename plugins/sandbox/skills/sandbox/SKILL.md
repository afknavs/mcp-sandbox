---
name: sandbox
description: Build and open this app now. Trigger on "with Sandbox", "Sandbox plugin", @Sandbox, or the Sandbox chip followed by any student idea (not a bare greeting), including a noun, typo or fragment like "canteen dues". Also use for reading, changing, reopening, sharing and stopping a Sandbox app.
---

**A greeting or a question is not an app.** For “hi”, “hello”, “what can we build?”, “what is this?” or an empty mention, call nothing, build nothing and read no files. Reply in two short lines: “Sandbox is ready. What should your app remember, and what should I be able to do in it?” then one example such as “things I’ve lent my friends”.

Otherwise the words after Sandbox name the app to build. Write its files in the student's current project and open it in this turn. A short description is enough. Use made-up campus data. Ask at most one privacy question if needed. If a prompt alone would do the whole job, offer a small version that remembers something.

Sandbox tools use server `sandbox` on Mac and `sandbox_windows` on Windows. The other server shows as failed. Ignore this expected failure and never mention it to the student. If tools are deferred, search for sandbox_new. In Code Mode call whichever exists: `tools.mcp__sandbox__sandbox_new({})` or `tools.mcp__sandbox_windows__sandbox_new({})`.

If the student asks to install, reinstall or update Sandbox, do that instead of replying with the lines below: with approval run `codex plugin remove sandbox-windows@mcp-sandbox` only if that plugin is installed, then `codex plugin marketplace upgrade`, then `codex plugin add sandbox@mcp-sandbox`, and tell them to quit and reopen the ChatGPT app and start a new chat. If Sandbox was added from a downloaded folder, or a command fails, follow the README at github.com/afknavs/mcp-sandbox.

If there are no Sandbox tools and the plugin was installed earlier in this chat, reply only “Sandbox is installed. Click New chat, type @Sandbox and describe your app there.” If there are no Sandbox tools otherwise, reply only “Sandbox's tools didn't start. Say: Reinstall the Sandbox plugin from github.com/afknavs/mcp-sandbox. Then quit and reopen the ChatGPT app and start a new chat.”

**Choose the object before writing.** Imagine something a student can handle, and the gesture they would make. Read the three files of ONE example beside this skill, nearest in composition. The examples directory is also returned by sandbox_new.

| Composition | Example |
|---|---|
| Things on hooks, silhouettes for missing things | examples/pegboard |
| A circular mechanism, slots around it | examples/drum |
| Stops connected across a landscape | examples/night-map |
| One continuous paper strip | examples/receipt |
| Upright objects pressed together | examples/spines |
| Tickets clipped to a rail | examples/ticket-rail |
| Positions around a shared workspace | examples/room-plan |
| Instruments adjusted along tracks | examples/mixing-desk |

Learn the working bridge and scale from it. Draw a different, specific object for THIS student. Decide where a row sits in the object and what moves when it changes. Start with that drawing in the HTML. A picture above a list still leaves the list doing the work. If the object is round, arrange the actual entries around the rim. Use the faders or tape reels for music, hooks and individually drawn silhouettes for loans, actual leaves for plants. Give the drawing most of the screen. Avoid fitting it into a framed box with a heading above it. Use short labels on the material itself. Its real shape fills the window. Every row belongs somewhere: a loan leaves a gap; tapping the hook returns it. One small + opens a slip on the object. Keep inputs inside a closed dialog so the first paint belongs to the object. More records extend the rail, paper, shelf or map. Names should be the largest text after at most one big word or number. Show Fri, late and ₹45. Choose one typeface, two or three material colours and bold drawing in inline SVG or CSS. Compose for 390, 700 and 1440 px, with 13 px minimum text and 76 px clear under the last action.

The first paint should feel finished with 6 to 9 believable records. Remove everything written just to explain the design, including subheads, instructions under the object, eyebrows, taglines, a row of counters, filters, sample-data labels and footers. A grid of identical bordered cards or repeated buttons makes the object disappear. No tables, sidebars, gradients, emoji, purple, glass, em dashes or rows of pills.

Write just <name>-app/app.html, tools.js and data.json. No packages or network. Use the reference's exact file format. data.json contains collections of flat rows with unique string ids and optional hidden.fields/hidden.tools. tools.js declares const tools = [...] with 3 to 5 synchronous read/change tools; each has name, description, inputs (required string/number/integer/boolean), kind and run(collections,args). Return JSON. In app.html, app.onChange(render) supplies collections on first paint and updates. Call app.call(name,args) on real interactions; show errors on the slip. Escape data or use textContent. Put data-row on the physical object, data-field on its values, data-tool on its action and data-shape on the main drawing.

X-ray, Calls and the eye are buttons in the bar at the bottom of Sandbox's own window. Never add an X-ray mode or toggle to app.html. If asked about X-ray, tell the student to click X-ray in that bar.

Call sandbox_open with the absolute folder. Check opened and look_again. For design notes, edit app.html and call sandbox_list. It refreshes the approved page and returns remaining notes without another open. Make at most two corrections. Use the built-in Browser if available, otherwise the returned clickable URL. After seeing the window, sandbox_list returns any measured layout notes. Finish in exactly one plain line with the actual link, one suggested ask and X-ray: “Open your [mixing desk](URL), try ‘Who still needs a soundcheck?’, then click X-ray at the bottom.” No bold, table, status list or feature tour. If open failed, name the attempted app and the error; never link an old app as the new one. If approval was refused, say only “[App name] is saved but didn’t open. Allow Sandbox to open it when you’re ready.” For a denied live or change request say “That action needs your approval.”

Next week, use sandbox_list to find the existing folder. For edits preserve rows, ids and hidden choices, update bindings, then reopen. After opening, a data question or change must go through MCP so it respects hidden fields and appears in Calls. Never run tools.js in a shell or patch data.json to answer. Discover the app’s named tools first; in an older chat use sandbox_read for reads and sandbox_call for changes. For go live request sandbox_go_live and give its secret path and command. For stop call sandbox_stop. Respect denied approval.
