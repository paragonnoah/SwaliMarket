# 🚀 Deploy SwaliMarket — Step by Step

Follow these steps to get a live link like `https://swali-market.up.railway.app`

---

## PART 1 — Push to GitHub

### Step 1 · Install Git (if you don't have it)
Download from https://git-scm.com/downloads and install.

To check if you already have it, open a terminal and run:
```
git --version
```

---

### Step 2 · Create a GitHub account
Go to https://github.com and sign up (free).

---

### Step 3 · Create a new repository
1. Click the **+** icon (top-right on GitHub) → **New repository**
2. Name it: `swali-market`
3. Set it to **Private** (recommended — your code has API keys structure)
4. **Do NOT** tick "Add a README" — leave everything unchecked
5. Click **Create repository**

GitHub will show you a page with commands. Keep it open.

---

### Step 4 · Open a terminal on your computer
- **Windows**: Press `Win + R`, type `cmd`, press Enter
- **Mac**: Press `Cmd + Space`, type `Terminal`, press Enter

---

### Step 5 · Navigate to your project folder
Unzip the downloaded `swahili-connect-updated.zip` first, then:

```bash
cd path/to/swahili-connect
```

Example on Windows:
```bash
cd C:\Users\YourName\Downloads\swahili-connect
```

Example on Mac:
```bash
cd ~/Downloads/swahili-connect
```

---

### Step 6 · Initialize Git and push

Run these commands **one by one**:

```bash
git init
git add .
git commit -m "Initial commit — SwaliMarket"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/swali-market.git
git push -u origin main
```

> Replace `YOUR_USERNAME` with your actual GitHub username.

When prompted, enter your GitHub username and password.
> **Note:** GitHub no longer accepts passwords for push — use a **Personal Access Token** instead.
> Get one at: GitHub → Settings → Developer settings → Personal access tokens → Generate new token (classic)
> Give it `repo` scope. Use the token as your password.

✅ Your code is now on GitHub!

---

## PART 2 — Deploy on Railway

### Step 7 · Create a Railway account
Go to https://railway.app and sign up with your GitHub account (free tier available).

---

### Step 8 · Create a new project
1. Click **New Project**
2. Select **Deploy from GitHub repo**
3. Authorize Railway to access your GitHub
4. Select your `swali-market` repository
5. Railway detects the `Dockerfile` automatically → click **Deploy Now**

---

### Step 9 · Add a MySQL database
1. In your Railway project, click **New** → **Database** → **MySQL**
2. Wait for it to provision (~30 seconds)
3. Click the MySQL service → **Variables** tab
4. Copy the value of `DATABASE_URL`

---

### Step 10 · Set environment variables
1. Click your **swali-market** service (not the DB)
2. Go to **Variables** tab
3. Click **New Variable** and add each one:

| Variable | Value |
|---|---|
| `DATABASE_URL` | (paste from Step 9) |
| `NODE_ENV` | `production` |
| `JWT_SECRET` | any long random string (min 32 chars) |
| `PORT` | `3000` |

For now these are the only **required** ones to get it running.
Add M-Pesa and PayPal keys later when you're ready to go live.

---

### Step 11 · Run database migrations
1. In Railway, click your app service → **Settings** → **Deploy**
2. Under **Start Command**, temporarily set it to:
   ```
   pnpm db:push && node dist/index.js
   ```
3. Redeploy — this creates all your database tables
4. After first successful deploy, change it back to just:
   ```
   node dist/index.js
   ```

---

### Step 12 · Get your live link 🎉
1. Click your app service → **Settings** → **Domains**
2. Click **Generate Domain**
3. Your app is live at something like:
   ```
   https://swali-market-production.up.railway.app
   ```

---

## PART 3 — Add M-Pesa & PayPal (Go Live)

### M-Pesa (Safaricom Daraja)
1. Register at https://developer.safaricom.co.ke
2. Create an app → get Consumer Key & Consumer Secret
3. Add to Railway variables:
   - `MPESA_CONSUMER_KEY`
   - `MPESA_CONSUMER_SECRET`
   - `MPESA_SHORTCODE` (your Paybill number)
   - `MPESA_PASSKEY`
   - `MPESA_CALLBACK_URL` = `https://your-app.up.railway.app/api/mpesa/callback`

### PayPal
1. Register at https://developer.paypal.com
2. Create an app → get Client ID & Secret
3. Add to Railway variables:
   - `PAYPAL_CLIENT_ID`
   - `PAYPAL_CLIENT_SECRET`
   - `PAYPAL_MODE` = `sandbox` (testing) or `live` (real money)

---

## Troubleshooting

**Build fails?**
- Check Railway → your service → **Deploy Logs** for the error
- Most common: missing env variable → add it and redeploy

**Database connection error?**
- Make sure `DATABASE_URL` is set correctly
- Run migrations (Step 11)

**App crashes on start?**
- Check **Runtime Logs** in Railway
- Make sure `NODE_ENV=production` is set

**Need help?**
Email: help@swalimarket.co.ke

---

*Total time: ~15 minutes from zero to live link*
