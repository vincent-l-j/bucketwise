# Bucketwise

For a family that keeps its savings in a mortgage **offset account** and splits that money into
buckets (categories) such as Emergency fund, Holiday, Car and Kids. Bucketwise charts how much is in
each bucket over time.

An offset account pays no interest. The balance reduces the interest charged on the home loan instead.
Bucketwise can still credit chosen buckets with interest at the loan rate, compounded daily and paid
from another bucket (usually the general Savings pool). The account total stays the same, but the
buckets that are left alone grow the way they would in a savings account.

Everything runs in the browser. Your data stays on your machine.

![Bucket balances over time](docs/screenshots/overview.png)

<details>
<summary>Dark mode and interest statement</summary>

![Dark mode](docs/screenshots/overview-dark.png)
![Interest statement for the Kids bucket](docs/screenshots/interest.png)

</details>

## Try it

```sh
npm install
npm start
```

Open http://localhost:8080/. With no data of your own, it loads the sample in
`data/txns-sample.csv` and `data/rates-sample.csv`: a made-up family offset account from 2024 to mid
2026. To see interest, pick a bucket under **Interest**, for example **To** Kids and **From** Savings.

## Your own data

Two CSV files, each with a header row. Columns are matched by name, so their order doesn't matter.

| File                   | Columns                                                         |
| ---------------------- | --------------------------------------------------------------- |
| Transactions           | `date`, `description`, `amount`, `category`, `notes` (optional) |
| Rate changes           | `date`, `rate_percent` (the date is the first day the rate applies) |

- Dates are `YYYY-MM-DD`. Amounts may use `$` and commas, and `(12.50)` for negatives.
- A transfer between buckets is two rows: minus from one category, plus to the other.
- For an offset account, the rates are the home loan's variable rate changes.

Load them in either of two ways:

- Save them as `data/txns.csv` and `data/rates.csv`, then run `npm start`. These names are gitignored,
  as is everything else in `data/` except the sample files.
- Or open the app and drag the files onto the **Data** panel (or use **Choose File**). This also works
  with `dist/index.html` opened straight from disk, without the server.

The last files you uploaded and your settings (range, categories, buckets) are kept in the browser's
localStorage. **Forget saved files** clears them. Files in `data/` take priority over saved uploads.
The sample only loads when there's nothing else, and your first upload replaces it with default settings.

## How interest works

Each bucket under **Interest** has a **To** category, which earns interest, and a **From** category,
which pays it. Interest compounds daily on the To category's balance. It's posted at each deposit to
that category, on the day before each rate change, and on the end date. Each posting is a pair of
generated transfers, so the total doesn't change. The interest statement lists every posting so you
can check it by hand, and **Download interest CSV** exports the generated rows.

Rows in your transactions file whose description contains `(interest)` are ignored while interest is
on, so hand-entered interest isn't counted twice.

## Limitations

Bucketwise doesn't suit high-interest savings accounts (HISAs), where the bank adds interest to the
account. Here interest only moves between buckets and never adds to the account. Real bank interest
would have to be entered as ordinary transactions, and it wouldn't be shared out among the buckets.

## Google Apps Script

The same app can run as an Apps Script web app that reads a Google Sheet instead of CSV files. See
[apps-script/README.md](apps-script/README.md).

## Development

```sh
npm test              # unit tests (node:test)
npm run build         # dist/index.html, the static app with everything inlined
npm run build:gas     # apps-script/build/, the Apps Script version
npm run screenshots   # regenerate docs/screenshots/ from the sample data (Playwright)
```

- `src/ledger.js`: the logic (CSV parsing, balances, interest), no DOM.
- `src/app.js`: the UI (controls, chart, tables).
- `src/host-static.js` / `src/host-gas.js`: where data and settings come from for each build.
- `src/index.html`: the page. `build.mjs` inlines Chart.js and the scripts into it, so the result
  works offline as a single file.
- `serve.mjs`: a localhost-only server for `dist/` and `data/`.
