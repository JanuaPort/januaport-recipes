import { callTool } from "./mcp.js";
import {
  failureText, followupNotice, followupRows, formatAmount, isCustomerNumber,
  orderRows, planFollowup, searchArgs, visibleDetailFields
} from "./logic.js";

// Team der Demo-Kartei; Sätze gehören genau einem Team.
const TEAM = "Buchhaltung";

const $ = selector => document.querySelector(selector);
const message = $("#message");
const confirmation = $("#confirmation");
let pending = null;
let busy = false;

function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function button(label, onClick, className = "secondary") {
  const node = el("button", label, className);
  node.type = "button";
  node.addEventListener("click", onClick);
  return node;
}

function table(headers, rows) {
  const wrap = el("table");
  const head = wrap.createTHead().insertRow();
  for (const [label, numeric] of headers) {
    const cell = el("th", label, numeric ? "num" : "");
    cell.scope = "col";
    head.append(cell);
  }
  const body = wrap.createTBody();
  for (const cells of rows) {
    const row = body.insertRow();
    cells.forEach((value, index) => {
      const cell = row.insertCell();
      if (value instanceof Node) cell.append(value); else cell.textContent = value;
      if (headers[index]?.[1]) cell.className = "num";
    });
  }
  return { wrap, body };
}

const dayCount = value => (value === null ? "–" : String(value));

function clearPending() {
  pending = null;
  confirmation.hidden = true;
  $("#reason").value = "";
}

function propose(config) {
  pending = config;
  $("#question").textContent = config.question;
  $("#target").textContent = config.target;
  $("#reason-label").hidden = !config.withReason;
  confirmation.hidden = false;
  $("#confirm").focus();
}

async function guarded(fn) {
  if (busy) return;
  busy = true;
  document.body.dataset.busy = "true";
  $("#confirm").disabled = true;
  try { await fn(); }
  finally {
    busy = false;
    delete document.body.dataset.busy;
    $("#confirm").disabled = false;
  }
}

async function loadInto(statusNode, fn) {
  try { await fn(); }
  catch (error) { statusNode.textContent = `${error.message} Try again.`; }
}

async function loadFollowups() {
  const status = $("#followups-status");
  status.textContent = "Loading …";
  $("#followups").replaceChildren();
  $("#followups-notice").textContent = "";
  await loadInto(status, async () => {
    const response = await callTool("demo_nachfassen_search", { limit: 20 });
    const rows = followupRows(response);
    $("#followups-notice").textContent = followupNotice(response);
    if (!rows.length) { status.textContent = "No follow-up items yet."; return; }
    const { wrap } = table(
      [["Order"], ["Customer"], ["Amount €", true], ["Age (days)", true], ["Category"], ["Decision"], ["Reason"]],
      rows.map(row => [row.order, row.customer, formatAmount(row.amount), dayCount(row.age), row.category, row.decision, row.reason]));
    $("#followups").replaceChildren(wrap);
    status.textContent = `${rows.length} follow-up item${rows.length === 1 ? "" : "s"}.`;
  });
}

async function loadSetups() {
  const status = $("#setups-status");
  status.textContent = "Loading …";
  $("#setups").replaceChildren();
  await loadInto(status, async () => {
    const view = await callTool("run_control_read", {});
    if (!Array.isArray(view.items)) throw new Error("Unexpected answer from run control.");
    const setups = view.items.filter(item => item && item.kind === "setup");
    let blocked = false;
    for (const item of setups) {
      const card = el("article");
      card.append(el("h3", String(item.name)), el("p", `Setup on device ${item.device || "–"}`, "meta"));
      const run = button("Run …", () => propose({
        tool: "run_control_trigger_setup",
        args: { device: item.device, pin: item.pin, setup: item.name, frei: {} },
        question: `Run setup ${item.name} once on this PC?`,
        target: "It cannot be undone. No free input values are sent.",
        success: "Started on this PC, see the JanuaPort tray.",
        reload: null
      }), "");
      run.disabled = !item.covered;
      blocked ||= run.disabled;
      card.append(run);
      if (run.disabled) card.append(el("p", "Not covered by this app's permissions. Ask your administrator.", "notice"));
      $("#setups").append(card);
    }
    status.textContent = setups.length ? "Pick a routine to start on this PC." : "No setups available.";
    if (blocked) status.textContent += " Locked entries lack permissions.";
  });
}

