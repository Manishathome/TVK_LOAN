# LendTrack 🏦

A Branch-style personal loan management app with customer portal and admin dashboard.

## 🚀 Live App
After deployment: `https://YOUR-USERNAME.github.io/loanapp/`

## ⚙️ Setup

### 1. Supabase Database (Free)
1. Go to [supabase.com](https://supabase.com) → Sign up → New Project
2. Open **SQL Editor** and run the SQL inside the app's setup screen
3. Go to **Settings → API** → copy your **Project URL** and **Anon Key**
4. Paste them into the app's setup screen when you first open it

### 2. GitHub Pages Deployment (Auto)
1. Push this folder to a GitHub repo named **`loanapp`**
2. Go to repo **Settings → Pages → Source → GitHub Actions**
3. Push any change — the app builds and deploys automatically!

### ⚠️ IMPORTANT: Repo Name
If your GitHub repo is NOT named `loanapp`, edit these two files:
- `vite.config.ts` → change `/loanapp/` to `/your-repo-name/`
- `index.html` → change all `/loanapp/` to `/your-repo-name/`
- `public/manifest.json` → change `/loanapp/` to `/your-repo-name/`

## 👤 Customer Features
- Register with name & phone
- Apply for loans
- Track application status (pending/approved/rejected)
- View loan repayment schedule
- Installable on phone home screen (PWA)

## 🔐 Admin Features (You only)
- Secret admin login (default password: `admin123`)
- Review & approve/reject applications
- Set interest rate per loan
- Record monthly payments
- Full dashboard with stats

## 🛠️ Local Development
```bash
npm install
npm run dev
```
