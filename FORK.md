# Why this fork exists

Upstream: [plastic-labs/claude-honcho](https://github.com/plastic-labs/claude-honcho).

Our Honcho is self-hosted behind Cloudflare Access. Access authenticates the
request at the edge, before Honcho ever sees it, using
`CF-Access-Client-Id` / `CF-Access-Client-Secret` headers. The upstream plugin
has no way to send them: `apiKey` authenticates to Honcho, and nothing
authenticates to what stands in front of it. So on any machine that must go
through the public hostname, every hook fails with what looks like a bad API
key.

The fix is small — the Honcho SDK already accepts `defaultHeaders` and merges
them into every request; the plugin just never passes them through. This fork
adds an `endpoint.headers` config key (and `HONCHO_HEADERS`) and wires it up.

The patch alone sits on branch `feat/endpoint-headers`, kept separate from the
fork-only commits so it stays submittable. It has **not** been sent upstream —
that is a decision for later. If it ever lands upstream, delete this fork and go
back to the marketplace build.

## What differs from upstream

`main` here is upstream `main` plus:

1. **The patch** — `plugins/honcho/src/config.ts`, plus tests, README and
   CHANGELOG. This is the only thing in the PR branch.
2. **`.claude-plugin/marketplace.json`** — the `honcho` plugin's source points
   at `./plugins/honcho-bundled` instead of the npm package, so installing from
   this marketplace gets the patched build.
3. **`plugins/honcho-bundled/`** — a committed, self-contained build of
   `plugins/honcho/`. Runs under plain node with no `node_modules`, so machines
   using this fork need neither Bun nor an install step. The upstream version
   nag is stripped from it: it compares against npm and would tell you to
   "update", which means replacing this fork with the unpatched build.

Items 2 and 3 are fork-only and must never reach the PR branch.

## Install

```bash
claude plugin marketplace add ggi3201/claude-honcho
claude plugin install honcho@claude-honcho
```

Disable the upstream copy first if it is installed, or two sets of hooks run at
once:

```bash
claude plugin disable honcho@honcho
```

Then add the headers to `~/.honcho/config.json`:

```json
{
  "endpoint": {
    "baseUrl": "https://honcho.example.com",
    "headers": {
      "CF-Access-Client-Id": "<client-id>",
      "CF-Access-Client-Secret": "<client-secret>"
    }
  }
}
```

Or keep the secret out of the file with
`export HONCHO_HEADERS='{"CF-Access-Client-Id":"...","CF-Access-Client-Secret":"..."}'`
before launching Claude Code.

Machines inside the tailnet do not need any of this — point `baseUrl` at the
Tailscale address and skip Access entirely.

## Keeping up with upstream

```bash
git remote add upstream https://github.com/plastic-labs/claude-honcho.git   # once
git fetch upstream && git merge upstream/main
bash scripts/rebuild-fork-bundle.sh
git add -A && git commit -m "chore: merge upstream, rebuild bundle"
```

The rebuild script runs the same four checks CI does (`tsc --noEmit`,
`bun test`, `build.ts`, `smoke.sh`) before staging, so a broken merge fails
there rather than at the next session start.
