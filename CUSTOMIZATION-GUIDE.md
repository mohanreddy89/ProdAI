# Customization Guide — Cursor for PM

Everything you need to make the landing page your own. All changes are in a single HTML file — no build tools, no frameworks.

---

## Table of Contents

1. [How to Edit Text](#1-how-to-edit-text)
2. [How to Change Colors](#2-how-to-change-colors)
3. [How to Add a Logo](#3-how-to-add-a-logo)
4. [How to Customize Sections](#4-how-to-customize-sections)
5. [How to Add Google Analytics](#5-how-to-add-google-analytics)
6. [How to Connect Forms](#6-how-to-connect-forms)
7. [Advanced Customizations](#7-advanced-customizations)

---

## 1. How to Edit Text

Open `landing-page-cursor-pm.html` in any text editor (VS Code, Notepad++, Sublime Text).

Use **Find & Replace** (`Ctrl+H` or `Cmd+H`) for bulk changes, or scroll to find specific sections.

### Headline and subheading

Find this section (around line 290):

```html
<h1 class="hero-title">
  Stop Guessing<br>
  <span>What to Build</span>
</h1>
<p class="hero-sub">
  Analyze all customer feedback at once. Get AI-ranked features...
</p>
```

Change the text inside the tags to whatever you want.

### Pain points (problem section)

Find the section with `id="problem"`. Each pain point looks like:

```html
<div class="problem-card fade-up stagger-1">
  <div class="problem-icon">🔄</div>
  <h3 class="problem-title">Feature Debates Waste Time</h3>
  <p class="problem-desc">Your team spends 3–4 hours every week...</p>
</div>
```

Change the emoji in `problem-icon`, the title in `problem-title`, and the description in `problem-desc`.

### Features (solution section)

Find the section with `id="features"`. Each feature card:

```html
<div class="solution-card fade-up stagger-1">
  <div class="solution-icon">📥</div>
  <h3 class="solution-title">Add Feedback from Any Source</h3>
  <p class="solution-desc">Paste interviews, surveys, support tickets...</p>
</div>
```

### How it Works steps

Find `id="how-it-works"`. Each step:

```html
<div class="step-card fade-up stagger-1">
  <div class="step-number">1</div>
  <h3 class="step-title">Add Feedback</h3>
  <p class="step-desc">Paste your customer feedback...</p>
</div>
```

### Testimonials

Find `id="testimonials"`. Each quote:

```html
<p class="testimonial-quote">"Cursor saved us 40 hours..."</p>
<div class="testimonial-name">Sarah Chen</div>
<div class="testimonial-role">Product Manager at TechCo</div>
```

To change the avatar initials, find `avatar-cyan">SC` and replace `SC` with the person's initials.

### Pricing

Find `id="pricing"`. The pricing amounts:

```html
<div class="pricing-price">$49<sub>/mo</sub></div>
```

Change `$49` to your price. The features list under each tier uses:

```html
<li class="pricing-feature"><span class="check">✓</span> Unlimited analyses</li>
```

### Navigation links

```html
<ul class="nav-links">
  <li><a href="#features">Features</a></li>
  <li><a href="#how-it-works">How It Works</a></li>
  ...
</ul>
```

Change the link text or add/remove items.

### Footer

```html
<span>© 2024 Cursor for PM. All rights reserved.</span>
```

Update the year and company name.

---

## 2. How to Change Colors

All colors are defined as CSS variables at the top of the `<style>` block. Find this section:

```css
:root {
  --primary: #06b6d4;       /* Cyan — buttons, accents */
  --primary-dark: #0891b2;  /* Darker cyan — hover states */
  --secondary: #1a365d;     /* Dark blue — headlines */
  --accent: #10b981;        /* Green — checkmarks, badges */
  --text: #1f2937;           /* Dark gray — body text */
  --text-light: #6b7280;     /* Medium gray — subtext */
  --bg: #ffffff;             /* White — main background */
  --bg-alt: #f8fafc;         /* Light gray — alt sections */
  --border: #e5e7eb;         /* Light border color */
}
```

Change the hex values to your brand colors. All elements using these variables update automatically.

### Common color swaps

**Change the primary button color:**
```css
--primary: #7c3aed;       /* Purple */
--primary-dark: #6d28d9;  /* Darker purple */
```

**Change the dark blue to black:**
```css
--secondary: #111827;
```

**Change green accents to orange:**
```css
--accent: #f59e0b;
```

### Change the hero gradient

Find this CSS:

```css
.hero {
  background: linear-gradient(160deg, #f0f9ff 0%, #e0f2fe 40%, #f8fafc 100%);
```

Replace the hex colors with your preferred gradient colors.

### Change button gradient

Find:
```css
.btn-primary {
  background: var(--primary);
```

To use a gradient button:
```css
.btn-primary {
  background: linear-gradient(135deg, #7c3aed, #6d28d9);
```

---

## 3. How to Add a Logo

### Option A: Replace the letter "C" with an image

Find:
```html
<div class="nav-logo-icon">C</div>
```

Replace with:
```html
<img src="your-logo-icon.png" alt="Logo" style="width:36px;height:36px;border-radius:8px;" />
```

### Option B: Add a full logo image next to the text

Find:
```html
<a href="#" class="nav-logo">
  <div class="nav-logo-icon">C</div>
  Cursor for PM
</a>
```

Replace with:
```html
<a href="#" class="nav-logo">
  <img src="your-logo.png" alt="Cursor for PM" style="height:36px;width:auto;" />
</a>
```

### Logo image requirements

- **Format:** PNG with transparent background (recommended) or SVG
- **Size:** At least 200px wide, ideally provided at 2x for retina displays
- **Hosting:** Upload to your site's public folder or use an external URL

### Favicon

Add inside `<head>`:
```html
<link rel="icon" type="image/png" href="/favicon.png" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
```

---

## 4. How to Customize Sections

### Show/hide sections

To hide any section, add `style="display:none;"` to the `<section>` tag:

```html
<section class="section" id="testimonials" style="display:none;">
```

To remove it entirely, delete everything from `<!-- Testimonials -->` comment to the matching `</section>`.

### Add a new pain point card

In the problem section, copy an existing card and paste it inside `problem-grid`:

```html
<div class="problem-card fade-up stagger-4">
  <div class="problem-icon">🔥</div>
  <h3 class="problem-title">Your New Pain Point</h3>
  <p class="problem-desc">Description of the problem.</p>
</div>
```

Note: The grid is set to 3 columns. Adding a 4th creates a 2-column second row. To change to 4 columns, find `.problem-grid` in the CSS and change:
```css
grid-template-columns: repeat(3, 1fr);
/* to: */
grid-template-columns: repeat(4, 1fr);
```

### Add a new pricing tier

Copy an existing `pricing-card` div and update the content. To add a 4th tier, also change the pricing grid from 3 to 4 columns:

```css
.pricing-grid {
  grid-template-columns: repeat(4, 1fr);
}
```

### Change section background

Sections alternate between white and `section-alt` (light gray). To change a section:

- Remove `section-alt` class for white background
- Add `section-alt` class for light gray background
- Add `section-dark` class for dark blue background

### Reorder sections

Each section is a self-contained block. Cut and paste entire sections in any order. The sticky navigation links use anchor IDs (`#features`, `#pricing`, etc.) — update them if you rename section IDs.

### Add a video demo embed

Replace the "Watch Demo" button area with an embedded video. Find:

```html
<a href="#how-it-works" class="btn btn-outline">Watch Demo (90s) ▶</a>
```

Replace with a Loom/YouTube embed:

```html
<!-- Loom embed -->
<div style="position:relative;padding-bottom:56.25%;height:0;overflow:hidden;border-radius:12px;margin-top:1.5rem;">
  <iframe
    src="https://www.loom.com/embed/YOUR_VIDEO_ID"
    style="position:absolute;top:0;left:0;width:100%;height:100%;border:none;"
    allowfullscreen>
  </iframe>
</div>
```

---

## 5. How to Add Google Analytics

1. Get your Measurement ID from analytics.google.com (format: `G-XXXXXXXXXX`)

2. Paste this code immediately after the opening `<head>` tag in `landing-page-cursor-pm.html`:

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

3. Replace both `G-XXXXXXXXXX` with your actual ID.

### Track button clicks

Add this to the JavaScript section (inside `<script>` at the bottom):

```javascript
// Track CTA button clicks
document.querySelectorAll('.btn-primary').forEach(btn => {
  btn.addEventListener('click', () => {
    gtag('event', 'click', {
      event_category: 'CTA',
      event_label: btn.textContent.trim()
    });
  });
});
```

### Track scroll depth

```javascript
// Track when users reach pricing section
const pricingSection = document.getElementById('pricing');
if (pricingSection) {
  const pricingObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        gtag('event', 'scroll_to_pricing', { event_category: 'engagement' });
        pricingObserver.unobserve(entry.target);
      }
    });
  });
  pricingObserver.observe(pricingSection);
}
```

---

## 6. How to Connect Forms

The landing page has two email capture forms:
1. `heroForm` — in the hero section
2. `ctaForm` — in the final CTA section

Both forms share the same Formspree endpoint. To update them:

### Formspree (default)

1. Sign up at formspree.io
2. Create a form → copy the Form ID
3. Find both `action="https://formspree.io/f/YOUR_FORM_ID"` in the HTML
4. Replace `YOUR_FORM_ID` with your actual ID

### Mailchimp

1. In Mailchimp: Audience → Signup forms → Embedded forms → Unstyled
2. Find the form `action` URL (starts with `https://yourlist.us1.list-manage.com/subscribe/post`)
3. Replace the Formspree action with your Mailchimp URL
4. Inside each form, add Mailchimp's required hidden fields:

```html
<input type="hidden" name="u" value="YOUR_MAILCHIMP_U_VALUE">
<input type="hidden" name="id" value="YOUR_LIST_ID">
```

5. Change the email field name to `EMAIL` (Mailchimp requirement):
```html
<input type="email" name="EMAIL" ...>
```

### Custom API endpoint

Replace the fetch call in the JavaScript section:

```javascript
// Find this:
const res = await fetch(form.action, {
  method: 'POST',
  body: new FormData(form),
  headers: { Accept: 'application/json' }
});

// Replace with your API:
const res = await fetch('https://your-api.com/subscribe', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json'
  },
  body: JSON.stringify({ email: email })
});
```

---

## 7. Advanced Customizations

### Add a sticky announcement bar

Paste this right after the opening `<body>` tag:

```html
<div style="background:linear-gradient(135deg,#06b6d4,#0891b2);color:#fff;text-align:center;padding:.6rem 1rem;font-family:-apple-system,sans-serif;font-size:.875rem;font-weight:600;">
  🎉 Early access pricing ends Friday — <a href="#pricing" style="color:#fff;text-decoration:underline;">Lock in $49/mo</a>
</div>
```

### Add a floating chat widget

Paste before `</body>`:

```html
<!-- Intercom, Crisp, or other chat widget code goes here -->
<script>
  // Example: Crisp
  window.$crisp=[];
  window.CRISP_WEBSITE_ID="YOUR_CRISP_ID";
  (function(){d=document;s=d.createElement("script");
  s.src="https://client.crisp.chat/l.js";
  s.async=1;d.getElementsByTagName("head")[0].appendChild(s);})();
</script>
```

### Add dark mode support

Add this in the `<style>` block:

```css
@media (prefers-color-scheme: dark) {
  :root {
    --bg: #0f172a;
    --bg-alt: #1e293b;
    --text: #f1f5f9;
    --text-light: #94a3b8;
    --border: #334155;
  }
  .navbar { background: rgba(15,23,42,0.95); }
  .hero { background: linear-gradient(160deg, #0f172a 0%, #1e293b 100%); }
}
```

### Change animation timing

The fade-in animations use CSS transitions. To make them faster or slower, find:

```css
.fade-up {
  transition: opacity .6s ease, transform .6s ease;
}
```

Change `.6s` to `.3s` for faster or `1s` for slower animations.

### Disable animations for accessibility

Add this CSS for users who prefer reduced motion:

```css
@media (prefers-reduced-motion: reduce) {
  .fade-up {
    opacity: 1;
    transform: none;
    transition: none;
  }
}
```

### Add a countdown timer

To create urgency, find the hero-trust div and add before it:

```html
<div id="countdown" style="font-size:.9rem;font-weight:700;color:#ef4444;margin-bottom:.5rem;"></div>
<script>
  function updateCountdown() {
    const deadline = new Date('2024-12-31T23:59:59'); // Set your deadline
    const now = new Date();
    const diff = deadline - now;
    if (diff <= 0) { document.getElementById('countdown').textContent = 'Offer expired'; return; }
    const d = Math.floor(diff / 86400000);
    const h = Math.floor((diff % 86400000) / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    const s = Math.floor((diff % 60000) / 1000);
    document.getElementById('countdown').textContent =
      `⏳ Early access ends in ${d}d ${h}h ${m}m ${s}s`;
  }
  updateCountdown();
  setInterval(updateCountdown, 1000);
</script>
```
