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

1. Turn on the Apps Script API: <https://script.google.com/home/usersettings>.
2. Open the spreadsheet, choose **Extensions → Apps Script**, then **Project Settings**, and copy the **Script ID**.
3. At the repo root, copy `apps-script/.clasp.json.example` to `.clasp.json` and paste in the Script ID.
4. Log in, then build and push:
   ```sh
   npx clasp login
   npm run push
   ```
5. In the Apps Script editor, choose **Deploy → New deployment**, type **Web app**:
   - Execute as: **User accessing the web app**
   - Who has access: **Anyone with Google account**

   Only people the spreadsheet is shared with can read its data. Anyone else gets an error.
6. Copy the **deployment ID** and the `/exec` **URL**. Share the URL with the family. Each person
   approves access to the spreadsheet the first time they open it.

## Updating

```sh
npm run push                                          # test via Deploy → Test deployments (/dev URL)
BUCKETWISE_DEPLOYMENT_ID=<id> npm run deploy          # publish to the shared /exec URL
```

`deploy` makes a new version under the same deployment, so the URL doesn't change.

## How it fits together

- `Code.js` is the server. `doGet` serves the page. `getData` returns both tabs as strings (dates
  as `YYYY-MM-DD`) plus the user's settings. `saveSettings` stores them.
- `npm run build:gas` inlines Chart.js, `src/ledger.js`, `src/host-gas.js` and `src/app.js` into
  `build/Index.html` and copies `Code.js` and `appsscript.json` next to it. clasp pushes `build/`.
- The static app (`npm run build`) uses `src/host-static.js` instead. Everything else is shared.
