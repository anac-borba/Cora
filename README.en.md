# Cora

[![Tests](https://github.com/anac-borba/Cora/actions/workflows/ci.yml/badge.svg)](https://github.com/anac-borba/Cora/actions/workflows/ci.yml)
![Coverage 87%](https://img.shields.io/badge/coverage-87%25-2ea44f)

*Leia em português: [README.md](README.md)*

A personal finance dashboard that reads my Itaú bank account through **Open Finance** (read-only) and shows where the money is going, with no manual spreadsheet. It runs as an installable PWA on iPhone and Mac.

**[Open the live demo](https://anac-borba.github.io/Cora/)** · fictional data, no login

![The demo: home screen, spending calendar and a chat with Penny](https://anac-borba.github.io/Cora/imagens/en/demo.gif)

<p align="center">
  <img src="https://anac-borba.github.io/Cora/imagens/en/inicio-claro.png" width="100%" alt="Home screen on desktop, light theme: how much is left to spend this month">
</p>

## Why

I tracked my spending in a spreadsheet, but it was all manual and I forgot to log purchases. My bank app's tracking is not customizable and does not show card purchases. So I built a dashboard that pulls the data itself and fits how I think about money.

## What it does

- Shows **how much I can still spend this month**, by category
- Pulls **transactions** from the account and the card, with search and filters
- **Categorizes automatically** and learns from my corrections
- Detects **fixed costs** and **installments** in progress, shows the **statement of each card** and warns when a subscription price changes
- **Simulates a purchase** over the next 13 months (Pix, upfront or installments)
- Tracks **investments** and **goals**
- Sends a **notification** when a bill is due tomorrow, a subscription goes up or the budget is running out
- Signs in with **Face ID / Touch ID** or a password
- **Calendar** with every purchase of the month and what is still due
- Reads a **receipt photo** on the device, without uploading it
- **Free-text chat** with Penny: "spent 30 at the bakery", "can I afford 200 shoes?", "how much did I spend on ifood?"
- Available in **Portuguese and English**
- **Monthly PDF report** with the summary, categories against the average and every transaction
- **Exports** all transactions to CSV
- Opens without internet (app files only). Optionally keeps the last reading on the device, off by default

## Architecture

```mermaid
flowchart LR
  app["App (PWA)<br/>HTML, CSS, JS"] -->|signed cookie| api["Vercel functions<br/>TypeScript"]
  api -->|read-only| pluggy["Pluggy<br/>Open Finance"]
  pluggy --> bank["Itaú"]
  api -->|optional| redis["Upstash Redis<br/>goals, categories, rate limit"]
  demo["GitHub Pages demo"] -.->|same app| mock["Mock API<br/>in the browser"]
```

Bank credentials live only on the server. The demo is a static site with no server or keys behind it.

## Decisions

| Decision | Reason | Cost |
|---|---|---|
| No production dependencies | Less third-party code near bank data | More code to maintain and test |
| Front end without a framework | One-person app, few screens, little code sent to the phone | Screens build HTML as text, so all outside data goes through an escaping function |
| Rules instead of AI to categorize | Free, instant, no purchase leaves for another service | Unknown merchants need a manual correction |
| Signed-cookie session, with the device list in Redis | One device can be signed out, along with its Face ID, under Connected devices | If Redis goes down, a signed-out device works again until it responds |
| WebAuthn written from scratch | I wanted to learn how passkeys work inside | In a product with users I would use an audited library |

Threats, protections and known limits: **[docs/SEGURANCA.md](docs/SEGURANCA.md)** (Portuguese).

## Tests

```bash
npm test            # login, Face ID, session, bank data, budget and installments
npm run typecheck   # strict TypeScript
npm run eval        # categorization quality (CI requires at least 90%)
npm run e2e         # real-browser test: login, mark a fixed cost, CSV export
npm run a11y        # accessibility (axe, WCAG 2.1 AA) across 176 screens
```

They run on every push to `main` and on every pull request. Face ID is tested with a simulated authenticator that produces real keys and signatures, including phishing, replay and forgery attempts.

`npm run a11y` opens every screen, dialog and assistant answer on phone and desktop sizes, in light and dark themes, and fails the build on any axe finding. Its first run found 166 problems; the worst one was the purchase list, which screen readers announced without the amount. Lighthouse on the demo (25 Dec 2026, served locally): 94/100/100/100 on mobile and 100/100/100/100 on desktop.

## Run locally

```bash
npm install
npm run dev   # http://localhost:3000, demo mode, password: demo-1234
```

Licensed under MIT.

Sign-in photo: [elementary/wallpapers](https://github.com/elementary/wallpapers), by Ryan Gorley featuring the work of [Brendon Porter](https://brendonporter.com), cropped and compressed, under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). [Gabarito](https://github.com/naipefoundry/gabarito) and [Familjen Grotesk](https://github.com/Familjen/Familjen-Grotesk) fonts (OFL 1.1).
