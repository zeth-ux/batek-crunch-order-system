# Batek Crunch — Order Management System

A zero-cost order intake and tracking pipeline built for a small home bakery in Kuala Lumpur, replacing manual WhatsApp + paper-notebook order-taking with a structured, trackable digital flow.

## Problem

The business owner managed 5–20 daily orders through unstructured WhatsApp messages and a paper notebook — leading to missed order details, no visibility into revenue or best-selling items, and no reliable way to track unpaid orders. The constraint: **RM0 budget**, a non-technical solo operator, and a remote developer.

## Architecture

```
Facebook Ad
     │
     ▼
WhatsApp auto-reply (greeting message + order link)
     │
     ▼
Order Page (Google Apps Script, HTML/JS cart UI)
     │  - Menu with combo logic (Single/Duo/Trio/Quartet)
     │  - Enforces correct flavour count per box type
     │  - Multi-item cart with running total
     ▼
Google Sheets (Apps Script backend)
     │  - One row per item, linked by shared Order ID
     │  - Auto price calculation, flavour-code shorthand
     │  - Payment status dropdown (Unpaid/Paid/Delivered)
     │  - Alternating row colour banding per order
     ▼
Gmail notification (fault-isolated — a failed email never blocks a successful order)
     │
     ▼
Customer sends payment proof via WhatsApp → owner manually reconciles by phone number / Order ID
```

## Tech Stack

- **Frontend:** Vanilla HTML/CSS/JS (Google Apps Script HtmlService)
- **Backend:** Google Apps Script (JavaScript, V8 runtime)
- **Storage:** Google Sheets (no external database)
- **Notifications:** Gmail (via `MailApp`)
- **Cost:** RM0 — no hosting, no subscriptions, no paid APIs

## Key Engineering Decisions

- **One row per item, not per order** — chosen over a single flattened cell so downstream analytics (best-seller counts, revenue by item) stay a simple `COUNTIF`/`SUMIF` instead of parsing concatenated text.
- **Manual phone-number reconciliation over auto-ID matching** — avoided over-engineering a customer-facing ID system; WhatsApp already exposes the sender's number, so matching orders to payment proof needed zero extra steps.
- **Fault-isolated notifications** — email sending is wrapped so a Gmail quota/API failure can never block a customer's order from completing.
- **No client-side redirect for payment handoff** — `window.location.href` auto-redirects were silently blocked inside Apps Script's sandboxed iframe on mobile; replaced with a real, user-tapped anchor link.

## Setup

1. Create a Google Sheet.
2. `Extensions > Apps Script`, paste `Code.gs` and `Index.html` in.
3. `Deploy > New deployment > Web app` — Execute as *Me*, Access: *Anyone*.
4. Update `NOTIFY_EMAIL` and the WhatsApp number in `Index.html` to your own.

## Known Limitations

- Single point of maintenance — no team, no on-call, relies on the original developer.
- Gmail free tier caps at ~100 sends/day.
- No login on the order page — public link, no abuse protection.
- No automated payment verification — still relies on manual proof-checking.
- No inventory/stock awareness.
- Not built for high-concurrency (~30-50+ orders/day) without adding request locking.

## Future Improvements

- [ ] Request locking to prevent row-write collisions at higher order volume
- [ ] Simple stock toggle to hide sold-out items
- [ ] Automated monthly backup of the Sheet
- [ ] Basic analytics dashboard tab (revenue, top items, unpaid aging)

## Screenshots

_(add screenshots of the order page and the Sheet here before publishing)_
