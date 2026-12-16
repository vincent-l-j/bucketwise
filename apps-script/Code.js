// Apps Script server: serves the web app and reads the bound spreadsheet's Transactions and Rates tabs.
// Runs as the user opening the web app, so only people the sheet is shared with can read it.
const TABS = { txns: 'Transactions', rates: 'Rates' };
const SETTINGS_KEY = 'settings';

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Bucketwise')
    // HtmlService drops the page's own viewport tag; without it phones render the desktop layout.
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

// Called from the page: both tabs as rows of strings, plus this user's saved settings.
function getData() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const tz = ss.getSpreadsheetTimeZone();
  const isoDate = d => Utilities.formatDate(d, tz, 'yyyy-MM-dd');
  const read = name => {
    const sheet = ss.getSheetByName(name);
    if (!sheet) throw new Error(`No "${name}" tab in ${ss.getName()}`);
    const range = sheet.getDataRange();
    return { name, rows: cellsToRows(range.getValues(), range.getDisplayValues(), isoDate) };
  };
  const saved = PropertiesService.getUserProperties().getProperty(SETTINGS_KEY);
  return { txns: read(TABS.txns), rates: read(TABS.rates), settings: saved ? JSON.parse(saved) : {} };
}

function saveSettings(json) {
  PropertiesService.getUserProperties().setProperty(SETTINGS_KEY, json);
}

// Cells as the strings ledger.js parses. google.script.run can't return Dates, so they become ISO days.
// Numbers use the raw value, so currency formats don't matter, except percentages, where the
// display ("4.5%") keeps the percent scale that the raw value (0.045) loses.
function cellsToRows(values, display, isoDate) {
  return values.map((row, i) => row.map((v, j) => {
    if (v instanceof Date) return isoDate(v);
    if (typeof v === 'number' && !display[i][j].includes('%')) return String(v);
    return display[i][j];
  }));
}

if (typeof module !== 'undefined' && module.exports) module.exports = { cellsToRows };