function showDetail(order) {
  $("#detail-title").textContent = `Order ${order}`;
  $("#detail-fields").replaceChildren();
  $("#detail").hidden = false;
  return guarded(async () => {
    const list = $("#detail-fields");
    try {
      const fields = visibleDetailFields(await callTool("demo_wawi_get_order", { auftrag_nr: order }));
      if (!fields.length) list.append(el("dd", "No details available."));
      for (const [key, value] of fields) list.append(el("dt", key), el("dd", value));
    } catch (error) {
      list.append(el("dd", `${error.message} Try again.`));
    }
  });
}

function startFollowUp(row) {
  message.textContent = "";
  return guarded(async () => {
    let search;
    try { search = await callTool("demo_nachfassen_search", searchArgs(row.order)); }
    catch (error) { message.textContent = `${error.message} Nothing was changed.`; return; }
    const order = { team: TEAM, order: row.order, customer: row.customer, amount: row.amount, age: row.age };
    const plan = planFollowup(search, order, "", new Date());
    propose({
      question: plan.question,
      target: `Order ${row.order}, customer ${row.customer}`,
      withReason: true,
      build: reason => planFollowup(search, order, reason, new Date()),
      success: plan.tool === "demo_nachfassen_update" ? "Follow-up item updated." : "Follow-up item created.",
      reload: loadFollowups
    });
  });
}

async function loadOrders(customer) {
  clearPending();
  $("#detail").hidden = true;
  $("#orders").replaceChildren();
  const status = $("#orders-status");
  if (!isCustomerNumber(customer)) { status.textContent = "Enter a customer number like K-1001."; return; }
  status.textContent = `Loading orders of ${customer} …`;
  await loadInto(status, async () => {
    const response = await callTool("demo_wawi_list_open_orders", { kunde: customer, status: "offen" });
    const rows = orderRows(response, customer, new Date());
    if (!rows.length) { status.textContent = `No open orders for ${customer}.`; return; }
    const { wrap, body } = table(
      [["Order"], ["Date"], ["Amount €", true], ["Age (days)", true], ["Customer"], ["Action"]],
      rows.map(row => [row.order, row.date, formatAmount(row.amount), dayCount(row.age), row.customer,
        button("Follow up …", event => { event.stopPropagation(); startFollowUp(row); })]));
    [...body.rows].forEach((tr, index) => {
      tr.className = "clickable";
      tr.title = "Click for details";
      tr.addEventListener("click", () => showDetail(rows[index].order));
    });
    $("#orders").replaceChildren(wrap);
    status.textContent = `${rows.length} open order${rows.length === 1 ? "" : "s"} of ${customer}. Click a row for details.`;
  });
}

async function confirmPending() {
  const command = pending;
  if (!command) return;
  const reason = $("#reason").value;
  clearPending();
  const plan = command.build ? command.build(reason) : command;
  message.textContent = "";
  try {
    await callTool(plan.tool, plan.args);
    message.textContent = command.success;
  } catch (error) {
    message.textContent = failureText(plan.tool, error.message);
  }
  if (command.reload) await command.reload();
}

for (const node of document.querySelectorAll("[data-customer]")) {
  node.addEventListener("click", () => {
    $("#customer").value = node.dataset.customer;
    guarded(() => loadOrders(node.dataset.customer));
  });
}
$("#customer-form").addEventListener("submit", event => {
  event.preventDefault();
  guarded(() => loadOrders($("#customer").value.trim()));
});
$("#refresh-followups").addEventListener("click", () => guarded(loadFollowups));
$("#cancel").addEventListener("click", clearPending);
$("#confirm").addEventListener("click", () => guarded(confirmPending));

guarded(async () => {
  await loadFollowups();
  await loadSetups();
});
