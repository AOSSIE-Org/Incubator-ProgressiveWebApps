import { test, expect } from "@playwright/test";
const overview = {
  documentType: "Community proposal",
  subject: "Reading",
  purpose: "Discuss access",
  audience: "Residents",
  contribution: "Public service",
  themes: ["Books"],
  categories: ["Proposal"],
  relations: ["enables"],
  strategy: "hierarchy",
};
function simple(title: string, summary: string, id = 1) {
  return {
    overview,
    concepts: [
      {
        title,
        summary,
        type: "Proposal",
        importance: "high",
        inferred: false,
        refs: [id],
      },
    ],
  };
}
test.beforeEach(async ({ page }) => {
  page.on("pageerror", (e) => {
    throw e;
  });
  await page.goto("/");
  await expect(page.locator(".card")).toHaveCount(7);
});
test("map editing", async ({ page }) => {
  await page.waitForTimeout(500);
  await page.screenshot({ path: test.info().outputPath("desktop.png") });
  await page.getByText("View in source").click();
  await expect(page.locator("mark")).toContainText("four-day");
  await page.keyboard.press("Escape");
  await page.getByTitle("Edit node").click();
  await page.getByLabel("Statement").fill("Edited claim");
  await page.getByText("Save node").click();
  await expect(page.locator(".details h2")).toHaveText("Edited claim");
  await page.getByTitle("Undo").click();
  await expect(page.locator(".details h2")).toContainText("four-day");
  await page.getByTitle("Redo").click();
  await page.getByText("Saved locally").waitFor({ state: "attached" });
  await page.reload();
  await expect(page.locator(".details h2")).toHaveText("Edited claim");
  for (const type of ["JSON", "PNG"]) {
    await page.getByTitle("Export").click();
    const download = page.waitForEvent("download");
    await page.getByText("Download " + type).click();
    await (
      await download
    ).saveAs(test.info().outputPath("map." + type.toLowerCase()));
  }
});
test("mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await page.locator(".card").first().waitFor();
  await page.waitForTimeout(300);
  await page.screenshot({ path: test.info().outputPath("mobile.png") });
  await page.locator(".card").first().click();
  await expect(page.getByText("Node details")).toBeVisible();
});
test("import, reject malformed response, accept grounded map and challenge", async ({
  page,
}) => {
  const input = "Walking is healthy.";
  let answer = "invalid";
  await page.route("http://localhost:11434/api/generate", (route) =>
    route.fulfill({ json: { response: answer } }),
  );
  await page.getByText("New map").click();
  await page.getByLabel("Import file").setInputFiles({
    name: "walking.txt",
    mimeType: "text/plain",
    buffer: Buffer.from(input),
  });
  await page.getByLabel("AI provider").selectOption("1");
  await expect(page.getByLabel("Model", { exact: true })).toHaveValue(
    "qwen3:8b",
  );
  await page.getByRole("button", { name: "Analyze document" }).click();
  await expect(page.getByRole("alert")).toContainText("Invalid graph");
  answer = JSON.stringify(simple("Walk more", input));
  await page.getByRole("button", { name: "Analyze document" }).click();
  await expect(page.locator(".details h2")).toHaveText("Walk more");
  await page.getByText("Challenge claim").click();
  answer = JSON.stringify({ text: "What if I cannot walk?" });
  await page.getByText("Generate objection").click();
  await expect(page.locator(".details h2")).toHaveText(
    "What if I cannot walk?",
  );
  await expect(page.getByText("AI suggestion")).toBeVisible();
  await page.getByText("Dark mode").click();
  await page.screenshot({ path: test.info().outputPath("dark.png") });
});
test("real Ollama", async ({ page }) => {
  test.skip(!process.env.TEST_OLLAMA);
  test.setTimeout(160000);
  await page.getByText("New map").click();
  await page
    .locator("textarea")
    .fill(
      "The town should plant trees. Trees provide shade. Some residents object because planting costs money.",
    );
  await page.getByLabel("AI provider").selectOption("1");
  await page.getByRole("button", { name: "Analyze document" }).click();
  await expect(page.locator("dialog [role=status]")).toHaveCount(0, {
    timeout: 850000,
  });
  await expect(page.locator("dialog")).toHaveCount(0);
  await expect(page.locator(".title")).toHaveText("Untitled map");
  await expect(page.locator("blockquote")).toContainText(/trees|town/i);
  await expect(page.locator(".card").nth(1)).toBeVisible();
});
test("cloud preview never overwrites a statement without approval", async ({
  page,
}) => {
  await page.route("https://generativelanguage.googleapis.com/**", (route) =>
    route.fulfill({
      json: {
        candidates: [
          {
            content: {
              parts: [
                { text: JSON.stringify({ text: "Alternative wording" }) },
              ],
            },
          },
        ],
      },
    }),
  );
  await page.getByText("Suggest rewording").click();
  await page.getByLabel("AI provider").selectOption("2");
  await page.getByLabel("Gemini API key").fill("mock");
  await page.getByText("Preview suggestion").click();
  await expect(page.getByText("Alternative wording")).toBeVisible();
  await page.getByText("Keep original").click();
  await expect(page.locator(".details h2")).toContainText("four-day");
  await page.getByTitle("Show outline").click();
  await expect(page.locator(".outline-list button")).toHaveCount(7);
});
test("manual map, drag, reload and add", async ({ page }) => {
  await page.getByText("New map").click();
  await page.getByLabel("Map title").fill("Manual map");
  await page.getByText("Start manually").click();
  await page.getByTitle("Add node").click();
  await page.getByLabel("Statement").fill("Test support");
  await page.getByText("Save node").click();
  await expect(page.locator(".card")).toHaveCount(2);
  await page.waitForTimeout(300);
  const card = page.locator(".card").last();
  const before = (await card.boundingBox())!;
  await page.mouse.move(before.x + 40, before.y + 60);
  await page.mouse.down();
  await page.mouse.move(before.x + 150, before.y + 60, { steps: 8 });
  await page.mouse.up();
  await expect
    .poll(async () => (await card.boundingBox())!.x)
    .toBeGreaterThan(before.x + 50);
  await page.reload();
  await expect(page.locator(".card")).toHaveCount(2);
});
test("text PDF import and JSON round trip", async ({ page }) => {
  const doc = await page.context().newPage();
  await doc.setContent("<p>Books help students learn.</p>");
  const buffer = await doc.pdf();
  await doc.close();
  await page.getByText("New map").click();
  await page.getByLabel("Analyze PDFs and DOCX files automatically").uncheck();
  await page.getByLabel("Import file").setInputFiles({
    name: "reading.pdf",
    mimeType: "application/pdf",
    buffer,
  });
  await expect(page.locator("textarea")).toHaveValue(
    /Books help students learn/,
  );
  await page.getByText("Start manually").click();
  await page.getByTitle("Export").click();
  const pending = page.waitForEvent("download");
  await page.getByText("Download JSON").click();
  const download = await pending;
  await page.getByText("New map").click();
  const file = test.info().outputPath("reading.json");
  await download.saveAs(file);
  await page.getByLabel("Import file").setInputFiles(file);
  await expect(page.locator("nav button")).toHaveCount(5);
  await page.getByTitle("View source").click();
  await expect(page.locator("article")).toContainText(
    "Books help students learn",
  );
});
for (const malformedResponse of [false, true])
  test(
    "real Ollama maps a PDF résumé" +
      (malformedResponse ? " after malformed labels" : ""),
    async ({ page }) => {
      test.skip(!process.env.TEST_OLLAMA);
      test.setTimeout(900000);
      const doc = await page.context().newPage();
      await doc.setContent(`<h1>Alex Example</h1><p>Software Developer • Portfolio • GitHub</p>
 <p>Computer science undergraduate with experience in full-stack web development and software engineering. Skilled in React, TypeScript and Python.</p>
 <h2>Experience</h2><p>Developer Intern | Example Labs | Jun 2025 – Aug 2025</p>
 <ul><li>Built a search dashboard with React and PostgreSQL.</li><li>Reduced query latency by 25% through database indexing.</li></ul>
 <h2>Projects</h2><p>Library Portal — Developed a tool for tracking book loans across three branches.</p>
 <h2>Education</h2><p>Example University • BSc Computer Science • Expected 2027</p>`);
      const buffer = await doc.pdf();
      await doc.close();
      await page.getByText("New map").click();
      await page
        .getByLabel("Analyze PDFs and DOCX files automatically")
        .uncheck();
      await page.getByLabel("Import file").setInputFiles({
        name: "Resume.pdf",
        mimeType: "application/pdf",
        buffer,
      });
      await expect(page.locator("textarea")).toHaveValue(/Example Labs/);
      const source = await page.locator("textarea").inputValue();
      if (malformedResponse)
        await page.route(
          "http://localhost:11434/api/generate",
          (route) =>
            route.fulfill({
              json: {
                response: JSON.stringify({
                  nodes: [
                    {
                      id: "1",
                      type: "Main claim",
                      text: "Unknown",
                      quote: "Invented quotation",
                    },
                  ],
                  edges: [],
                }),
              },
            }),
          { times: 3 },
        );
      await page.getByLabel("AI provider").selectOption("1");
      await page.getByRole("button", { name: "Analyze document" }).click();
      await expect(page.locator("dialog [role=status]")).toHaveCount(0, {
        timeout: 160000,
      });
      if (malformedResponse) {
        await expect(page.getByRole("alert")).toContainText("Invalid graph");
        await expect(page.locator("nav button")).toHaveCount(3);
        return;
      }
      await expect(page.locator(".title")).toHaveText("Resume.pdf");
      await expect(page.locator(".card").nth(1)).toBeVisible();
      for (const card of await page.locator(".card").all()) {
        await card.click();
        const passage = await page.locator("blockquote").innerText();
        expect(passage.length).toBeGreaterThan(2);
        expect(source).toContain(passage.slice(1, -1));
      }
    },
  );
