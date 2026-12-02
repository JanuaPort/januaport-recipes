// Reine Hilfsfunktionen ohne DOM und ohne Netz; getestet in ../logic.test.mjs.
const DAY_MS = 86400000;
const DASH = "–";
const SOURCE = "orderdesk app";

// Muss dem Text entsprechen, den mcp.js bei isError wirft (Test hält beides gleich).
export const REJECTED_TEXT = "Werkzeug-Auftrag abgewiesen. Rechte und aktuellen Stand prüfen.";
const CONFLICT_TEXT = "Someone changed this item meanwhile. Refresh and try again.";
const CHECK_LIST_TEXT = "Check the follow-up list before retrying.";

const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);
const text = value => (typeof value === "string" && value !== "" ? value : DASH);
const number = value => (typeof value === "number" && Number.isFinite(value) ? value : null);

export function isCustomerNumber(value) {
  return typeof value === "string" && /^K-[0-9]{4}$/.test(value);
}

export function ageInDays(iso, now) {
  if (typeof iso !== "string" || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return null;
  const then = Date.parse(iso);
  const current = now instanceof Date ? now.getTime() : NaN;
  if (Number.isNaN(then) || Number.isNaN(current)) return null;
  return Math.max(0, Math.floor((current - then) / DAY_MS));
}

export function formatAmount(value) {
  const amount = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  if (typeof amount !== "number" || !Number.isFinite(amount)) return DASH;
  const [whole, cents] = Math.abs(amount).toFixed(2).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${amount < 0 ? "-" : ""}${grouped}.${cents}`;
}

function cell(value) {
  if (value === null || value === undefined) return DASH;
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}

// Der Kundenname gehört nicht in die Demo: Schlüssel mit „name“ fallen weg.
export function visibleDetailFields(response) {
  const wrapped = isObject(response) && Object.hasOwn(response, "rows");
  const order = wrapped ? (Array.isArray(response.rows) ? response.rows[0] : null) : response;
  if (!isObject(order)) return [];
  return Object.entries(order)
    .filter(([key]) => !key.toLowerCase().includes("name"))
    .map(([key, value]) => [key, cell(value)]);
}

export function orderRows(response, customer, now) {
  if (!Array.isArray(response?.rows)) return [];
  return response.rows.filter(isObject).filter(row => typeof row.auftrag_nr === "string").map(row => ({
    order: row.auftrag_nr,
    date: typeof row.datum === "string" && /^\d{4}-\d{2}-\d{2}/.test(row.datum) ? row.datum.slice(0, 10) : DASH,
    amount: number(row.betrag),
    age: ageInDays(row.datum, now),
    customer,
  }));
}

export function followupRows(response) {
  if (!Array.isArray(response?.records)) return [];
  return response.records.filter(isObject).map(record => {
    const fields = isObject(record.fields) ? record.fields : {};
    return {
      order: text(fields.auftrag_nr),
      customer: isCustomerNumber(fields.kunde) ? fields.kunde : DASH,
      amount: number(fields.betrag),
      age: number(fields.alter_tage),
      category: text(fields.einordnung),
      decision: text(fields.entscheidung),
      reason: text(fields.begruendung),
    };
  });
}

export function followupNotice(response) {
  return typeof response?.notice === "string" ? response.notice : "";
}

export function cleanReason(value) {
  if (typeof value !== "string") return "";
  // eslint-disable-next-line no-control-regex
  const flat = value.replace(/[\r\n\t]+/g, " ").replace(/[\u0000-\u001f\u007f]/g, "");
  return Array.from(flat.trim()).slice(0, 200).join("");
}

export function todayIso(now) {
  const pad = number => String(number).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function searchArgs(orderNumber) {
  return { auftrag_nr: orderNumber, limit: 5 };
}

function newestMatch(response, orderNumber) {
  const matches = (Array.isArray(response?.records) ? response.records : [])
    .filter(record => isObject(record) && typeof record.id === "string" && record.id !== "" && isObject(record.fields) && record.fields.auftrag_nr === orderNumber);
  const stamp = record => (typeof record.updated_at === "string" ? Date.parse(record.updated_at) || 0 : 0);
  // Stabil: gleiche Zeit behält die Reihenfolge der Antwort (neueste zuerst).
  return matches.reduce((best, record) => (best === null || stamp(record) > stamp(best) ? record : best), null);
}

export function planFollowup(searchResponse, order, reason, now) {
  const note = cleanReason(reason);
  const asOf = todayIso(now);
  const existing = newestMatch(searchResponse, order.order);
  if (existing) {
    const args = { id: existing.id, entscheidung: "nachfassen", source: SOURCE, as_of: asOf };
    if (typeof existing.fields.entscheidung === "string") args.erwartet = { entscheidung: existing.fields.entscheidung };
    if (note) args.begruendung = note;
    return { tool: "demo_nachfassen_update", question: "Mark existing follow-up item as ‘follow up’?", args };
  }
  const args = {
    team: order.team, auftrag_nr: order.order, kunde: order.customer,
    einordnung: "nachfassen", entscheidung: "nachfassen", source: SOURCE, as_of: asOf,
  };
  if (number(order.amount) !== null) args.betrag = order.amount;
  if (number(order.age) !== null) args.alter_tage = order.age;
  if (note) args.begruendung = note;
  return { tool: "demo_nachfassen_add", question: "Create follow-up item?", args };
}

export function failureText(tool, message) {
  if (tool === "demo_nachfassen_update" && message === REJECTED_TEXT) return CONFLICT_TEXT;
  return `${message} ${CHECK_LIST_TEXT}`;
}
