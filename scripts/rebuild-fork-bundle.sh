#!/usr/bin/env bash
# Rebuild plugins/honcho-bundled/ from plugins/honcho/ source.
#
# The fork installs from a committed, self-contained bundle rather than from
# npm, so the machines that use it need neither Bun nor `bun install` -- only
# node, which Claude Code already requires. Run this after merging upstream or
# changing src/, then commit the result.
set -euo pipefail

cd "$(dirname "$0")/.."
ROOT=$PWD

cd plugins/honcho
bun install --registry https://registry.npmjs.org
bunx tsc --noEmit
bun test
bun run scripts/build.ts
bash scripts/smoke.sh .stage

cd "$ROOT"
rm -rf plugins/honcho-bundled
cp -R plugins/honcho/.stage plugins/honcho-bundled

# Fork-only: drop the upstream version nag. It compares against the npm package
# and tells you to "update", which would replace this fork with the unpatched
# published build.
python3 - <<'PY'
import json, pathlib
h = pathlib.Path("plugins/honcho-bundled/hooks/hooks.json")
d = json.loads(h.read_text())
for entries in d["hooks"].values():
    for e in entries:
        e["hooks"] = [x for x in e["hooks"] if "check-version.sh" not in x.get("command", "")]
h.write_text(json.dumps(d, indent=2) + "\n")

p = pathlib.Path("plugins/honcho-bundled/.claude-plugin/plugin.json")
c = json.loads(p.read_text())
c["version"] = "0.3.1-fork.1"
c["description"] += " (fork: adds endpoint.headers for proxy-authenticated self-hosting)"
p.write_text(json.dumps(c, indent=2) + "\n")
PY
rm -f plugins/honcho-bundled/scripts/check-version.sh

echo "rebuilt plugins/honcho-bundled/ -- commit it"
