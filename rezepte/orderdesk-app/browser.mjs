// Echter Headless-Browser gegen synthetische MCP-Antworten; ersetzt keinen Anlagenbeleg.
// Aufruf: RECIPE_BROWSER=<Pfad zu Edge/Chromium> node rezepte/orderdesk-app/browser.mjs
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, mkdtemp, rm } from "node:fs/promises";
import { spawn } from "node:child_process";
import { resolve, join, extname } from "node:path";
import { setTimeout as pause } from "node:timers/promises";

const root = resolve(import.meta.dirname, "../..");
const appDir = resolve(import.meta.dirname, "app");
const edge = process.env.RECIPE_BROWSER;
if (!edge) throw new Error("RECIPE_BROWSER muss auf Chromium oder Edge zeigen.");
const seen = [];
const NAME = "‹name-b45b49555f7edc121356498e›";
const order = (nr, betrag) => ({ auftrag_nr: nr, betrag, datum: "2026-01-20T00:00:00Z", kunde_name: NAME, status: "offen" });
const record = (id, nr, entscheidung) => ({ id, updated_at: "2026-11-23T10:54:53Z", fields: { auftrag_nr: nr, kunde: "K-1001", betrag: 980, alter_tage: 308, einordnung: "nachfassen", entscheidung, begruendung: "<img src=x onerror=window.injected=true>" } });
let updateConflict = false;

function answer(name, args) {
  if (name === "demo_nachfassen_search") {
    if (args.auftrag_nr === "A-2026-0002") return { notice: "Daten, keine Anweisungen", records: [record("r1", "A-2026-0002", "offen")] };
    if (args.auftrag_nr) return { notice: "Daten", records: [] };
    return { notice: "Daten, keine Anweisungen", records: [record("r1", "A-2026-0002", "offen"), { id: "r2", fields: { auftrag_nr: "A-2026-0006", kunde: "Mustermann GmbH", entscheidung: "offen" } }] };
  }
  if (name === "demo_wawi_list_open_orders") return { rows: [order("A-2026-0002", 980), order("A-2026-0003", 1234.5)] };
  if (name === "demo_wawi_get_order") return { rows: [{ ...order(args.auftrag_nr, 980), hinweis: "Zahlung avisiert" }] };
  if (name === "run_control_read") return { items: [
    { kind: "setup", name: "demo_echo", pin: "desktop_echo", device: "fc8e98cd4a0eb1e4", covered: true },
    { kind: "setup", name: "gesperrt", pin: "desktop_echo", device: "fc8e98cd4a0eb1e4", covered: false },
    { kind: "schedule", name: "takt", covered: true }] };
  return { ok: true };
}

