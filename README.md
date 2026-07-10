# Rizz AI

Every morning, before you've even opened your eyes properly, Rizz AI looks at
your calendar, looks at your closet, and texts you exactly what to wear — on
WhatsApp. No more standing in front of your closet wondering if the shirt you
want to wear is actually clean.

It also knows your style. Tell it once — minimalist, streetwear, old money,
whatever you're into — and every recommendation, and every shopping
suggestion, leans into that.

## What it actually does

- **Every day at 7 AM**, it checks what's on your calendar and sends you an
  outfit for each part of your day — gym in the morning, a formal meeting in
  the afternoon, whatever's coming up.
- **It won't repeat dirty laundry on you.** It knows what you've worn, what's
  clean, and what needs a wash, and it plans around that.
- **It has a memory of your style**, plus a moodboard of looks you like, so
  the picks actually feel like *you*.
- **When your closet is thin on something**, hit "Hunt for more" and it'll go
  search the web for real, buyable pieces that match your style and fill the
  gap.

## Getting started

This takes about ten minutes, once.

### 1. Install it

Open a terminal in this folder and run:

```bash
npm install
```

This just pulls in the few things Rizz AI needs to run.

### 2. Set up your credentials

Two things live outside the code, and both stay on your machine (they're
gitignored, never committed):

**a. Your `.env` file** — copy the template and fill in your details:

```bash
cp .env.example .env
```

Open `.env` and set `WHATSAPP_NUMBER` to the number that should receive the
daily message (country code + number, digits only, e.g. `14155551234`).

**b. Google OAuth credentials** — Rizz AI reads your calendar through
Google's API, which needs a `credentials.json` in this folder:

1. Go to [Google Cloud Console](https://console.cloud.google.com/), create a
   project, and enable the **Google Calendar API**.
2. Under **APIs & Services → Credentials**, create an **OAuth client ID** of
   type **Desktop app**.
3. Download the JSON and save it as `credentials.json` in this folder.

### 3. Connect your calendar and WhatsApp

```bash
npm run login
```

A browser window will open asking you to sign in with Google — this is how
Rizz AI reads your calendar (it only ever *reads*, never edits it). Right
after that, a QR code will show up in your terminal — open WhatsApp on your
phone, go to **Settings → Linked devices**, and scan it. That's how your
outfit texts get delivered.

You'll get a confirmation message on WhatsApp once both are connected. You
only need to do this once — it stays linked.

### 4. Set up your closet and your style

```bash
npm run web
```

Open **http://localhost:3838** in your browser. You'll be walked through:

1. **Picking your styles** — as many as fit you.
2. **Building a moodboard** — paste in a few image links (from Pinterest,
   Instagram, wherever) of looks you like. Totally optional, but it helps.
3. **Adding your clothes** — what you've actually got. You don't need to be
   exhaustive on day one; you can always add more later.

### 5. Turn on the daily message

Once your closet is set up, ask Claude Code to schedule Rizz AI to run every
morning at 7 AM — it'll take care of wiring that up for you.

## Using it day to day

Whenever you want, open **http://localhost:3838** again:

- **Wore something today?** Tap "Mark worn today" on it.
- **Just did laundry?** Tap "Mark cleaned" so it knows that piece is fresh
  again.
- **Bought something new, or getting rid of something?** Add or delete it
  from your closet.
- **Feel like your options are limited in a category** — say you barely have
  any formal wear — tap **Hunt for more** on that category. It'll search the
  web and hand you back a few real options with links, picked to match your
  style.
- **Style changing?** Update your styles or moodboard any time — every future
  recommendation adapts.

The one rule that keeps this all working: **keep your closet up to date.**
Rizz AI is only ever as good as what it knows you own and what's clean.

## Good to know

- Your outfit texts land on WhatsApp, same as any other message.
- If you're traveling or move somewhere new, there's nothing to change —
  your calendar, closet, and WhatsApp all just come with you.
- If WhatsApp ever stops delivering messages, it's usually a quick relink —
  just ask Claude Code to sort it out.
