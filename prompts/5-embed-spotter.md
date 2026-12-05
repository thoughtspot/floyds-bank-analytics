On the Bankalytics AI page (app/ai/page.tsx), replace the placeholder with an embedded Spotter using SpotterEmbed from the Visual Embed SDK's React components.

Requirements:

- Reuse the existing SDK setup: app/components/thoughtspot/sdk.ts already runs init() once with the trusted-auth token endpoint. Load the embed with next/dynamic (ssr: false), await thoughtSpotReady() from sdk.ts before rendering it, and use EmbedStatus (app/components/thoughtspot/EmbedStatus.tsx) for the loading and error states. Don't add another init() call.
- Use the Spotter 3 chat: set updatedSpotterChatPrompt: true and spotterExperienceVersion: SPOTTER_2026_11.
- On the server, look up the 'Banking' model by exact name with findModelIdByName from lib/thoughtspot/rest.ts (from prompt 2) and pass its id as worksheetId, with disableSourceSelection: true. Wrap the server fetch in <Suspense>.
- Enable the chat history sidebar with spotterSidebarConfig: enablePastConversationsSidebar: true, collapsed by default, title 'Chat history', new-chat button 'New conversation'.
- Hide Spotter's generic sample questions.
- Update the page header description to fit the banking model.
- Add 6 clickable starter-prompt chips above the embed, styled like the suggestion chips in app/components/scout/ScoutBar.tsx. Each chip shows a short label and sends its question with HostEvent.SpotterSearch. Use exactly these six, in this order (label, then the question it sends): "Savings vs checking trend" asks "Total Monthly Savings Balance and Total Monthly Checking Balance by month this year"; "Savings by state" asks "Savings balance by state"; "Mortgages by age group" asks "Mortgage balance by customer age group"; "Card balances by credit rating" asks "Card balances by credit rating"; "Products per customer by age" asks "Average number of products per customer by age group"; "Checking by region and income" asks "Checking balance by region and income group". They were tested against the Banking model: each answers in under 20 seconds with a chart.
- Keep the page's laptop-friendly layout: it already uses the compact page header (PageHeader variant="compact") and fills the viewport below the portal header with no page scroll (the footer is hidden on /ai). Keep both, put the starter-prompt chips in a single row that scrolls sideways instead of wrapping, and give the embed all the remaining height.
- Keep embed props and handlers stable (module constants or useCallback) so the iframe isn't rebuilt. Make the embed fill the full available width and height of the page: give it style={{ height: "100%" }} and size its parents to match so the iframe doesn't collapse to 150px.

Consult SpotterCode first, with two lookups (get-developer-docs-reference): (1) query "SpotterEmbed React component: worksheetId, disableSourceSelection, hideSampleQuestions, Spotter 3 chat, chat history sidebar (spotterSidebarConfig)" with environment { sdkVersion: "1.53.1", flags: { updatedSpotterChatPrompt: true, disableSourceSelection: true, hideSampleQuestions: true } }, which checks those options against the installed SDK; (2) query "HostEvent.SpotterSearch: send a question to an embedded Spotter, and its payload". Use only options SpotterCode confirms; if it can't be reached, check the installed types in node_modules/@thoughtspot/visual-embed-sdk instead and say so.

Verification: run `npx tsc --noEmit` and `npx eslint app/ai lib`, and fix errors. Don't run `next build`.

No browser or Playwright tests.

Don't commit. Report what passed and anything you couldn't verify.
