// `pnpm perf [url] [paths…]`: cold page loads the way the performance budget is defined
// (ARCHITECTURE.md decision 13). Run `pnpm preview` first; measure the production build.
//
// Starts its own headless Chrome (CHROME_PATH, or the usual install location), then for each
// load opens a fresh browser context so the cache is empty, and applies DevTools' Fast 4G
// preset, a 4x slower CPU and a 412 × 823 phone screen. One warm-up load per page fills the
// server's own caches, as on a running deployment. Prints the median of RUNS loads (default 5).
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const [base = "http://localhost:3000", ...args] = process.argv.slice(2);
const paths = args.length ? args : ["/", "/p/hoodie-heavyweight", "/discover"];
const runs = Number(process.env.RUNS ?? 5);
const port = 9444;

const chromePath =
  process.env.CHROME_PATH ??
  [
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
  ].find((p) => existsSync(p));
if (!chromePath) throw new Error("Chrome not found: set CHROME_PATH.");

// DevTools' preset, with the same adjustments DevTools applies to it.
const FAST_4G = { offline: false, latency: 60 * 2.75, downloadThroughput: ((9 * 1000 * 1000) / 8) * 0.9, uploadThroughput: ((1.5 * 1000 * 1000) / 8) * 0.9 };
const PHONE = { width: 412, height: 823, deviceScaleFactor: 1.75, mobile: true };
const PHONE_UA = "Mozilla/5.0 (Linux; Android 13; moto g power (2023)) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";

type Sample = { ttfb: number; fcp: number; lcp: number; cls: number; js: number; all: number };
type Message = { id?: number; method?: string; sessionId?: string; params?: unknown; result?: unknown; error?: { message: string } };

const profile = mkdtempSync(join(tmpdir(), "lychee-perf-"));
const chrome = spawn(chromePath, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, "--no-first-run", "--no-default-browser-check", "about:blank"], { stdio: "ignore" });

async function debuggerUrl() {
  for (let i = 0; i < 150; i++) {
    try {
      const v = (await (await fetch(`http://127.0.0.1:${port}/json/version`)).json()) as { webSocketDebuggerUrl: string };
      return v.webSocketDebuggerUrl;
    } catch {
      await new Promise((r) => setTimeout(r, 200));
    }
  }
  throw new Error("Chrome didn't start.");
}

const ws = new WebSocket(await debuggerUrl());
await new Promise((r) => ws.addEventListener("open", r, { once: true }));
let seq = 0;
const pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();
const listeners = new Set<(m: Message) => void>();
ws.addEventListener("message", (e) => {
  const m = JSON.parse(String(e.data)) as Message;
  const waiting = m.id ? pending.get(m.id) : undefined;
  if (m.id && waiting) {
    pending.delete(m.id);
    if (m.error) waiting.reject(new Error(m.error.message));
    else waiting.resolve(m.result);
  } else for (const l of listeners) l(m);
});
const send = <T = Record<string, unknown>,>(method: string, params: object = {}, sessionId?: string) =>
  new Promise<T>((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve: resolve as (v: unknown) => void, reject });
    ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
  });
const next = (method: string, sessionId: string) =>
  new Promise<void>((resolve) => {
    const l = (m: Message) => {
      if (m.method === method && m.sessionId === sessionId) {
        listeners.delete(l);
        resolve();
      }
    };
    listeners.add(l);
  });

// Runs in the page after load: paint timings, layout shift and bytes on the wire.
const probe = `new Promise((resolve) => {
  let lcp = 0, cls = 0;
  new PerformanceObserver((l) => { for (const e of l.getEntries()) lcp = e.startTime; }).observe({ type: "largest-contentful-paint", buffered: true });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) cls += e.value; }).observe({ type: "layout-shift", buffered: true });
  setTimeout(() => {
    const nav = performance.getEntriesByType("navigation")[0];
    const res = performance.getEntriesByType("resource");
    resolve({
      ttfb: nav.responseStart,
      fcp: performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0,
      lcp, cls,
      js: res.filter((r) => r.initiatorType === "script" || r.name.endsWith(".js")).reduce((n, r) => n + r.transferSize, 0),
      all: res.reduce((n, r) => n + r.transferSize, 0) + nav.transferSize,
    });
  }, 1500);
})`;

async function load(path: string): Promise<Sample> {
  const { browserContextId } = await send<{ browserContextId: string }>("Target.createBrowserContext");
  const { targetId } = await send<{ targetId: string }>("Target.createTarget", { url: "about:blank", browserContextId });
  const { sessionId } = await send<{ sessionId: string }>("Target.attachToTarget", { targetId, flatten: true });
  await send("Page.enable", {}, sessionId);
  await send("Network.enable", {}, sessionId);
  await send("Network.setCacheDisabled", { cacheDisabled: true }, sessionId);
  await send("Network.emulateNetworkConditions", FAST_4G, sessionId);
  await send("Emulation.setCPUThrottlingRate", { rate: 4 }, sessionId);
  await send("Emulation.setDeviceMetricsOverride", PHONE, sessionId);
  await send("Emulation.setUserAgentOverride", { userAgent: PHONE_UA }, sessionId);
  const loaded = next("Page.loadEventFired", sessionId);
  await send("Page.navigate", { url: new URL(path, base).href }, sessionId);
  await loaded;
  const { result } = await send<{ result: { value: Sample } }>("Runtime.evaluate", { expression: probe, awaitPromise: true, returnByValue: true }, sessionId);
  await send("Target.disposeBrowserContext", { browserContextId });
  return result.value;
}

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const seconds = (ms: number) => `${(ms / 1000).toFixed(2)} s`;
const kb = (bytes: number) => `${Math.round(bytes / 1024)} KB`;

try {
  for (const path of paths) await load(path);
  console.log(`${base}, median of ${runs} cold loads (Fast 4G, 4x CPU, phone screen)\n`);
  console.log("| Page | TTFB | First paint | Largest paint | Layout shift | JavaScript | Total |");
  console.log("|---|---|---|---|---|---|---|");
  for (const path of paths) {
    const samples: Sample[] = [];
    for (let i = 0; i < runs; i++) samples.push(await load(path));
    const m = (k: keyof Sample) => median(samples.map((s) => s[k]));
    console.log(`| \`${path}\` | ${seconds(m("ttfb"))} | ${seconds(m("fcp"))} | ${seconds(m("lcp"))} | ${m("cls").toFixed(3)} | ${kb(m("js"))} | ${kb(m("all"))} |`);
  }
} finally {
  ws.close();
  chrome.kill();
  // Chrome holds its profile for a moment after exiting.
  setTimeout(() => {
    try {
      rmSync(profile, { recursive: true, force: true });
    } catch {}
  }, 1500);
}
