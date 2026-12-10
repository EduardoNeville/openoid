#!/usr/bin/env python3
"""Minimal MCP stdio client for the local REA server.

usage:
  mcp_client.py list
  mcp_client.py call <tool> '<json-args>'

Spawns `node rea.mjs mcp`, does the initialize handshake, prints the result.
"""
import json, subprocess, sys, os

NODE = "/home/eduardoneville/.nvm/versions/node/v24.23.0/bin/node"
REA = "/home/eduardoneville/.nvm/versions/node/v24.23.0/lib/node_modules/rea-agents/scripts/rea.mjs"


def rpc(proc, msg, want_id):
    proc.stdin.write(json.dumps(msg) + "\n")
    proc.stdin.flush()
    while True:
        line = proc.stdout.readline()
        if not line:
            raise RuntimeError("server closed stdout")
        line = line.strip()
        if not line:
            continue
        try:
            obj = json.loads(line)
        except json.JSONDecodeError:
            continue  # non-JSON noise
        if obj.get("id") == want_id:
            return obj


def main():
    cmd = sys.argv[1]
    proc = subprocess.Popen(
        [NODE, REA, "mcp"],
        stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
        text=True, bufsize=1, env={**os.environ, "PATH": os.path.dirname(NODE) + ":" + os.environ["PATH"]},
    )
    try:
        init = rpc(proc, {
            "jsonrpc": "2.0", "id": 1, "method": "initialize",
            "params": {
                "protocolVersion": "2025-06-18",
                "capabilities": {},
                "clientInfo": {"name": "rea-local", "version": "1.0.0"},
            },
        }, 1)
        if "error" in init:
            print(json.dumps(init), file=sys.stderr)
            return 1
        proc.stdin.write(json.dumps({"jsonrpc": "2.0", "method": "notifications/initialized"}) + "\n")
        proc.stdin.flush()

        if cmd == "list":
            res = rpc(proc, {"jsonrpc": "2.0", "id": 2, "method": "tools/list"}, 2)
            tools = res.get("result", {}).get("tools", [])
            print(json.dumps([{"name": t["name"], "title": t.get("title")} for t in tools], indent=1))
            return 0

        if cmd == "call":
            tool = sys.argv[2]
            args = json.loads(sys.argv[3]) if len(sys.argv) > 3 else {}
            res = rpc(proc, {
                "jsonrpc": "2.0", "id": 3, "method": "tools/call",
                "params": {"name": tool, "arguments": args},
            }, 3)
            out = res.get("result", res)
            for block in out.get("content", []):
                if block.get("type") == "text":
                    print(block["text"])
                else:
                    print(json.dumps(block))
            if out.get("isError"):
                return 1
            return 0

        print("usage: mcp_client.py list | call <tool> '<json>'", file=sys.stderr)
        return 2
    finally:
        proc.stdin.close()
        try:
            proc.wait(timeout=30)
        except subprocess.TimeoutExpired:
            proc.kill()


if __name__ == "__main__":
    sys.exit(main())
