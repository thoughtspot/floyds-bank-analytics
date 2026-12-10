# Bankalytics — ThoughtSpot Banking Analytics Hands-On Lab

> **This is the `ready-portal-monetization` branch: the finished app with data monetization.** It is the [`ready-portal`](../../tree/ready-portal) branch (all six lab prompts applied: live Overview data, Scout chat over the Spotter MCP server, embedded Liveboards with "View as table", embedded Spotter, and the portal theme) plus pricing plans, metered Scout questions, plan-gated Liveboard features and an upgrade flow with checkout. See [Data monetization](#data-monetization). The lab starts from the [`main`](../../tree/main) branch.

Bankalytics is a sample banking analytics portal for ThoughtSpot hands-on labs. It covers current accounts, savings, credit cards, lending, small business, and wealth, and it's built with Next.js, React, and the ThoughtSpot Visual Embed SDK.

The app is branded for **Floyds Bank**, a fictitious UK bank created for the lab. It isn't affiliated with any real bank. The bank and product names live in `app/components/brand.tsx`, and the colour palette is in `app/globals.css`.

## Pages

| Route | Page |
| --- | --- |
| `/` | Public marketing landing page |
| `/login` | Demo log-on page. No credentials are checked; **Log on** opens the portal. |
| `/home` | Business overview: headline KPIs, deposit trend, lines of business, and signals. Shows a design spec of each widget until lab step 2 connects live data. |
| `/analytics` | Liveboard catalogue (embedded Liveboards are added during the lab) |
| `/ai` | Bankalytics AI (Spotter is embedded during the lab) |
| `/config` | Demo controls for the data monetization demo. Not linked from the portal. |

## Data monetization

Floyds Bank sells Bankalytics to its business clients (the demo user works at Kestrel Foods) in three pricing plans, the same pattern as the Storeloom retail demo's Shuttle metering and pricing plans.

| Plan | Price (ex VAT) | Scout questions a month | Liveboard features |
| --- | --- | --- | --- |
| Essentials | £249/month, £199 billed annually | 500 | View, filter, drill, ask Scout |
| Professional | £749/month, £599 billed annually | 2,500 | + PDF, Excel & CSV downloads, sharing, scheduled reports, KPI alerts |
| Enterprise | Custom (sales-led) | Unlimited | + sync to Sheets, Slack & Teams, automated insights |

- **Metered questions.** Every question to Scout (the chat drawer, the Overview's "Ask Scout" prompts and Bankalytics AI) uses one from the plan's allowance. A meter shows what's left; at the limit, Scout stops sending and the upgrade flow opens, and the question stays in the box for after the upgrade. On Bankalytics AI, questions are counted with `EmbedEvent.SpotterQueryTriggered`, and once the last answer is in (`SpotterResponseComplete`) the chat sits under a light scrim with the way to more questions.
- **Plan-gated Liveboards.** `app/components/plans/actionPolicy.ts` turns each locked feature into `disabledActions` (greyed out, with a `disabledActionReason` naming the plan that unlocks it). The Liveboard toolbar's own Schedule, Share and Download PDF buttons show a lock and open the upgrade flow on that feature. A plan change remounts the embed; each plan has its own pre-rendered frame (`bankalytics-liveboard-<plan>-<gating>`), because a warm frame is only reused when its action settings match the embed's.
- **The plan badge** beside the avatar shows the plan, a hairline of question usage and what the plan leaves locked. *Plans & billing* is also in the account menu.
- **The upgrade flow** (`UpgradeDialog.tsx`): plan comparison (monthly or annual, prices ex VAT), booking a plan review with the client's relationship manager (with a downloadable `.ics`), or checkout with proration and 20% VAT, paid from the client's Floyds business current account or a business card. After a purchase, the Liveboards reload with the new menus and Scout says what changed.

Everything is simulated and kept in the browser's localStorage, synced across tabs: a "purchase" only changes the local plan. The card form is pre-filled with the standard `4242 4242 4242 4242` test card, with autofill off, and no payment details are kept or sent anywhere.

**Demo controls (`/config`):** the plan, questions used and allowed (defaults to Essentials with 494 of 500 used), shortcuts (*One left*, *At limit*, *New month*), metering and feature gating on or off, the plan × feature matrix, and the client company, billing account and relationship manager shown in the upgrade flow. Open it in a second tab: changes apply to the portal instantly.

## Prerequisites

- [Node.js](https://nodejs.org/) 20.9 or later (includes `npm`)
- [Git](https://git-scm.com/downloads)
- A code editor, such as [VS Code](https://code.visualstudio.com/)
- Access to a ThoughtSpot instance

Check your versions:

```bash
node --version
npm --version
git --version
```

## Download

Clone the repository:

```bash
git clone https://github.com/thoughtspot/tse-hol-banking-analytics.git
cd tse-hol-banking-analytics
```

If you don't have Git, use **Code → Download ZIP** on the GitHub repository page, unzip the file, and open a terminal in the unzipped folder.

## Install

Install the dependencies:

```bash
npm install
```

## Configure

Create a `.env.local` file in the project root, and set it to the URL of your ThoughtSpot instance:

```bash
NEXT_PUBLIC_THOUGHTSPOT_HOST=https://your-instance.thoughtspot.cloud
```

`.env.local` is ignored by Git. Don't commit it.

## Run

Start the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser. When you edit a file, the page reloads automatically.

To stop the server, press `Ctrl+C` in the terminal.

## Set up SpotterCode (optional)

[SpotterCode](https://developers.thoughtspot.com/docs/SpotterCode) is ThoughtSpot's AI coding assistant for embedding ThoughtSpot and using the REST APIs. It connects your coding agent to a ThoughtSpot-hosted MCP server that provides SDK references, REST API docs, code samples, and developer guides. Use it with any coding agent that supports MCP servers.

### Requirements

- A coding agent that supports remote MCP servers over HTTP, such as Claude Code, Cursor, or VS Code with GitHub Copilot.
- For the authenticated endpoint, a ThoughtSpot Analytics license with an active ThoughtSpot Embedded subscription, and access to a ThoughtSpot instance.

### MCP endpoints

| Endpoint | URL | Use it for |
| -------- | --- | ---------- |
| Authenticated | `https://spottercode.thoughtspot.app/mcp` | Docs lookup plus tools that run against your ThoughtSpot instance (`execute-thoughtspot-code`, `list-orgs`, `switch-org`). Requires you to sign in. |
| Docs only | `https://spottercode.thoughtspot.app/mcp/docs` | Developer docs and REST API reference lookup only. No sign-in or ThoughtSpot instance needed. |

### Add the server to your agent

The exact steps depend on your agent. In general, add a remote (HTTP) MCP server named `SpotterCode` with one of the URLs above, then complete the sign-in prompt and enter the URL of your ThoughtSpot instance when asked.

- **Claude Code:** `claude mcp add --transport http SpotterCode https://spottercode.thoughtspot.app/mcp`
- **Claude (web):** In **Customize → Connectors**, add a custom connector with the server URL. It syncs to Claude Code automatically.
- **Cursor:** Use the one-click install from the [Cursor Marketplace](https://cursor.com/marketplace/thoughtspot), or add the server URL in **Settings → Tools and MCP**.
- **VS Code:** Add the server through the Extensions view or your workspace `mcp.json`. A chat agent extension such as GitHub Copilot must be installed.
- **Other agents:** Follow your agent's documentation for adding a remote MCP server.

### Verify the connection

Ask your agent: "Use SpotterCode to confirm you have access to the ThoughtSpot developer docs and REST API reference."

### Learn more

- [Set up SpotterCode](https://developers.thoughtspot.com/docs/tutorials/spottercode-embed/set-up-spottercode)
- [Integrate SpotterCode with your IDE](https://developers.thoughtspot.com/docs/integrate-SpotterCode)
- [SpotterCode prompting guide](https://developers.thoughtspot.com/docs/spottercode-prompting-guide)
- [ThoughtSpot developer documentation index (llms.txt)](https://developers.thoughtspot.com/docs/llms.txt)

SpotterCode is rate limited to 120 requests per minute per IP address. If you exceed the limit, requests are blocked for 10 minutes.

## Other commands

| Command         | Description                                  |
| --------------- | -------------------------------------------- |
| `npm run build` | Create a production build                    |
| `npm run start` | Serve the production build (run `build` first) |
| `npm run lint`  | Run ESLint                                   |

## Troubleshooting

- **Port 3000 is already in use:** run `npm run dev -- -p 3001` and open `http://localhost:3001`.
- **`npm install` fails:** confirm that you're on Node.js 20.9 or later, delete `node_modules`, and run `npm install` again.
