#!/usr/bin/env node
// Measure a page in a real browser with no dependency: CDP over the global WebSocket.
// node tools/measure.mjs <url> [--js "<expression>"] [--cls] [--width 1440] [--height 900]
//                        [--wait 600] [--shot out.png]
// Prints one JSON object: { result, cls, url }.
import { spawn } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';

const chromePath = process.env.CHROME || [
  `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell`,
  `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`,
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].find(existsSync);

const args = process.argv.slice(2);
const url = args[0];
const flag = (name, fallback) => { const i = args.indexOf(name); return i < 0 ? fallback : args[i + 1]; };
const has = (name) => args.includes(name);

if (!chromePath) { console.error('no chrome found; set CHROME=/path/to/chrome'); process.exit(2); }

const width = Number(flag('--width', 1440));
const height = Number(flag('--height', 900));
const wait = Number(flag('--wait', 600));
const expression = flag('--js', 'JSON.stringify({title: document.title})');
const port = 9400 + Math.floor(Math.random() * 300);

if (!url) { console.error('usage: node tools/measure.mjs <url> [--js expr] [--cls] [--shot file]'); process.exit(2); }

const chrome = spawn(chromePath, [
  '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--hide-scrollbars',
  `--window-size=${width},${height}`, `--remote-debugging-port=${port}`, 'about:blank',
], { stdio: ['ignore', 'ignore', 'pipe'] });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const json = async (path) => {
  for (let i = 0; i < 100; i++) {
    try { return await (await fetch(`http://127.0.0.1:${port}${path}`)).json(); } catch { await sleep(100); }
  }
  throw new Error('devtools did not answer on ' + port);
};

let nextId = 0;
const pending = new Map();
const events = [];
let ws;

const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
  const id = ++nextId;
  pending.set(id, { resolve, reject });
  ws.send(JSON.stringify({ id, method, params, sessionId }));
});

const run = async () => {
  const version = await json('/json/version');
  ws = new WebSocket(version.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id); pending.delete(msg.id);
      msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
    } else if (msg.method) events.push(msg);
  };

  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  await send('Page.enable', {}, sessionId);
  await send('Runtime.enable', {}, sessionId);
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }, sessionId);
  if (has('--reduced')) {
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }, sessionId);
  }
  if (has('--cls')) {
    await send('Page.addScriptToEvaluateOnNewDocument', {
      source: 'window.__cls=0;new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.__cls+=e.value}).observe({type:"layout-shift",buffered:true});',
    }, sessionId);
  }
  if (flag('--theme', '')) {
    await send('Page.addScriptToEvaluateOnNewDocument', {
      source: `try{localStorage.setItem('openoid_theme',${JSON.stringify(flag('--theme', ''))})}catch{}`,
    }, sessionId);
  }
  await send('Page.navigate', { url }, sessionId);
  for (let i = 0; i < 100 && !events.some((e) => e.method === 'Page.loadEventFired'); i++) await sleep(50);
  await sleep(wait);

  // --shot captures before the expression runs, --shot-after after: the second is
  // the only way to photograph an open menu or a dialog from here.
  const shot = flag('--shot', '');
  const shotAfter = flag('--shot-after', '');
  const capture = async (file) => {
    const { data } = await send('Page.captureScreenshot', { format: 'png' }, sessionId);
    writeFileSync(file, Buffer.from(data, 'base64'));
  };
  if (shot) await capture(shot);
  const out = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, sessionId);
  if (shotAfter) await capture(shotAfter);
  if (out.exceptionDetails) throw new Error(out.exceptionDetails.text + ' ' + (out.exceptionDetails.exception?.description || ''));
  return { url, result: out.result.value, cls: has('--cls') ? await (async () => {
    const c = await send('Runtime.evaluate', { expression: 'window.__cls', returnByValue: true }, sessionId);
    return c.result.value;
  })() : undefined };
};

run().then((r) => { console.log(JSON.stringify(r, null, 2)); })
  .catch((e) => { console.error('measure failed:', e.message); process.exitCode = 1; })
  .finally(() => { try { ws?.close(); } catch {} chrome.kill('SIGKILL'); });
