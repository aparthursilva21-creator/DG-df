"""Confere a descoberta das skills pelo Codex local, sem enviar prompts."""
import json
import os
from pathlib import Path
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
SKILLS = ROOT / ".agents" / "skills"


def rpc(process, method, params, number=None):
    request = {"method": method, "params": params}
    if number is not None:
        request["id"] = number
    print(json.dumps(request), file=process.stdin, flush=True)
    if number is None:
        return
    for line in process.stdout:
        response = json.loads(line)
        if response.get("id") == number:
            if "error" in response:
                raise RuntimeError(response["error"])
            return response["result"]
    raise RuntimeError("O Codex encerrou antes de responder.")


def check():
    with tempfile.TemporaryDirectory() as home:
        process = subprocess.Popen(
            ["codex", "app-server", "--listen", "stdio://"],
            cwd=ROOT, stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True,
            env={"HOME": home, "CODEX_HOME": home, "PATH": os.environ["PATH"]},
        )
        try:
            rpc(process, "initialize", {
                "clientInfo": {"name": "dg_skill_check", "version": "1.0.0"},
                "capabilities": {"experimentalApi": True},
            }, 1)
            rpc(process, "initialized", {})
            result = rpc(process, "skills/list", {
                "cwds": [str(ROOT)], "forceReload": True,
            }, 2)["data"][0]
        finally:
            process.terminate()
            process.wait(timeout=5)

    expected = {p.parent.name: p for p in SKILLS.glob("*/SKILL.md")}
    active = {s["name"]: Path(s["path"]) for s in result["skills"]
              if s["enabled"] and s["scope"] == "repo"
              and Path(s["path"]).is_relative_to(SKILLS)}
    print(len(active), "skills habilitadas", sorted(active))
    if len(expected) != 19 or expected != active or result["errors"]:
        print("Erros", result["errors"], "Diferenças", expected.items() ^ active.items())
        raise SystemExit(1)


if __name__ == "__main__":
    check()
