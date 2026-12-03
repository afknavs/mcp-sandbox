"""Pack the three files of a newly made workshop demo. Requires only Python 3."""
import html
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent


def script_data(value):
    return json.dumps(value, ensure_ascii=True).replace("<", "\\u003c")


def build(folder):
    data = json.loads((folder / "data.json").read_text(encoding="utf-8"))
    tools = (folder / "tools.js").read_text(encoding="utf-8")
    view = (folder / "app.html").read_text(encoding="utf-8")
    bridge = (HERE.parents[2] / "window/bridge.js").read_text(encoding="utf-8")
    controller = (HERE / "preview.js").read_text(encoding="utf-8")
    template = (HERE / "panel.html").read_text(encoding="utf-8")
    # Child documents have opaque origins. Only the generated demo travels with the file.
    panel = template + '<script id="demo" type="application/json">' + script_data(
        dict(data=data, tools=tools, view=view, bridge=bridge)
    ) + '</script><script>' + controller + '</script>'
    policy = ("default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; "
              "img-src data:; font-src data:; frame-src 'self' about:; worker-src blob:; "
              "connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'")
    page = ('<!doctype html><html lang="en"><meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width,initial-scale=1">'
            '<meta http-equiv="Content-Security-Policy" content="' + policy + '">'
            '<title>Sandbox preview</title><style>body{margin:0}iframe{width:100%;height:100dvh;border:0;display:block}</style>'
            '<iframe title="Sandbox preview" sandbox="allow-scripts" srcdoc="' + html.escape(panel, quote=True) + '"></iframe></html>')
    (folder / "preview.html").write_text(page, encoding="utf-8")


if __name__ == "__main__":
    build(Path(sys.argv[1]))
