# Quick Start — Deploy Cursor for PM in 5 Minutes

A simple checklist to go from zero to live. Follow in order.

---

## Step 1: Download Checklist (30 seconds)

- [ ] Downloaded `landing-page-cursor-pm.html`
- [ ] Downloaded `DEPLOYMENT-GUIDE.md` (for reference)
- [ ] Downloaded `CUSTOMIZATION-GUIDE.md` (for reference)
- [ ] Created a folder on your computer called `cursor-pm-site`
- [ ] Moved the HTML file into that folder
- [ ] Renamed the file from `landing-page-cursor-pm.html` → `index.html`

---

## Step 2: Pre-Deploy Customization Checklist (2 minutes)

Open `index.html` in a text editor. Use Find & Replace (`Ctrl+H` / `Cmd+H`).

### Required — do these before going live

- [ ] Replace `YOUR_FORM_ID` → your Formspree ID (get one free at formspree.io)
- [ ] Replace `https://yoursite.com` → your actual domain (or leave for now if you don't have one yet)
- [ ] Replace `hello@cursorforpm.com` → your email address
- [ ] Replace `sales@cursorforpm.com` → your email address

### Recommended — personalize it

- [ ] Change `Cursor for PM` to your product name (or leave as-is)
- [ ] Update the testimonial names and quotes (or leave placeholders)
- [ ] Update the copyright year in the footer if needed

### Optional — skip for now

- [ ] Add Google Analytics ID (do after launch)
- [ ] Add OG image URL for social sharing
- [ ] Add favicon

---

## Step 3: Deployment Checklist (2 minutes)

Pick ONE platform — Vercel is recommended.

### Vercel (fastest — ~60 seconds)

- [ ] Go to vercel.com and sign up (free, use GitHub login)
- [ ] Click "Add New Project" → "Browse" to upload → select your `cursor-pm-site` folder
- [ ] Click Deploy
- [ ] Copy your live URL (e.g., `cursor-pm-site.vercel.app`)
- [ ] Test the URL in your browser — confirm the page loads

### Netlify (also fast — drag and drop)

- [ ] Go to netlify.com → sign up
- [ ] Go to netlify.com/drop
- [ ] Drag your `cursor-pm-site` folder onto the drop zone
- [ ] Copy your live URL
- [ ] Test in browser

### GitHub Pages (free + version control)

- [ ] Create a new repo on github.com (set to public)
- [ ] Upload `index.html` to the repo
- [ ] Go to repo Settings → Pages → Source: main branch → Save
- [ ] Wait 2 minutes → visit `yourusername.github.io/repo-name`

---

## Step 4: Customization Checklist (5 minutes)

Do these after confirming the site is live.

### Test everything

- [ ] Open the live URL in Chrome
- [ ] Open in Safari (or Firefox)
- [ ] Open on your phone (mobile responsiveness check)
- [ ] Click every navigation link — confirm they scroll to sections
- [ ] Test the email form — submit a real email address
- [ ] Check your Formspree inbox — confirm email arrived
- [ ] Hover over cards and buttons — check animations work

### SEO quick wins

- [ ] Update `<title>` tag with your actual product name
- [ ] Update `<meta name="description">` with your actual tagline
- [ ] Update `og:url` with your live domain
- [ ] Upload a 1200×630px image as your OG image (use Canva — it's free)
- [ ] Update `og:image` and `twitter:image` with the image URL

---

## Step 5: Launch Checklist

### Before announcing

- [ ] Page loads in under 2 seconds (test at pagespeed.web.dev)
- [ ] No typos in headings (read the whole page)
- [ ] Email form is working (test submit → receive email)
- [ ] All pricing is correct (Free $0, Pro $49, Business $199)
- [ ] Contact emails are correct
- [ ] Privacy Policy and Terms links exist (even if placeholder)

### Share it

- [ ] Post on LinkedIn: "Just launched [product name] — [one-line value prop] [link]"
- [ ] Post on Twitter/X: same
- [ ] Share in relevant Slack communities (#product, #buildinpublic, #startups)
- [ ] Post in relevant subreddits (r/ProductManagement, r/startups)
- [ ] Add to your email signature
- [ ] Submit to Product Hunt (for extra traffic)

### Post-launch setup

- [ ] Set up Google Analytics (see CUSTOMIZATION-GUIDE.md Section 5)
- [ ] Connect a custom domain (see DEPLOYMENT-GUIDE.md Section 5)
- [ ] Set up email onboarding sequence using the 5 email templates
- [ ] Set up a Notion or Airtable to track signups from Formspree

---

## Troubleshooting Quick Reference

| Problem | Fix |
|---|---|
| Blank white page | File must be named `index.html`, not `landing-page-cursor-pm.html` |
| Form not working | Replace `YOUR_FORM_ID` with your actual Formspree ID |
| Mobile looks broken | Hard-refresh browser (Ctrl+Shift+R) |
| Custom domain not live | DNS takes up to 48h — usually 15 min |
| OG image not showing | Must be a public URL, not local path |
| Animations not working | Check browser is modern (Chrome 80+, Safari 14+) |

---

## Social Media Post Templates

Copy-paste these for launch day:

### Template 1 — Problem/Solution

```
I just launched Cursor for PM.

Stop wasting 40 hours/month debating what to build.

Paste your customer feedback → AI ranks features by RICE in 2 minutes.

Same answer every time. Defensible roadmap in 2 minutes, not 40 hours.

Free forever: [your-url]
```

### Template 2 — For PMs

```
Product managers: stop arguing about priorities.

Cursor for PM analyzes all your customer feedback at once.

→ Ranked by RICE score
→ With dev task estimates
→ Shareable with investors
→ In 2 minutes, not 40 hours

Free plan: [your-url]
```

### Template 3 — Founder angle

```
Founders: your investors are asking why you're building X.

Cursor for PM gives you a data-backed answer in 2 minutes.

Paste customer feedback → get AI-ranked features → share the public link.

No more "we feel like customers want this."

Try it free: [your-url]
```

---

## Email Signature

```
[Your Name]
[Your Title] | Cursor for PM
AI product discovery in 2 minutes → [your-url]
```

---

## OG Meta Tags (for sharing on social)

Already included in `landing-page-cursor-pm.html`. Just update these values:

```html
<meta property="og:title" content="Cursor for PM – Stop Guessing What to Build" />
<meta property="og:description" content="Analyze customer feedback. Get AI-ranked features in 2 minutes." />
<meta property="og:image" content="https://YOUR-DOMAIN.com/og-image.png" />
<meta property="og:url" content="https://YOUR-DOMAIN.com" />
<meta name="twitter:card" content="summary_large_image" />
```

**OG image specs:** 1200×630px, PNG or JPG, under 8MB.

Quick way to create one: Canva → Social media → Facebook post → 1200×630 → use brand colors.

---

**Total time to launch: ~5 minutes.** Good luck! 🚀