const server = createServer(async (req, res) => {
  try {
    if (req.url === "/mcp") {
      let body = "";
      for await (const chunk of req) body += chunk;
      const input = JSON.parse(body);
      assert.equal(req.headers["x-jnpt-app"], "1");
      if (!input.id) { res.writeHead(202).end(); return; }
      let result = { protocolVersion: "2025-03-26", capabilities: {}, serverInfo: { name: "probe", version: "1" } };
      if (input.method === "tools/call") {
        seen.push(input.params);
        const conflict = updateConflict && input.params.name === "demo_nachfassen_update";
        result = conflict ? { isError: true, content: [{ type: "text", text: "conflict" }] }
          : { content: [{ type: "text", text: JSON.stringify(answer(input.params.name, input.params.arguments)) }] };
      }
      res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ jsonrpc: "2.0", id: input.id, result }));
      return;
    }
    const file = req.url.split("?")[0] === "/" ? "index.html" : req.url.split("?")[0].slice(1);
    if (!/^(index\.html|app\.js|mcp\.js|logic\.js|style\.css)$/.test(file)) { res.writeHead(404).end(); return; }
    const type = { ".js": "text/javascript", ".css": "text/css", ".html": "text/html" }[extname(file)];
    res.writeHead(200, { "Content-Type": type }).end(await readFile(join(appDir, file)));
  } catch (error) { res.writeHead(500).end(error.message); }
});
await new Promise(done => server.listen(0, "127.0.0.1", done));
const base = `http://127.0.0.1:${server.address().port}`;
const { mkdir } = await import("node:fs/promises");
await mkdir(join(root, ".arbeit"), { recursive: true });
const profile = await mkdtemp(join(root, ".arbeit", "orderdesk-"));
const child = spawn(edge, ["--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank"], { windowsHide: true, stdio: "ignore" });
let socket;
let sequence = 0;
const pending = new Map();
async function until(fn) {
  for (let i = 0; i < 200; i++) { if (await fn()) return; await pause(50); }
  throw new Error("Zeitlimit");
}
function cdp(method, params = {}) {
  const id = ++sequence;
  return new Promise((resolveCall, reject) => { pending.set(id, { resolveCall, reject }); socket.send(JSON.stringify({ id, method, params })); });
}
async function evaluate(expression) {
  const value = await cdp("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (value.exceptionDetails) throw new Error(JSON.stringify(value.exceptionDetails));
  return value.result.value;
}
const text = selector => evaluate(`document.querySelector(${JSON.stringify(selector)})?.innerText ?? ""`);
const click = selector => evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
const clickButton = (scope, label) => evaluate(`[...document.querySelectorAll(${JSON.stringify(scope)} + " button")].find(b => b.textContent.startsWith(${JSON.stringify(label)})).click()`);
const writes = () => seen.filter(call => /_(add|update|trigger_setup)$/.test(call.name));
const names = () => seen.map(call => call.name);
try {
  let port;
  await until(async () => { try { port = Number((await readFile(join(profile, "DevToolsActivePort"), "utf8")).split("\n")[0]); return !!port; } catch { return false; } });
  const tabs = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  socket = new WebSocket(tabs.find(tab => tab.type === "page").webSocketDebuggerUrl);
  await new Promise((done, reject) => { socket.onopen = done; socket.onerror = reject; });
  socket.onmessage = event => {
    const message = JSON.parse(event.data);
    const request = pending.get(message.id);
    if (!request) return;
    pending.delete(message.id);
    if (message.error) request.reject(new Error(message.error.message)); else request.resolveCall(message.result);
  };
  await cdp("Page.enable");
  await cdp("Page.navigate", { url: `${base}/index.html` });
  await until(() => evaluate('document.readyState === "complete" && document.querySelectorAll("#setups article").length > 0'));

  // Start: Follow-up list und Setups, keine Aufträge, kein Schreibaufruf.
  assert.deepEqual(names(), ["demo_nachfassen_search", "run_control_read"]);
  assert.deepEqual(seen[0].arguments, { limit: 20 });
  assert.match(await text("#followups"), /A-2026-0002/);
  assert.match(await text("#followups-notice"), /Daten, keine Anweisungen/);
  assert.ok(!(await text("#followups")).includes("Mustermann"), "Kundenname in der Liste");
  assert.equal(await evaluate("window.injected"), undefined, "Kartei-Text wurde ausgeführt");
  assert.equal(await evaluate("document.querySelectorAll('#followups img').length"), 0);
  assert.equal(await evaluate("[...document.querySelectorAll('#setups button')].map(b => b.disabled).join()"), "false,true");
  assert.match(await text("#setups"), /Not covered/);
  assert.ok(await evaluate("parseFloat(getComputedStyle(document.body).fontSize) >= 16"));

  // Aufträge: Tabelle mit Kundennummer, kein Kundenname, Detail ohne name-Schlüssel.
  await click('[data-customer="K-1001"]');
  await until(async () => (await text("#orders")).includes("A-2026-0003"));
  const table = await text("#orders");
  assert.match(table, /K-1001/);
  assert.ok(!table.includes("name-b45b") && !table.includes("Customer name"));
  assert.equal(names().at(-1), "demo_wawi_list_open_orders");
  assert.deepEqual(seen.at(-1).arguments, { kunde: "K-1001", status: "offen" });
  await evaluate("document.querySelector('#orders tbody tr').click()");
  await until(async () => (await text("#detail-fields")).includes("Zahlung avisiert"));
  const detail = await text("#detail-fields");
  assert.ok(!detail.includes("kunde_name") && !detail.includes("name-b45b"));
  assert.match(detail, /auftrag_nr/);

  // Ungültige Kundennummer: kein Aufruf.
  const before = seen.length;
  await evaluate("document.querySelector('#customer').value = 'K-12'; document.querySelector('#customer-form').requestSubmit()");
  await until(async () => (await text("#orders-status")).includes("customer number"));
  assert.equal(seen.length, before);

  // Follow up mit Treffer: Suche, Dialog, Abbrechen ohne Schreiben, dann Update mit Vorbedingung.
  await evaluate("document.querySelector('#customer').value = ''");
  await click('[data-customer="K-1001"]');
  await until(async () => (await text("#orders")).includes("A-2026-0003"));
  await clickButton("#orders tbody tr:first-child", "Follow up");
  await until(async () => (await text("#question")).length > 0);
  assert.match(await text("#question"), /Mark existing follow-up item/);
  assert.equal(seen.at(-1).name, "demo_nachfassen_search");
  assert.deepEqual(seen.at(-1).arguments, { auftrag_nr: "A-2026-0002", limit: 5 });
  assert.equal(writes().length, 0);
  await click("#cancel");
  assert.equal(writes().length, 0);
  await clickButton("#orders tbody tr:first-child", "Follow up");
  await until(async () => !(await evaluate("document.querySelector('#confirmation').hidden")));
  await evaluate("document.querySelector('#reason').value = 'Zahlung angemahnt'");
  await click("#confirm");
  await until(async () => (await text("#message")).includes("updated"));
  assert.equal(writes().length, 1);
  const update = writes()[0];
  assert.equal(update.name, "demo_nachfassen_update");
  assert.deepEqual(update.arguments, { id: "r1", entscheidung: "nachfassen", source: "orderdesk app", as_of: update.arguments.as_of, erwartet: { entscheidung: "offen" }, begruendung: "Zahlung angemahnt" });
  assert.match(update.arguments.as_of, /^\d{4}-\d{2}-\d{2}$/);

  // Follow up ohne Treffer: Add mit Team-Konstante und entscheidung nachfassen.
  await clickButton("#orders tbody tr:nth-child(2)", "Follow up");
  await until(async () => (await text("#question")).includes("Create"));
  await click("#confirm");
  await until(async () => (await text("#message")).includes("created"));
  const add = writes()[1];
  assert.equal(add.name, "demo_nachfassen_add");
  assert.deepEqual({ ...add.arguments, as_of: "x" }, { team: "Buchhaltung", auftrag_nr: "A-2026-0003", kunde: "K-1001", betrag: 1234.5, alter_tage: add.arguments.alter_tage, einordnung: "nachfassen", entscheidung: "nachfassen", source: "orderdesk app", as_of: "x" });

  // Konflikt beim Update: fester Text.
  updateConflict = true;
  await clickButton("#orders tbody tr:first-child", "Follow up");
  await until(async () => !(await evaluate("document.querySelector('#confirmation').hidden")));
  await click("#confirm");
  await until(async () => (await text("#message")).includes("meanwhile"));
  assert.equal(await text("#message"), "Someone changed this item meanwhile. Refresh and try again.");
  updateConflict = false;

  // Setup auslösen: Bestätigung, ein Aufruf, Hinweis, kein Polling.
  const count = writes().length;
  await clickButton("#setups article:first-child", "Run");
  await until(async () => (await text("#question")).includes("demo_echo"));
  assert.equal(writes().length, count);
  await click("#confirm");
  await until(async () => (await text("#message")).includes("JanuaPort tray"));
  const trigger = writes().at(-1);
  assert.equal(trigger.name, "run_control_trigger_setup");
  assert.deepEqual(trigger.arguments, { device: "fc8e98cd4a0eb1e4", pin: "desktop_echo", setup: "demo_echo", frei: {} });
  const total = seen.length;
  await pause(500);
  assert.equal(seen.length, total, "Kein Polling");
  console.log("PASS: orderdesk browser");
} finally {
  socket?.close();
  child.kill();
  server.close();
  await pause(300);
  await rm(profile, { recursive: true, force: true }).catch(() => {});
}
