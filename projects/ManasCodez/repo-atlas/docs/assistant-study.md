# RepoAtlas AI · paired local comparison

Qwen3 8B via Ollama, thinking off, temperature 0, context 8,192 and output limit 1,024. Each question ran once per version for this comparison. Earlier development runs informed retrieval changes. Durations include provider overhead and may include model loading. No speed ranking is intended.

The old prompt requested line facts from the beginnings of files. The current prompt ranks source blocks, favours relevant functions and requests a behavioural explanation. Both used the same files and questions with the first listed fixture file selected. The first three RepoAtlas sources were graph.ts, analyze.ts and frontend.ts at be1bd9c46d674897234c63ac867bc96a52765884. Pocket Notes used the bundled sample with README.md selected. The [Shudh-India fixture](https://github.com/Testing-the-best/Shudh-India/tree/2c95a6e80173c999809053ea231513125b5b8d0d) contained pages/track.html, js/track.js, css/track.css and css/menu.css.

Repeat the new runs from a Git checkout with `STUDY_REF=be1bd9c46d674897234c63ac867bc96a52765884 node --import tsx scripts/assistant-study.ts`. This reads the public fixture from GitHub and calls local Ollama. Omit STUDY_REF to use current source. The study is separate from the mock-based browser tests. Live Next.js checks cover repository import and graph analysis. There is no Next.js answer quality score here.

Full accepted model text follows, including mistakes. Rejection counts refer to whole items. The earlier harness recorded retrieved filenames only. The new run includes line ranges. A valid reference establishes location. It cannot prove the claim. Review notes are by the coding assistant.

## RepoAtlas

**How does the graph decide which neighbouring files to display when I open a module?**

### Before

17461 ms · 1034 input tokens · 289 output tokens · 5 accepted items · 1 rejected

Retrieved `src/lib/graph.ts`, `src/lib/analyze.ts`.

- Import type definitions from analyze.ts The graph module depends on type definitions from analyze.ts for its internal structure (src/lib/graph.ts L1–1)
- Impact function calculates related files based on depth The impact function determines which files to display by traversing the graph based on depth (src/lib/graph.ts L2–12)
- Search function filters files based on keywords The search function identifies files by matching keywords in labels and code (src/lib/graph.ts L13–26)
- Edge type includes kind and status properties Edges have properties that determine how files are connected and displayed (src/lib/analyze.ts L8–15)
- Graph type is an array of FileNode The graph is structured as an array of file nodes, each with its own properties and relationships (src/lib/analyze.ts L31–31)

### After

25704 ms · 2512 input tokens · 431 output tokens · 6 accepted items · 0 rejected

Retrieved `E1 src/lib/graph.ts L71–80`, `E2 src/lib/graph.ts L81–90`, `E3 src/lib/graph.ts L91–100`, `E4 src/lib/graph.ts L61–70`, `E5 src/lib/graph.ts L101–110`, `E6 src/lib/graph.ts L111–120`, `E7 src/lib/analyze.ts L311–318`, `E8 src/lib/graph.ts L121–125`, `E9 src/lib/analyze.ts L31–40`, `E10 src/lib/analyze.ts L301–310`, `E11 src/lib/frontend.ts L1–10`, `E12 src/lib/analyze.ts L41–50`, `E13 src/lib/frontend.ts L41–50`, `E14 src/lib/analyze.ts L71–80`, `E15 src/lib/frontend.ts L61–70`, `E16 src/lib/frontend.ts L11–20`, `E17 src/lib/frontend.ts L31–40`.

- The graph selects neighbours based on the focus file's edges and incoming paths, using a Set to avoid duplicates. (E4)
- If a group is specified and no focus file is found, the graph includes files from the same group and their adjacent paths. (E4, E2)
- Visible files are determined by checking if they are adjacent to the focus file, part of the same group, or in the context set (up to 12 files). (E2, E3)
- Files are categorized as either 'Module' or based on their group, with a fallback to 'Module' if no group is specified. (E4, E5)
- External or unresolved links are handled by creating special cards with status 'external' or 'unresolved', and they are only included if the conditions match. (E4, E6)
- To verify, check the 'adjacent' Set and 'context' Set in the 'project' function, ensuring that the 'visible' files are correctly filtered and categorized based on the group and focus file. (E4, E2, E3)

The original answer confused impact traversal with the projection function. The revised answer finds the group branch and 12-file cap. The categorisation statement remains misleading. In a module the card uses the file category. The group supplies the overview label.

## Pocket Notes

**How does searching notes work, from loading through rendering?**

### Before

5082 ms · 353 input tokens · 106 output tokens · 1 accepted items · 1 rejected

Retrieved `README.md`, `package.json`.

- File starts with # Pocket Notes This is the title of the project, indicating the main application is called Pocket Notes (README.md L1–1)

### After

20160 ms · 905 input tokens · 399 output tokens · 6 accepted items · 0 rejected

Retrieved `E1 src/main.ts L1–8`, `E2 README.md L1–2`, `E3 src/state/notes.ts L1–7`, `E4 src/ui/list.ts L1–6`, `E5 src/logic/search.ts L1–4`, `E6 tests/search.test.ts L1–3`, `E7 src/ui/row.ts L1–6`, `E8 package.json L1–1`, `E9 src/state/theme.ts L1–1`, `E10 src/utils/text.ts L1–2`.

- When the app starts, it loads notes from localStorage using the `load` function. (E1, E3)
- The `query` function filters notes by converting both the note and the search term to lowercase and trimming whitespace, then checks for inclusion. (E1, E5)
- The `render` function applies the current theme and creates HTML elements for each note using the `row` function. (E1, E4, E7)
- The theme is applied to the root element based on the `theme` function, which reads from localStorage. (E1, E4, E9)
- The search is case-insensitive and whitespace-insensitive, but it does not support partial matches beyond the inclusion of the term in the note. (E5)
- To verify the search functionality, run `npm test` to execute the test in `search.test.ts` which checks case-insensitive matching. (E6, E8)

The earlier answer repeated the heading. The new one traces storage, normalisation, rendering and a real test. “Whitespace-insensitive” overstates trim, which only removes whitespace at the ends. The implementation supports substring matching.

## Shudh-India

**What happens when I try to track an order, and how can I verify it?**

### Before

19372 ms · 1778 input tokens · 347 output tokens · 5 accepted items · 1 rejected

Retrieved `pages/track.html`, `js/track.js`, `css/track.css`, `css/menu.css`.

- &lt;div class="nav-brand">Shudh India&lt;/div> The brand name is displayed in the navigation bar, which is styled using the 'Playfair Display' font. (pages/track.html L22–22)
- function fetchOrders() { This function is responsible for fetching orders based on a phone number input, indicating the core logic for tracking an order. (js/track.js L18–18)
- Validation checks for the phone number length and alerts the user if it's invalid. This ensures that only valid phone numbers are used to fetch order data, preventing unnecessary database queries. (js/track.js L19–28)
- db.collection("orders") The Firestore database is queried for orders, indicating that order tracking is handled through Firebase. (js/track.js L37–37)
- .tracker-header h1 { The header for the order tracking page is styled with the 'Playfair Display' font, matching the branding and visual consistency. (css/track.css L47–47)

### After

30241 ms · 2504 input tokens · 438 output tokens · 6 accepted items · 0 rejected

Retrieved `E1 pages/track.html L21–30`, `E2 pages/track.html L31–40`, `E3 pages/track.html L41–50`, `E4 pages/track.html L11–20`, `E5 js/track.js L31–40`, `E6 pages/track.html L1–10`, `E7 js/track.js L51–60`, `E8 css/track.css L71–80`, `E9 css/menu.css L861–870`, `E10 css/track.css L91–100`, `E11 js/track.js L11–20`, `E12 css/menu.css L851–860`, `E13 pages/track.html L51–52`, `E14 css/track.css L111–120`, `E15 js/track.js L41–50`, `E16 css/menu.css L871–880`, `E17 css/track.css L81–90`, `E18 js/track.js L71–80`, `E19 css/menu.css L21–30`, `E20 css/track.css L101–110`, `E21 css/menu.css L1–10`.

- When the user enters a phone number in the input field, the system waits for the 'Check Status' button to be clicked. (E2, E3)
- Clicking the 'Check Status' button triggers the fetchOrders() function, which formats the phone number and queries the Firestore database for matching orders. (E1, E3, E5)
- A loader is displayed while the system fetches orders from the database, indicating an active request. (E1, E3, E5)
- If no orders are found for the phone number, a message 'No orders found for this number.' is displayed. (E1, E3, E5)
- If orders are found, their details such as order ID, status, total, event type, and items are displayed in a card format. (E1, E3, E5, E7, E8)
- To verify, check the 'ordersList' div for the presence of order cards or the 'no-orders' message, which indicates the result of the query. (E1, E3, E5)

The earlier answer included the database call but also quoted markup and omitted the verification path. The revised answer connects the button to the Firestore query and suggests checking the order cards or the empty result. See [the handler](https://github.com/Testing-the-best/Shudh-India/blob/2c95a6e80173c999809053ea231513125b5b8d0d/js/track.js#L18-L95).