test("paper produces one grounded map with both translation results", async ({
  page,
}) => {
  test.skip(!process.env.PAPER_PDF);
  test.setTimeout(900000);
  await page.getByText("New map").click();
  await page.getByLabel("Analyze PDFs and DOCX files automatically").uncheck();
  await page.getByLabel("Import file").setInputFiles(process.env.PAPER_PDF!);
  await expect(page.locator("textarea")).toHaveValue(/Transformer/);
  await page.getByLabel("AI provider").selectOption("1");
  await page.getByRole("button", { name: "Analyze document" }).click();
  await expect(page.locator("dialog [role=status]")).toHaveCount(0, {
    timeout: 850000,
  });
  expect(await page.locator("dialog [role=alert]").allTextContents()).toEqual(
    [],
  );
  await expect(page.locator("dialog")).toHaveCount(0);
  // Compact zoom hides summaries. Read the complete accessible outline.
  await page.getByTitle("Show outline").click();
  const texts = await page.locator(".outline-list button").allTextContents();
  await page.getByTitle("Show canvas").click();
  await page.getByTitle("Export").click();
  const pending = page.waitForEvent("download");
  await page.getByText("Download JSON").click();
  const file = test.info().outputPath("transformer.json");
  await (await pending).saveAs(file);
  const map = JSON.parse((await import("node:fs")).readFileSync(file, "utf8"));
  expect(map.edges.length).toBeGreaterThan(0);
  for (const node of map.nodes) {
    expect(node.quote.length).toBeGreaterThan(15);
    expect(map.source).toContain(node.quote);
  }
  expect(texts).toHaveLength(map.nodes.length);
  expect(map.componentCount).toBe(1);
  for (const score of ["28.4", "41.0"]) {
    const matches = map.nodes.filter((n: { text: string }) =>
      n.text.includes(score),
    );
    expect(matches.length).toBeGreaterThan(0);
    for (const matched of matches)
      expect(
        matched.refs.some((r: number) =>
          map.blocks[r - 1].text.replace(/\s+/g, "").includes(score),
        ),
      ).toBe(true);
  }
  await page.waitForTimeout(400);
  await page.screenshot({ path: test.info().outputPath("paper.png") });
  expect(map.overview.subject).toMatch(/Transformer|Attention/i);
  expect(texts[0]).toMatch(/Transformer/i);
  expect(texts.join(" ")).toMatch(/multi-head/i);
  expect(texts.join(" ")).toContain("28.4");
  expect(texts.join(" ")).toContain("41.0");
  expect(texts.join(" ")).not.toMatch(/Assumption|Objection/);
});
test("local resume sections stay linked to source", async ({ page }) => {
  test.skip(!process.env.RESUME_PDF);
  test.setTimeout(900000);
  await page.getByText("New map").click();
  await page.getByLabel("Analyze PDFs and DOCX files automatically").uncheck();
  await page.getByLabel("Import file").setInputFiles(process.env.RESUME_PDF!);
  await expect(page.locator("textarea")).toHaveValue(/Education/i);
  await page.getByLabel("AI provider").selectOption("1");
  await page.getByRole("button", { name: "Analyze document" }).click();
  await expect(page.locator("dialog [role=status]")).toHaveCount(0, {
    timeout: 850000,
  });
  expect(await page.locator("dialog [role=alert]").allTextContents()).toEqual(
    [],
  );
  await expect(page.locator("dialog")).toHaveCount(0);
  await expect(page.locator(".card .badge").first()).toBeVisible();
  await page.waitForTimeout(400);
  await page.screenshot({ path: test.info().outputPath("resume.png") });
  await page.getByTitle("Export").click();
  const pending = page.waitForEvent("download");
  await page.getByText("Download JSON").click();
  const file = test.info().outputPath("resume.json");
  await (await pending).saveAs(file);
  const map = JSON.parse((await import("node:fs")).readFileSync(file, "utf8"));
  expect(map.edges.length).toBeGreaterThan(0);
  for (const node of map.nodes) {
    expect(map.source).toContain(node.quote);
    expect(node.text).not.toMatch(/linkedin|^engineering\.?$|@/i);
    expect(node.text.length).toBeGreaterThan(11);
  }
});
test("same PDF with Ollama starts a separate analysis each time", async ({
  page,
}) => {
  const doc = await page.context().newPage();
  await doc.setContent("<p>Books help students learn.</p>");
  const file = {
    name: "Lesson.pdf",
    mimeType: "application/pdf",
    buffer: await doc.pdf(),
  };
  await doc.close();
  let runs = 0;
  await page.route("http://localhost:11434/api/generate", (route) => {
    runs++;
    return route.fulfill({
      json: {
        response: JSON.stringify(
          simple(
            runs === 1 ? "Fresh result A" : "Fresh result B",
            "Books help students learn.",
          ),
        ),
      },
    });
  });
  for (const i of [1, 2]) {
    await page.getByText("New map").click();
    await page.getByLabel("AI provider").selectOption("1");
    await page.getByLabel("Import file").setInputFiles(file);
    await expect(page.locator(".details h2")).toHaveText(
      i === 1 ? "Fresh result A" : "Fresh result B",
    );
    await expect(page.locator(".title")).toHaveText(
      i === 1 ? "Lesson.pdf" : "Lesson.pdf (2)",
    );
  }
  expect(runs).toBe(2);
  await page
    .locator("nav button")
    .getByText("Lesson.pdf", { exact: true })
    .click();
  await expect(page.locator(".details h2")).toHaveText("Fresh result A");
  await page.getByText("New map").click();
  await page.getByLabel("Analyze PDFs and DOCX files automatically").uncheck();
  await page.getByLabel("Import file").setInputFiles(file);
  await expect(page.locator("textarea")).toHaveValue(/Books/);
  await page.locator("textarea").fill("user changes");
  await page.getByLabel("Import file").setInputFiles(file);
  await expect(page.locator("textarea")).toHaveValue(/Books/);
  expect(runs).toBe(2);
});
test("repeat PDF analysis issues two live Qwen requests", async ({ page }) => {
  test.skip(!process.env.TEST_OLLAMA);
  test.setTimeout(950000);
  const doc = await page.context().newPage();
  await doc.setContent(
    "<p>Our community voted to open the library on Sundays.</p>",
  );
  const input = process.env.RESUME_PDF || {
    name: "Library.pdf",
    mimeType: "application/pdf",
    buffer: await doc.pdf(),
  };
  await doc.close();
  let requests = 0;
  page.on("request", (request) => {
    if (
      request.url() === "http://localhost:11434/api/generate" &&
      request.method() === "POST" &&
      request.postDataJSON().model === "qwen3:8b"
    )
      requests++;
  });
  let title = "";
  for (const run of [1, 2]) {
    const before = requests;
    await page.getByText("New map").click();
    await expect(page.getByLabel("AI provider")).toHaveValue("1");
    await page.getByLabel("Import file").setInputFiles(input);
    await expect(page.getByRole("status")).toContainText("qwen3:8b");
    await expect(page.locator("textarea")).toBeHidden();
    await expect(page.locator("dialog [role=status]")).toHaveCount(0, {
      timeout: 850000,
    });
    expect(await page.locator("dialog [role=alert]").allTextContents()).toEqual(
      [],
    );
    await expect(page.locator("dialog")).toHaveCount(0);
    await expect(page.locator(".card .badge").first()).toBeVisible();
    await expect(page.locator(".analysis-info")).toContainText("New analysis");
    expect(requests).toBeGreaterThan(before);
    console.log("Upload", run, "made", requests - before, "Qwen request(s)");
    if (run === 1) title = await page.locator(".title").innerText();
    else await expect(page.locator(".title")).toHaveText(title + " (2)");
  }
  await page.getByText("Saved locally").waitFor({ state: "attached" });
  await page.reload();
  await expect(page.locator("nav button")).toHaveCount(5);
  await expect(page.locator(".title")).toHaveText(title + " (2)");
});
test("DOCX preview, automatic analysis and source highlighting", async ({
  page,
}) => {
  const file = "tests/fixtures/library.docx";
  const claim = "The library should stay open on Sundays.";
  let requests = 0;
  await page.route("http://localhost:11434/api/generate", (route) => {
    requests++;
    expect(route.request().postDataJSON().prompt).toContain(claim);
    return route.fulfill({
      json: {
        response: JSON.stringify(simple("Open Sundays", claim, 2)),
      },
    });
  });
  await page.getByText("New map").click();
  const auto = page.getByLabel("Analyze PDFs and DOCX files automatically");
  await auto.uncheck();
  const picker = page.getByLabel("Import file");
  await expect(picker).toHaveAttribute("accept", /\.docx/);
  await picker.setInputFiles(file);
  await expect(page.locator("textarea")).toHaveValue(
    /Library hours\s+The library should stay open on Sundays\.\s+Student feedback\s+Students need a quiet space for weekend study\.\s+Day\s+Visitors\s+Sunday\s+125/,
  );
  expect(requests).toBe(0);
  await auto.check();
  await picker.setInputFiles(file);
  await expect(page.locator(".title")).toHaveText("library.docx");
  expect(requests).toBe(1);
  await page.getByText("View in source").click();
  await expect(page.locator("mark")).toHaveText(claim);
});
test("invalid DOCX is rejected before analysis", async ({ page }) => {
  await page.getByText("New map").click();
  await page.getByLabel("Import file").setInputFiles({
    name: "bad.DOCX",
    mimeType: "application/octet-stream",
    buffer: Buffer.from("not a Word document"),
  });
  await expect(page.getByRole("alert")).toContainText("unprotected DOCX");
  await expect(
    page.getByRole("button", { name: "Analyze document" }),
  ).toBeDisabled();
});
test("deep analysis, edge inspection and safe reanalysis", async ({ page }) => {
  const data = simple(
    "Sunday opening",
    "Opening the library on Sunday improves access.",
  );
  data.concepts.push({
    ...data.concepts[0],
    type: "Public benefit",
    title: "Reading access",
    summary: "Students get extra reading time.",
  });
  const response = (prompt: string) => {
    if (prompt.includes("Independently review")) return { issues: [] };
    if (prompt.includes("Write one card"))
      return {
        cards: data.concepts.map((c, i) => ({
          ...c,
          description: c.summary,
          id: i + 1,
        })),
      };
    if (prompt.includes("Synthesize one"))
      return { root: 1, featured: [1], merges: [], extra: [] };
    if (prompt.includes("Discover meaningful"))
      return {
        links: [
          {
            source: 1,
            target: 2,
            label: "enables",
            explanation: "The extra opening day gives students reading time.",
            inferred: true,
          },
        ],
      };
    if (prompt.includes("Identify document type")) return overview;
    return data;
  };
  await page.route("http://localhost:11434/api/generate", (route) =>
    route.fulfill({
      json: {
        response: JSON.stringify(
          response(route.request().postDataJSON().prompt),
        ),
      },
    }),
  );
  await page.getByText("New map").click();
  await page.getByLabel("Analysis mode").selectOption("Deep");
  await page
    .locator("textarea")
    .fill(
      "Opening the library on Sunday improves access. Students get extra reading time.",
    );
  await page.getByRole("button", { name: "Analyze document" }).click();
  await expect(page.locator(".details h2")).toHaveText("Sunday opening");
  await expect(page.locator(".details")).toContainText("Source reviewed");
  await expect(page.locator(".react-flow__edge")).toContainText("enables");
  await page.screenshot({ path: test.info().outputPath("deep.png") });
  await page.getByTitle("Inspect relationship").click();
  await expect(page.locator("dialog")).toContainText("extra opening day");
  await page.keyboard.press("Escape");
  await page.getByText("Collapse branch").click();
  await expect(page.locator(".card")).toHaveCount(1);
  await page.getByText("Expand branch").click();
  await page.getByTitle("Edit node").click();
  await page.getByLabel("Card title").fill("My edited title");
  await page.getByText("Save node").click();
  await page.getByTitle("Inspect relationship").click();
  await expect(page.locator("dialog")).toContainText("Needs review");
  await page.keyboard.press("Escape");
  await page.locator(".title").click();
  await page.getByText("Reanalyze document").click();
  await page.getByRole("button", { name: "Analyze document" }).click();
  await expect(page.locator(".title")).toHaveText("Untitled map (2)");
  await expect(page.locator(".details h2")).toHaveText("Sunday opening");
  await page
    .locator("nav button")
    .getByText("Untitled map", { exact: true })
    .click();
  await expect(page.locator(".details h2")).toHaveText("My edited title");
});

