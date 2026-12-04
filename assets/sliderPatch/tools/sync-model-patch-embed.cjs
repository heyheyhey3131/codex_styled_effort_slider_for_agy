"use strict";

/**
 * 把 lib/client.js 同步进 third-party-model-patch 的 preload-inject.js 内联副本。
 *
 * 两个插件都会往 dist/preload.js 追加滑条代码（同一个
 * __AG_CODEX_EFFORT_SLIDER_START__ 标记）。模型补丁的内联副本若落后于本插件，
 * 重跑模型补丁就会把旧滑条代码覆盖回来。改完 client.js 后运行本脚本即可对齐：
 *
 *   node assets/sliderPatch/tools/sync-model-patch-embed.cjs
 *
 * 之后按需重打补丁：本插件 tools/patch-asar.cjs，模型补丁 scripts/apply-model-patch.mjs。
 */
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");

const ROOT_DIR = path.resolve(__dirname, "..");
const CLIENT_JS_PATH = path.join(ROOT_DIR, "lib", "client.js");
const MARKER = "const __agCodexSliderCode = ";

function findPreloadInject() {
  const candidates = [
    process.env.AG_MODEL_PATCH_PRELOAD_INJECT,
    path.resolve(ROOT_DIR, "..", "..", "third-party-model-patch", "assets", "preload-inject.js"),
    path.join(os.homedir(), ".gemini", "config", "plugins", "third-party-model-patch", "assets", "preload-inject.js"),
  ].filter(Boolean);
  for (const p of candidates) if (fs.existsSync(p)) return p;
  return null;
}

function literalRange(text) {
  const i = text.indexOf(MARKER);
  if (i < 0) throw new Error("未找到 __agCodexSliderCode 内联标记");
  const start = i + MARKER.length;
  if (text[start] !== '"') throw new Error("__agCodexSliderCode 不是字符串字面量");
  let k = start + 1;
  while (k < text.length) {
    if (text[k] === "\\") { k += 2; continue; }
    if (text[k] === '"') break;
    k++;
  }
  if (k >= text.length) throw new Error("内联字符串未闭合");
  return [start, k + 1];
}

function main() {
  const target = findPreloadInject();
  if (!target) {
    console.error("[sync-embed] 未找到 third-party-model-patch/assets/preload-inject.js");
    process.exitCode = 1;
    return;
  }
  const client = fs.readFileSync(CLIENT_JS_PATH, "utf8");
  const text = fs.readFileSync(target, "utf8");
  const [start, end] = literalRange(text);
  const current = JSON.parse(text.slice(start, end));
  if (current === client) {
    console.log("[sync-embed] 内联副本已是最新：" + target);
    return;
  }
  const out = text.slice(0, start) + JSON.stringify(client) + text.slice(end);
  new Function(out); // 语法自检
  const [s2, e2] = literalRange(out);
  if (JSON.parse(out.slice(s2, e2)) !== client) throw new Error("回读校验失败");
  fs.writeFileSync(target, out, "utf8");
  console.log("[sync-embed] 已同步 " + current.length + " -> " + client.length + " 字节: " + target);
}

try {
  main();
} catch (err) {
  console.error("[sync-embed] 失败: " + (err && err.message));
  process.exitCode = 1;
}