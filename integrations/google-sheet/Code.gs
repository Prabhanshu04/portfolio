/**
 * Visual Bypass tester → private Google Sheet.
 *
 * Paste this into Extensions → Apps Script in your sheet. It adds two tabs:
 *   Runs      one row per finished test (token numbers only)
 *   Feedback  one row per feedback form
 * The "times tested" counter on the website is the number of rows in Runs.
 *
 * Setup: see README.md next to this file.
 */

const RUN_COLUMNS = [
  "time", "model", "language", "intent", "axes_on", "keywords",
  "a_input", "a_cached", "a_billed", "a_output", "a_ms",
  "b_input", "b_cached", "b_billed", "b_output", "b_ms",
  "a_vs_b_pct",
];

const FEEDBACK_COLUMNS = [
  "time", "ease_1_to_5", "would_rather_use", "comment", "contact",
  "last_run_model", "last_run_language", "last_run_a_billed", "last_run_b_billed", "last_run_a_vs_b_pct",
];

function secretOk_(value) {
  const secret = PropertiesService.getScriptProperties().getProperty("SECRET");
  return Boolean(secret) && value === secret;
}

function json_(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}

function tab_(name, columns) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    sheet.appendRow(columns);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, columns.length).setFontWeight("bold");
  }
  return sheet;
}

function runCount_() {
  return Math.max(0, tab_("Runs", RUN_COLUMNS).getLastRow() - 1);
}

/** GET ?secret=… → { count } */
function doGet(e) {
  if (!secretOk_(e && e.parameter && e.parameter.secret)) return json_({ error: "unauthorised" });
  return json_({ count: runCount_() });
}

/** POST { secret, type: "run" | "feedback", row: {…} } */
function doPost(e) {
  let body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return json_({ error: "bad request" });
  }
  if (!secretOk_(body.secret)) return json_({ error: "unauthorised" });

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const row = body.row || {};
    if (body.type === "run") {
      tab_("Runs", RUN_COLUMNS).appendRow(RUN_COLUMNS.map((c) => (c === "time" ? new Date() : row[c] ?? "")));
      return json_({ ok: true, count: runCount_() });
    }
    if (body.type === "feedback") {
      tab_("Feedback", FEEDBACK_COLUMNS).appendRow(FEEDBACK_COLUMNS.map((c) => (c === "time" ? new Date() : row[c] ?? "")));
      return json_({ ok: true });
    }
    return json_({ error: "unknown type" });
  } finally {
    lock.releaseLock();
  }
}
