# Nichols Brain

Internal assistant for Nichols Plumbing and Heating Ltd.

---

## How to deploy (step by step)

### Step 1 - Put these files into your GitHub repo

1. On GitHub, open your `nichols-brain` repository
2. Upload all these files keeping the same folder structure
3. Commit them

### Step 2 - Connect Vercel to GitHub

1. Go to vercel.com
2. Click "Add New" then "Project"
3. Find your `nichols-brain` GitHub repo and click "Import"
4. Do NOT change any build settings - Vercel detects Next.js automatically
5. Before clicking Deploy, go to "Environment Variables" and add these:

| Name | Value |
|------|-------|
| ANTHROPIC_API_KEY | Your key from platform.anthropic.com |
| APP_PASSWORD | Pick a team password (e.g. nichols2024) |
| OWNER_PIN | 2023 |
| PRICE_SHEET_CSV_URL | (add this after Step 3) |

6. Click Deploy

### Step 3 - Publish the Norden price sheet

1. Open the Norden Google Sheet in Google Drive
2. Click File > Share > Publish to web
3. Choose "Comma-separated values (.csv)" from the dropdown
4. Click Publish and copy the URL it gives you
5. Go back to Vercel > Project Settings > Environment Variables
6. Add PRICE_SHEET_CSV_URL with that URL
7. Redeploy (Vercel > Deployments > click the three dots > Redeploy)

### Step 4 - Install on phones

1. Open the Vercel URL in Chrome (Android) or Safari (iPhone)
2. Tap the share button (iPhone) or three dots menu (Android)
3. Tap "Add to home screen"
4. It will open and behave like a normal app

---

## Updating the brain

Louis can edit the rules and style without any code change:
- Open the app, go to Owner tab, enter PIN 2023
- Edit the Brain or Response Style text
- Click Save - live on the next engineer message

## Updating prices

Just edit the Norden Google Sheet. The app fetches it live every 5 minutes.
No code change, no redeploy needed.

---

## Files overview

```
pages/
  index.js          - The app (login, chat, incentives, owner panel)
  api/
    chat.js         - Hidden middleman (holds the API key, calls Claude)
    owner.js        - Owner panel save/load
lib/
  calculator.js     - Deterministic pricing maths (no guessing)
  brain.js          - Default system prompt and response style
styles/
  globals.css       - Nichols brand colours and fonts
public/
  manifest.json     - Makes it installable as a phone app
```
