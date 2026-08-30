#!/usr/bin/env bun
// @bun
import {
  isHarnessInjected,
  isTerseReply
} from "../chunk-db8kd254.js";
import"../chunk-49wja30f.js";
import"../chunk-1b3rj144.js";
import {
  require_dist
} from "../chunk-py4kdvbz.js";
import"../chunk-9pntsn3x.js";
import {
  logApiCall,
  logHook,
  setLogContext
} from "../chunk-kemrwbag.js";
import {
  __toESM,
  addMessagesBatched,
  chunkContent,
  getCachedStdin,
  getHonchoClientOptions,
  getInstanceIdForCwd,
  getSessionName,
  isPluginEnabled,
  loadConfig,
  readStdinText
} from "../chunk-j6dx3yax.js";

// src/config.ts
import { homedir } from "os";
import { join, basename, dirname, resolve, sep } from "path";
var _detectedHost = null;
function setDetectedHost(host) {
  _detectedHost = host;
}
function detectHost(stdinInput) {
  const envHost = process.env.HONCHO_HOST;
  if (envHost === "cursor" || envHost === "claude_code" || envHost === "obsidian")
    return envHost;
  if (stdinInput?.cursor_version)
    return "cursor";
  if (process.env.CURSOR_PROJECT_DIR)
    return "cursor";
  return "claude_code";
}
var _stdinText = null;
function cacheStdin(text) {
  _stdinText = text;
}
async function readStdinText2() {
  const chunks = [];
  for await (const chunk of process.stdin)
    chunks.push(chunk);
  return Buffer.concat(chunks).toString("utf-8");
}
async function initHook() {
  const stdinText = await readStdinText2();
  cacheStdin(stdinText);
  let input = {};
  try {
    input = JSON.parse(stdinText || "{}");
  } catch {
    process.exit(0);
  }
  if (input.cursor_version)
    process.exit(0);
  setDetectedHost(detectHost(input));
}
var CONFIG_DIR = join(homedir(), ".honcho");
var CONFIG_FILE = join(CONFIG_DIR, "config.json");
var VALID_ENVIRONMENTS = new Set(["production", "local"]);

// src/hooks/save-user-message.ts
var import_sdk = __toESM(require_dist(), 1);
async function handleSaveUserMessage() {
  const config = loadConfig();
  if (!config) {
    process.exit(0);
  }
  if (!isPluginEnabled() || config.saveMessages === false) {
    process.exit(0);
  }
  let hookInput = {};
  try {
    const input = getCachedStdin() ?? await readStdinText();
    if (input.trim()) {
      hookInput = JSON.parse(input);
    }
  } catch {
    process.exit(0);
  }
  const prompt = hookInput.prompt || "";
  if (!prompt.trim()) {
    process.exit(0);
  }
  const cwd = hookInput.workspace_roots?.[0] || hookInput.cwd || process.cwd();
  const instanceId = hookInput.session_id || getInstanceIdForCwd(cwd);
  const sessionName = getSessionName(cwd, instanceId || undefined);
  setLogContext(cwd, sessionName);
  if (isHarnessInjected(prompt)) {
    logHook("save-user-message", "Skipping upload (harness-injected content, not user input)");
    process.exit(0);
  }
  try {
    await postUserMessage(config, prompt, instanceId || undefined, sessionName);
  } catch (e) {
    logHook("save-user-message", `Upload failed: ${e}`);
  }
  process.exit(0);
}
async function postUserMessage(config, prompt, instanceId, sessionName) {
  const honcho = new import_sdk.Honcho(getHonchoClientOptions(config));
  const noEnsure = () => Promise.resolve();
  const userPeer = new import_sdk.Peer(config.peerName, honcho.workspaceId, honcho.http, undefined, undefined, noEnsure);
  const createdAt = new Date().toISOString();
  const configuration = isTerseReply(prompt) ? { reasoning: { enabled: false } } : undefined;
  const messages = chunkContent(prompt).map((chunk) => userPeer.message(chunk, {
    createdAt,
    metadata: {
      instance_id: instanceId || undefined,
      session_affinity: sessionName
    },
    ...configuration ? { configuration } : {}
  }));
  logApiCall("session.addMessages", "POST", `user prompt (${prompt.length} chars, ${messages.length} msg, direct)`);
  const session = new import_sdk.Session(sessionName, honcho.workspaceId, honcho.http, undefined, undefined, noEnsure);
  await addMessagesBatched(session, messages, (e) => {
    logHook("save-user-message", `Direct upload failed, retrying via get-or-create: ${e}`);
    return honcho.session(sessionName);
  });
}

// hooks/save-user-message.ts
await initHook();
await handleSaveUserMessage();

//# debugId=EBBD2D07717D637664756E2164756E21
//# sourceMappingURL=save-user-message.js.map