test("cancel an in-flight request and keep the previous map", async ({
  page,
}) => {
  let release!: () => void;
  const hold = new Promise<void>((resolve) => (release = resolve));
  await page.route("http://localhost:11434/api/generate", async (route) => {
    await hold;
    await route
      .fulfill({
        json: {
          response: JSON.stringify(simple("New title", "A delayed analysis.")),
        },
      })
      .catch(() => {});
  });
  await page.getByText("New map").click();
  await page.locator("textarea").fill("A delayed analysis.");
  const started = page.waitForRequest((request) =>
    request.url().endsWith("/api/generate"),
  );
  await page.getByRole("button", { name: "Analyze document" }).click();
  await started;
  await expect(page.locator("dialog [role=status]")).toContainText(
    "Understand and extract",
  );
  await page.getByRole("button", { name: "Cancel" }).click();
  release();
  await expect(page.locator("dialog")).toHaveCount(0);
  await expect(page.locator("nav button")).toHaveCount(3);
  await expect(page.locator(".card")).toHaveCount(7);
});
test("supplementary measurements survive JSON import and open the cited passage separately", async ({
  page,
}) => {
  const source = "The experiment finished. Training took 3.5 days.";
  const data = {
    id: "test",
    updated: 1,
    title: "Study",
    source,
    blocks: [
      {
        id: 1,
        text: source,
        section: "",
        repeated: false,
        start: 0,
        end: source.length,
      },
    ],
    nodes: [
      {
        id: "a",
        type: "Result",
        text: "The experiment finished.",
        quote: source,
        refs: [1],
      },
    ],
    edges: [],
    measurementSuggestions: [{ block: 1, value: "3.5" }],
  };
  await page.getByText("New map").click();
  await page
    .getByLabel("Import file")
    .setInputFiles({
      name: "study.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(data)),
    });
  await expect(page.locator(".title")).toHaveText("Study");
  await expect(page.locator(".card")).toHaveCount(1);
  await expect(page.locator(".card")).not.toContainText("3.5");
  await page.getByText("Measurements to check", { exact: false }).click();
  await page.getByText("3.5 · Passage 1").click();
  await expect(page.locator("mark")).toHaveText(source);
});
