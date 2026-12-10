# Connect the tester to your private Google Sheet

The "Test the UI" page sends two things to a Google Sheet only you can open:

- **Runs:** one row per finished test, with token numbers only (model, language, intent, how many axes and keywords, tokens for A and B). Never the question, the keywords or the visitor's API key. The "times tested" number at the top of the page is the number of rows here.
- **Feedback:** one row per feedback form.

Setup takes about 10 minutes, once.

## 1. Make the sheet

1. Create a new Google Sheet, e.g. *Visual Bypass tester*. Keep it private.
2. **Extensions → Apps Script.** Delete what's there, paste everything from `Code.gs` (this folder), and save.

## 2. Set a secret

1. In Apps Script: **Project Settings** (gear icon) → **Script properties** → **Add script property**.
2. Property: `SECRET`. Value: any long random string, e.g. 40 letters and numbers. Save.

The website sends this secret with every request, so nobody else can write to your sheet.

## 3. Publish it as a web app

1. **Deploy → New deployment.** Type: **Web app**.
2. Execute as: **Me**. Who has access: **Anyone**. (Anyone can *call* it, but without the secret it refuses. The sheet itself stays private.)
3. **Deploy**, allow the permissions Google asks for, and copy the **Web app URL** (it ends in `/exec`).

## 4. Give the website the URL and the secret

In **Vercel → your project → Settings → Environment Variables**, add:

| Name | Value |
| --- | --- |
| `SHEET_WEBHOOK_URL` | the Web app URL from step 3 |
| `SHEET_SECRET` | the same secret as in step 2 |

Then **redeploy** (Deployments → ⋯ → Redeploy). For running the site on your own computer, put the same two lines in a `.env.local` file (see `.env.example`).

## Checking it works

Open `/api/tester/check` on your live site. It says `"ok":true` when everything is connected, or names the exact problem and how to fix it (it never shows your URL or secret). Then open `/api/tester/count`: it should show `{"count":0}`. Run one test on the page and the number goes up, and a row appears in the **Runs** tab.

If you ever change `Code.gs`, use **Deploy → Manage deployments → Edit → New version**, so the URL stays the same.

## Want Excel?

**File → Download → Microsoft Excel (.xlsx)** at any time.
