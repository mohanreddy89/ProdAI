# Deployment Guide — Cursor for PM

Complete step-by-step instructions for deploying your landing page to any platform in under 10 minutes.

---

## Table of Contents

1. [Before You Start](#before-you-start)
2. [Vercel (Recommended)](#1-vercel-recommended)
3. [Netlify](#2-netlify)
4. [GitHub Pages](#3-github-pages)
5. [Firebase Hosting](#4-firebase-hosting)
6. [Custom Domain Setup (Namecheap)](#5-custom-domain-setup-namecheap)
7. [Email Form Integration](#6-email-form-integration)
8. [Google Analytics Setup](#7-google-analytics-setup)
9. [Customization Before Launch](#8-customization-before-launch)
10. [Troubleshooting](#9-troubleshooting)

---

## Before You Start

You need one file to deploy: `landing-page-cursor-pm.html`

Before uploading, complete these three customizations:

- [ ] Replace `YOUR_FORM_ID` with your Formspree ID (search for it in the HTML)
- [ ] Replace `https://yoursite.com` in meta tags with your actual domain
- [ ] Add your Google Analytics ID (optional — see Section 7)

---

## 1. Vercel (Recommended)

Vercel is the fastest option. Free tier is more than enough for a landing page.

### Option A: Deploy via GitHub (best for ongoing updates)

1. **Create a GitHub repository**
   - Go to github.com → New repository
   - Name it `cursor-for-pm` (or any name)
   - Set to Public or Private
   - Click "Create repository"

2. **Upload your file**
   - Click "uploading an existing file" on the new repo page
   - Drag `landing-page-cursor-pm.html` into the upload area
   - Rename it to `index.html` before uploading (required for root URL routing)
   - Click "Commit changes"

3. **Connect to Vercel**
   - Go to vercel.com → Sign up (free) → "Add New Project"
   - Click "Import Git Repository"
   - Select your GitHub repo
   - Vercel auto-detects the settings — click "Deploy"
   - Done! Your site is live at `yourproject.vercel.app` in ~30 seconds

4. **Auto-deploy on updates**
   - Every time you push to GitHub, Vercel rebuilds automatically

### Option B: Deploy via Vercel CLI

```bash
# Install Vercel CLI
npm install -g vercel

# Create a project folder
mkdir cursor-pm-site
cd cursor-pm-site

# Copy your file into the folder and rename it
cp /path/to/landing-page-cursor-pm.html index.html

# Deploy
vercel

# Follow the prompts (select defaults)
# Your site will be live at https://yourproject.vercel.app
```

### Option C: Drag-and-drop Deploy

1. Go to vercel.com/new
2. Drag your entire project folder onto the page
3. Vercel deploys it instantly

---

## 2. Netlify

Netlify is equally fast and has an excellent free tier.

### Option A: Drag-and-drop (fastest — 60 seconds)

1. Go to netlify.com → Sign up (free)
2. Rename `landing-page-cursor-pm.html` → `index.html`
3. Put `index.html` in a folder (e.g., `cursor-pm/`)
4. Go to netlify.com/drop
5. Drag your folder onto the deploy zone
6. Your site is live immediately at `random-name.netlify.app`

### Option B: Deploy via GitHub

1. Push `index.html` to a GitHub repo (see Vercel step 1-2 above)
2. Go to netlify.com → "New site from Git"
3. Connect GitHub → Select your repo
4. Build settings: leave blank (static HTML needs none)
5. Click "Deploy site"

### Option C: Netlify CLI

```bash
npm install -g netlify-cli
netlify login
netlify deploy --dir=./cursor-pm-site --prod
```

### Custom domain on Netlify

1. Site Settings → Domain management → Add custom domain
2. Enter your domain (e.g., `cursorforpm.com`)
3. Update DNS at your registrar (see Section 5)

---

## 3. GitHub Pages

Free hosting directly from your GitHub repository.

### Step-by-step

1. **Create a GitHub repository**
   - Name it `cursor-for-pm` (or `yourusername.github.io` for root domain)

2. **Upload your file**
   - Rename `landing-page-cursor-pm.html` to `index.html`
   - Upload to the root of your repository

3. **Enable GitHub Pages**
   - Go to your repo → Settings → Pages (left sidebar)
   - Source: Deploy from a branch
   - Branch: `main` (or `master`) → folder: `/ (root)`
   - Click "Save"

4. **Access your site**
   - Available at: `https://yourusername.github.io/cursor-for-pm/`
   - Takes 2-5 minutes to go live after first deploy

5. **Custom domain** (optional)
   - In Pages settings, enter your custom domain
   - Add a `CNAME` file to your repo with just your domain: `cursorforpm.com`

---

## 4. Firebase Hosting

Best if you plan to add Firebase backend features later.

### Step-by-step

```bash
# 1. Install Firebase CLI
npm install -g firebase-tools

# 2. Login to Firebase
firebase login

# 3. Create project directory and add your file
mkdir cursor-pm-site
cd cursor-pm-site
cp /path/to/landing-page-cursor-pm.html index.html

# 4. Initialize Firebase
firebase init hosting
# Prompts:
# - Use an existing project or create new → create new project
# - Public directory: . (just press Enter for current dir)
# - Single-page app: Yes
# - Overwrite index.html: No

# 5. Deploy
firebase deploy

# Your site is live at:
# https://your-project-id.web.app
```

### Firebase free tier limits
- 10 GB storage · 360 MB/day transfer · More than enough for a landing page

---

## 5. Custom Domain Setup (Namecheap)

### Connect a Namecheap domain to Vercel

1. **In Vercel:**
   - Project → Settings → Domains → Add Domain
   - Enter your domain: `cursorforpm.com`
   - Vercel shows you DNS records to add

2. **In Namecheap:**
   - Login → Domain List → click "Manage" on your domain
   - Go to "Advanced DNS" tab
   - Delete existing A and CNAME records
   - Add these records:

   | Type  | Host | Value              | TTL  |
   |-------|------|--------------------|------|
   | A     | @    | 76.76.21.21        | Auto |
   | CNAME | www  | cname.vercel-dns.com | Auto |

3. **Wait for propagation**: Usually 5-30 minutes. Check with `dig cursorforpm.com`

### Connect to Netlify

In Netlify: Site Settings → Domain management → Add custom domain

In Namecheap Advanced DNS:

| Type  | Host | Value                        | TTL  |
|-------|------|------------------------------|------|
| CNAME | www  | your-site.netlify.app        | Auto |
| A     | @    | 75.2.60.5                    | Auto |

### SSL Certificate

Both Vercel and Netlify automatically provision a free Let's Encrypt SSL certificate. You don't need to do anything — HTTPS works out of the box.

---

## 6. Email Form Integration

### Option A: Formspree (easiest — 5 minutes)

1. Go to formspree.io → Sign up (free)
2. Click "New Form"
3. Name it "Cursor PM Waitlist"
4. Copy your form ID (e.g., `xpwzrqab`)
5. In `landing-page-cursor-pm.html`, find both instances of:
   ```
   YOUR_FORM_ID
   ```
   Replace with your actual ID:
   ```
   action="https://formspree.io/f/xpwzrqab"
   ```
6. Done. Test by submitting the form — you'll get an email.

**Formspree free tier:** 50 submissions/month. Upgrade at $10/month for unlimited.

### Option B: Mailchimp

1. Create a Mailchimp account → Create an audience
2. Go to Audience → Signup forms → Embedded forms
3. Copy the `action` URL from the Mailchimp form code (looks like `https://yourlist.us1.list-manage.com/subscribe/post?u=...`)
4. In the HTML, replace the Formspree action URL with your Mailchimp URL
5. Add a hidden field inside the form:
   ```html
   <input type="hidden" name="u" value="YOUR_U_VALUE" />
   <input type="hidden" name="id" value="YOUR_LIST_ID" />
   ```

### Option C: ConvertKit

1. ConvertKit → Forms → Create new form (inline)
2. Get the form action URL from Form Settings → Embed
3. Replace the form action URL in the HTML
4. Add required hidden fields from ConvertKit's embed code

---

## 7. Google Analytics Setup

### GA4 Setup

1. Go to analytics.google.com → Create account → Create property
2. Choose "Web" → Enter your website URL
3. Copy your **Measurement ID** (format: `G-XXXXXXXXXX`)

4. Add this code to `landing-page-cursor-pm.html` — paste it right after the opening `<head>` tag:

```html
<!-- Google Analytics -->
<script async src="https://www.googletagmanager.com/gtag/js?id=G-XXXXXXXXXX"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
  gtag('config', 'G-XXXXXXXXXX');
</script>
```

Replace `G-XXXXXXXXXX` with your actual Measurement ID.

### Track email form conversions

Add this inside the form submit handler in the JavaScript (after the success check):

```javascript
// After showing success message, add:
gtag('event', 'sign_up', {
  method: 'email_capture',
  event_category: 'engagement'
});
```

---

## 8. Customization Before Launch

Open `landing-page-cursor-pm.html` and make these changes before going live:

### Required changes

| What to change | Find this text | Replace with |
|---|---|---|
| Form endpoint | `YOUR_FORM_ID` | Your Formspree ID |
| OG image URL | `https://yoursite.com/og-image.png` | Your actual image URL |
| Canonical URL | `https://yoursite.com` | Your actual domain |
| Sales email | `sales@cursorforpm.com` | Your email |
| Support email | `hello@cursorforpm.com` | Your email |
| Footer copyright | `© 2024 Cursor for PM` | Your name/year |

### Optional changes

| What to change | Where to find it |
|---|---|
| Logo letter "C" | Search for `nav-logo-icon` |
| Brand name | Search for "Cursor for PM" |
| Testimonial names | Search for "Sarah Chen" |
| Pricing amounts | Search for "$49" and "$199" |
| Waitlist counter | Add manually to hero-trust div |

---

## 9. Troubleshooting

### Form not sending emails

- Verify your Formspree form ID is correct (not `YOUR_FORM_ID`)
- Check your Formspree dashboard for blocked submissions
- Formspree may require email verification on first submission
- Test with browser DevTools → Network tab to see the POST response

### Site shows blank page

- Make sure the file is named `index.html` (not `landing-page-cursor-pm.html`)
- Check browser console (F12) for JavaScript errors
- Try opening the HTML file locally first — if it works locally, it's a hosting issue

### Custom domain not working

- DNS propagation takes up to 48 hours (usually 5-30 minutes)
- Use whatsmydns.net to check propagation status
- Make sure you deleted the old DNS records before adding new ones

### Mobile layout looks broken

- Hard-refresh on mobile: Safari → Settings → Clear cache, or use Incognito mode
- The layout uses CSS Grid — check if your browser supports it (all modern browsers do)

### Images / OG image not showing on social

- The OG image must be a publicly accessible URL (not local file)
- Create a simple 1200×630px image and upload it to your hosting
- Facebook cache takes 24h to update — use the Facebook Sharing Debugger to force refresh

### SSL certificate not working

- Wait 10 minutes after connecting your domain — SSL is auto-provisioned
- On Netlify: Site Settings → Domain management → HTTPS → "Verify DNS configuration"
- On Vercel: The SSL cert is automatic once DNS propagates

---

## Quick Deploy Summary

| Platform | Time | Difficulty | Cost |
|---|---|---|---|
| Vercel | 2 min | Easy | Free |
| Netlify | 2 min | Easy | Free |
| GitHub Pages | 5 min | Easy | Free |
| Firebase | 10 min | Medium | Free |

**Recommended:** Vercel for speed + GitHub for version control.
