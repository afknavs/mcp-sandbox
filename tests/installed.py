"""Exercise the installed plugin through a fresh, model-free Codex thread."""
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from urllib.request import urlopen


def verify(cli, plugin, work, bundled):
    project = work / "Workshop with spaces"
    project.mkdir(parents=True)
    app = project / "loans-app"
    shutil.copytree(plugin / "skills/sandbox/examples/pegboard", app)
    servers = json.loads((plugin / ".mcp.json").read_text())["mcpServers"]
    server = "sandbox_windows" if os.name == "nt" and "sandbox_windows" in servers else "sandbox"
    env = dict(os.environ, SANDBOX_HOME=str(work / "registry"))
    if bundled:
        env["CODEX_MCP_NODE_PATH"] = os.environ.get("CODEX_MCP_NODE_PATH") or shutil.which("node")
        env["PATH"] = str(Path(os.environ["SystemRoot"]) / "System32") if os.name == "nt" else "/usr/bin:/bin"
        # Hosted Linux images can have /usr/bin/node too.
        if os.name != "nt":
            env["PATH"] = str(work)
        assert shutil.which("node", path=env["PATH"]) is None
    proc = subprocess.Popen([cli, "app-server"], cwd=project, env=env, encoding="utf-8",
                            stdin=subprocess.PIPE, stdout=subprocess.PIPE)
    sequence = 0

    def send(message):
        proc.stdin.write(json.dumps(message) + "\n")
        proc.stdin.flush()

    def request(method, params):
        nonlocal sequence
        sequence += 1
        send(dict(id=sequence, method=method, params=params))
        for line in proc.stdout:
            message = json.loads(line)
            if message.get("id") == sequence and "method" not in message:
                if "error" in message:
                    raise RuntimeError(message["error"]["message"])
                return message["result"]
        raise RuntimeError(f"Codex exited during {method}")

    def call(name, args):
        result = request("mcpServer/tool/call", dict(threadId=thread, server=server, tool=name, arguments=args))
        assert not result.get("isError"), result["content"][0]["text"]
        return json.loads(result["content"][0]["text"])

    opened = False
    try:
        request("initialize", {"clientInfo": {"name": "sandbox_check", "version": "1"},
                               "capabilities": {"experimentalApi": True}})
        send({"method": "initialized"})
        thread = request("thread/start", dict(cwd=str(project), ephemeral=True))["thread"]["id"]
        status = request("mcpServerStatus/list", dict(threadId=thread, serverName=server))
        entry = next(row for row in status["data"] if row["name"] == server)
        assert "sandbox_new" in entry["tools"], list(entry["tools"])
        print("Codex initialized the installed stdio server and listed", len(entry["tools"]), "tools", flush=True)
        assert "instructions" in call("sandbox_new", {})
        window = call("sandbox_open", {"folder": str(app)})
        opened = True
        assert Path(window["opened"]).samefile(app)
        rows = call("sandbox_read", {"name": "on_board", "args": {}})
        assert rows[0]["id"] == "r1"
        call("sandbox_call", {"name": "lend", "args": {"id": "r1", "person": "Sam", "due": "Mon"}})
        doc = json.loads((app / "data.json").read_text())
        assert doc["collections"]["things"][0]["person"] == "Sam"
        url = window["url"].replace("localhost", "127.0.0.1")
        with urlopen(url, timeout=5) as page:
            assert b'id="xray"' in page.read()
        with urlopen(url + "/state", timeout=5) as state:
            calls = json.load(state)["calls"]
        assert [c["tool"] for c in calls[:2]] == ["lend", "on_board"]
        assert all(c["ok"] for c in calls[:2])
        print("PASS open, read, change, saved row, HTTP window, Calls. Node off PATH:", bundled, flush=True)
    finally:
        try:
            if opened:
                call("sandbox_stop", {})
        finally:
            proc.stdin.close()
            try:
                proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                proc.terminate()
                proc.wait(timeout=10)


if __name__ == "__main__":
    # Use the native CLI, because npm's wrapper itself needs Node on PATH.
    cli = Path(sys.argv[1]).resolve()
    cache = Path(os.environ["CODEX_HOME"]) / "plugins/cache/mcp-sandbox/sandbox"
    plugin, = [p for p in cache.iterdir() if (p / ".mcp.json").is_file()]
    print("Installed Sandbox", plugin.name, flush=True)
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
        for bundled in (False, True):
            verify(str(cli), plugin, Path(tmp) / str(bundled), bundled)
