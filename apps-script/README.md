# Bucketwise on Google Apps Script

The same app as `dist/index.html`, served as an Apps Script web app that reads the spreadsheet the
script is bound to. There are no CSV files to export. Each person's settings (range, categories,
buckets) are saved in their own User Properties.

## The sheet

Two tabs, each with a header row. Columns are matched by header name, so their order doesn't matter.

| Tab            | Columns                                                    |
| -------------- | ---------------------------------------------------------- |
| `Transactions` | `date`, `description`, `amount`, `category`, `notes` (optional) |
| `Rates`        | `date`, `rate_percent` (the date is the first day the rate applies) |

Dates can be real date cells or `YYYY-MM-DD` text. Amounts and rates can use any number format,
including percent (`4.50%`).

## One-time setup

1. Build the files:
   ```sh
   npm run build:gas
   ```
   This writes `apps-script/build/Code.js`, `Index.html` and `appsscript.json`.
2. Open the spreadsheet and choose **Extensions → Apps Script**.
3. In **Project Settings** (the gear icon), tick **Show "appsscript.json" manifest file in editor**.
4. Back in the **Editor**, replace the contents of each file with the matching built file:
   - `Code.gs`: paste `build/Code.js`.
   - `appsscript.json`: paste `build/appsscript.json`. It limits the script to this one spreadsheet; without it, Apps Script asks for access to all your sheets.
   - Add an HTML file named exactly `Index` (the editor adds `.html`) and paste `build/Index.html`. It's one large file because Chart.js is inlined.
5. Save, then choose **Deploy → New deployment**, type **Web app**:
   - Execute as: **User accessing the web app**
   - Who has access: **Anyone with Google account**

   Only people the spreadsheet is shared with can read its data. Anyone else gets an error.
6. Copy the `/exec` **URL** and share it with the family. Each person approves access to the
   spreadsheet the first time they open it.

## Updating

1. Run `npm run build:gas` and paste over whichever built files changed (usually `Index.html`).
2. To try it first, use **Deploy → Test deployments**, which serves the saved code at a `/dev` URL.
3. To publish, choose **Deploy → Manage deployments**, edit (pencil icon) the web app, set
   **Version** to **New version**, then **Deploy**. The `/exec` URL stays the same.

## How it fits together

- `Code.js` is the server. `doGet` serves the page. `getData` returns both tabs as strings (dates
  as `YYYY-MM-DD`) plus the user's settings. `saveSettings` stores them.
- `npm run build:gas` inlines Chart.js, `src/ledger.js`, `src/host-gas.js` and `src/app.js` into
  `build/Index.html` and copies `Code.js` and `appsscript.json` next to it.
- The static app (`npm run build`) uses `src/host-static.js` instead. Everything else is shared.
