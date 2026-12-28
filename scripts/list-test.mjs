// The list (home screen): no layout until asked, a typed filter, checks that
// persist across queries, and "Diagram these" (see browser-test.mjs for the
// server).
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  headless: true,
  ...(process.env.CHROMIUM_PATH
    ? { executablePath: process.env.CHROMIUM_PATH }
    : {}),
});
const base = process.env.STUFFTRACKER_URL || "http://127.0.0.1:8090/";
const errors = [];
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
page.on("pageerror", (e) => errors.push(e.message));
let original;
try {
  const cur = await (await page.request.get(`${base}api/document`)).json();
  original = structuredClone(cur.document);
  const router = cur.document.entities.find((e) => e.id === "router");
  router.properties = [
    { key: "IP address", type: "text", text: "192.168.1.1" },
    { key: "Model", type: "text", text: "UCG Max" },
  ];
  await page.request.put(`${base}api/document`, {
    data: { revision: cur.revision, document: cur.document },
  });
  const all = cur.document.entities;
  const spaces = all.filter((e) => e.kind === "space").map((e) => e.id);

  await page.goto(base);
  await page.waitForFunction(() =>
    document.querySelector("#status").textContent.includes("SQLite connected"),
  );
  // Nothing laid out or drawn: just the list.
  assert.equal(await page.locator(".node").count(), 0);
  assert.ok(await page.locator("#list").isVisible());
  assert.ok(!(await page.locator(".sidebar").isVisible()));
  const rows = () =>
    page
      .locator("#list-rows .list-row")
      .evaluateAll((r) => r.map((x) => x.dataset.row));
  const roots = all.filter((e) => !e.parent).map((e) => e.id);
  // A small inventory opens in full, with its first root inspected.
  assert.deepEqual((await rows()).sort(), all.map((e) => e.id).sort());
  assert.equal(
    await page.locator(".list-row.selected").getAttribute("data-row"),
    roots[0],
  );
  await page.locator('[data-list="collapse"]').click();
  assert.deepEqual(await rows(), roots);
  await page.locator('[data-list="expand"]').click();
  assert.equal((await rows()).length, all.length);
  const query = async (q) => {
    await page.locator("#list-query").fill(q);
  };
  const count = () => page.locator(".list-count").textContent();

  await page.keyboard.press("/");
  assert.equal(
    await page.evaluate(() => document.activeElement.id),
    "list-query",
  );
  await query("router");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Space");
  assert(await page.locator('[data-check="router"]').isChecked());
  await page.locator("#list-kind").selectOption("device");
  await page.locator('[data-check="router"]').check();
  await query("television");
  await page.locator('[data-check="tv"]').check();
  await page.locator('[data-list="review"]').click();
  assert.match(await count(), /2 checked/);
  await page.locator('[data-check="router"]').click();
  assert(!(await rows()).includes("router"));
  await page.locator('[data-list="review"]').click();
  assert.equal(await page.locator("#list-query").inputValue(), "television");
  assert.equal(await page.locator("#list-kind").inputValue(), "device");
  await page.locator('[data-list="reset"]').click();
  await query("is:checked");
  await page.locator('[data-check="tv"]').click();
  assert.deepEqual(await rows(), []);
  assert.match(await count(), /0 of/);
  await page.locator(".list-empty button").click();
  assert.equal((await rows()).length, all.length);

  // kind:space matches every space; check them all.
  await query("kind:space");
  assert.match(
    await count(),
    new RegExp(`${spaces.length} of ${all.length} match`),
  );
  await page.locator('[data-list="check"]').click();
  assert.match(await count(), new RegExp(`${spaces.length} checked`));
  // A detail by key prefix; the row shows that detail.
  await query("ip:192.168");
  const matched = await page
    .locator("#list-rows .list-row:not(.context)")
    .evaluateAll((r) => r.map((x) => x.dataset.row));
  assert.deepEqual(matched, ["router"]);
  assert.match(
    await page.locator('[data-row="router"] .list-facts').textContent(),
    /IP address 192\.168\.1\.1/,
  );
  // Its spaces stay visible around it, dimmed.
  const contextRows = await page
    .locator("#list-rows .list-row.context")
    .evaluateAll((r) => r.map((x) => x.dataset.row));
  assert.ok(contextRows.length >= 1);
  await page.locator('[data-check="router"]').check();
  // Checks persist as the query changes.
  await query('"UCG max" -kind:space');
  assert.match(
    await count(),
    new RegExp(`1 of ${all.length} match · ${spaces.length + 1} checked`),
  );
  await query("is:checked");
  assert.match(await count(), new RegExp(`${spaces.length + 1} of`));
  await query("nothing-is-called-this");
  assert.match(
    await page.locator("#list-rows").textContent(),
    /Nothing matches/,
  );
  await query("");

  // Collapse and expand.
  const root = roots[0];
  await page.locator(`[data-twisty="${root}"]`).click();
  assert.ok(
    !(await rows()).some((id) => all.find((e) => e.id === id).parent === root),
  );
  await page.locator(`[data-twisty="${root}"]`).click();

  // Selecting a row inspects it.
  await query("router");
  await page.locator('[data-row="router"] .list-name').click();
  await page.waitForFunction(() =>
    document.querySelector("#inspector").textContent.includes("UCG Max"),
  );
  // A detail's key button filters the list (not the diagram).
  await page.locator('#inspector [data-has-key="IP address"]').first().click();
  assert.equal(
    await page.locator("#list-query").inputValue(),
    'has:"IP address"',
  );
  assert.equal(await page.locator(".node").count(), 0);

  // Uncheck the spaces again (a checked space brings everything inside it).
  await query("kind:space");
  await page.locator('[data-list="uncheck"]').click();
  assert.match(await count(), / · 1 checked/);
  await query('has:"IP address"');
  // Diagram the checked things only.
  await page.locator('[data-list="diagram"]').click();
  await page.waitForSelector('.node[data-id="router"]');
  const drawn = await page
    .locator(".node")
    .evaluateAll((n) => n.map((x) => x.dataset.id));
  // The checked thing, inside the spaces it sits in, and nothing else.
  assert.deepEqual(
    drawn.filter((id) => !spaces.includes(id)),
    ["router"],
  );
  assert.ok(!(await page.locator("#list").isVisible()));
  // A diagram of the checks opens without the trace bar.
  assert.ok(await page.locator("#focus-bar").isHidden());
  // Back to the list: checks and query are still there.
  await page.locator("#to-list").click();
  assert.ok(await page.locator("#list").isVisible());
  assert.match(await count(), / · 1 checked/);
  assert.equal(
    await page.locator("#list-query").inputValue(),
    'has:"IP address"',
  );
  // A trace opens as a dialog over the list: Back returns to the list with
  // checks untouched; Add puts what it shows into the checks; Keep checks
  // just those.
  await query("router");
  await page.locator('[data-row="router"] .list-name').click();
  await page.locator('#inspector [data-focus="upstream"]').click();
  await page.waitForSelector("#trace-back");
  await page.locator("#trace-back").click();
  assert.ok(await page.locator("#list").isVisible());
  assert.match(await count(), / · 1 checked/);
  await page.locator('#inspector [data-focus="both"]').click();
  await page.waitForSelector("#trace-add");
  const traced = await page
    .locator(".node")
    .evaluateAll((n) =>
      n.filter((x) => !x.classList.contains("space")).map((x) => x.dataset.id),
    );
  assert.ok(traced.length > 1, "router and its neighbours");
  await page.locator("#trace-add").click();
  assert.equal(await page.locator("#trace-add").count(), 0, "dialog closed");
  const kept = await page
    .locator(".node")
    .evaluateAll((n) =>
      n.filter((x) => !x.classList.contains("space")).map((x) => x.dataset.id),
    );
  assert.deepEqual(kept.sort(), traced.sort(), "the same things stay shown");
  assert.ok(await page.locator("#focus-bar").isHidden(), "the bar closes");
  await page.locator("#to-list").click();
  assert.match(await count(), new RegExp(` · ${traced.length} checked`));
  // From a diagram: a trace, then Keep replaces the checks with its things.
  await page.locator('[data-list="clear"]').click();
  await query("router");
  await page.locator('[data-check="router"]').check();
  await page.locator('[data-list="diagram"]').click();
  await page.locator('.node[data-id="router"]').first().click();
  await page.locator('#inspector [data-focus="both"]').click();
  await page.waitForSelector("#trace-keep");
  const up = await page
    .locator(".node")
    .evaluateAll((n) =>
      n.filter((x) => !x.classList.contains("space")).map((x) => x.dataset.id),
    );
  await page.locator("#trace-keep").click();
  await page.locator("#to-list").click();
  assert.match(await count(), new RegExp(` · ${up.length} checked`));
  await query("is:checked -kind:space");
  assert.match(await count(), new RegExp(`^${up.length} of`));
  await query("");

  // Everything is still one click away.
  await page.locator('[data-list="everything"]').click();
  await page.waitForFunction(
    (n) => document.querySelectorAll(".node").length >= n,
    all.length - spaces.length,
  );

  // Phones: the list fills the screen and a tap opens the sheet.
  const phone = await browser.newPage({
    viewport: { width: 390, height: 800 },
    isMobile: true,
    hasTouch: true,
  });
  phone.on("pageerror", (e) => errors.push(e.message));
  await phone.goto(base);
  await phone.waitForSelector("#list-rows .list-row");
  await phone.locator("#list-query").fill("router");
  await phone.locator('[data-row="router"] .list-name').tap();
  await phone.waitForSelector("#sheet:not([hidden])");
  assert.match(await phone.locator("#sheet").textContent(), /UCG Max/);
  // Add inside explicitly, then edit and move the new item on the phone.
  const form = phone.locator("#entity-form");
  const save = phone.locator("#save-document");
  const name = form.locator("[name=name]");
  const parent = form.locator("[name=parent]");
  const submit = form.locator("[type=submit]");
  await phone.locator("#sheet [data-add-inside]").tap();
  assert.equal(await parent.inputValue(), "router");
  await name.fill("Cancelled");
  await phone.locator("#cancel-item").tap();
  assert(await save.isDisabled());
  await phone.locator("#sheet [data-add-inside]").tap();
  assert.equal(await name.inputValue(), "");
  await name.fill("Network tester");
  await submit.tap();
  assert.equal(await phone.locator("#list-query").inputValue(), "");
  const added = phone.locator(".list-row.selected");
  const id = await added.getAttribute("data-row");
  assert.match(await added.textContent(), /Network tester/);
  assert(await save.isEnabled());
  // Hold the first response after the server has accepted the write.
  let resume, accepted;
  const release = new Promise((r) => (resume = r));
  const pending = new Promise((r) => (accepted = r));
  await phone.route(
    "**/api/document",
    async (route) => {
      const response = await route.fetch();
      accepted();
      await release;
      await route.fulfill({ response });
    },
    { times: 1 },
  );
  await save.tap();
  await pending;
  await phone.locator("#sheet [data-edit-item]").tap();
  assert.equal(await parent.locator(`option[value="${id}"]`).count(), 0);
  await name.fill("Cable tester");
  await parent.selectOption("office");
  await submit.tap();
  resume();
  await phone.waitForFunction(
    () => !document.querySelector("#save-document").disabled,
  );
  await save.tap();
  await phone.waitForFunction(() =>
    document.querySelector("#status").textContent.includes("saved"),
  );
  await phone.reload();
  await phone.locator("#list-query").fill("in:office tester");
  await phone.locator(`[data-row="${id}"] .list-name`).tap();
  assert.equal(await phone.locator("#sheet h2").textContent(), "Cable tester");
  await phone.locator('#sheet [data-select-entity="office"]').tap();
  await phone.locator("#sheet [data-edit-item]").tap();
  assert.equal(await parent.locator(`option[value="${id}"]`).count(), 0);
  await phone.locator("#delete-entity").tap();
  assert.match(
    await phone.locator("#delete-message").textContent(),
    /Office.*items inside/,
  );
  await phone.locator("#keep-item").tap();
  await phone.locator("#cancel-item").tap();
  assert(await save.isDisabled());
  assert.equal(await phone.locator(`[data-row="${id}"]`).count(), 1);
  await phone.close();
  assert.deepEqual(errors, []);
  console.log(
    "List checks passed: tree, filters, keyboard selection, review across queries, diagrams, traces, phone add/edit/move, concurrent save and delete cancellation.",
  );
} finally {
  if (original) {
    const cur = await (await page.request.get(`${base}api/document`)).json();
    await page.request.put(`${base}api/document`, {
      data: { revision: cur.revision, document: original },
    });
  }
  await browser.close();
}
