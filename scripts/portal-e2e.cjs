const { chromium } = require("playwright-core");
const fs = require("node:fs");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const p = await browser.newPage({ reducedMotion: "reduce" });
  const root = "http://127.0.0.1:8011",
    web = "http://127.0.0.1:3011";
  p.setDefaultTimeout(55000);
  const btn = (name) => p.getByRole("button", { name, exact: true }).last();
  const fields = async () =>
    console.log(
      await p
        .locator("input:visible,select:visible,textarea:visible,button:visible")
        .evaluateAll((els) =>
          els
            .map((e) => e.id || e.innerText.trim() || e.ariaLabel)
            .filter(Boolean)
            .slice(-23),
        ),
    );
  const go = (url) => p.goto(url, { waitUntil: "domcontentloaded" });
  p.on("pageerror", (e) => console.log(e.message.slice(0, 120)));
  try {
    assert.equal(
      (await p.request.get(web + "/api/inventory/events")).status(),
      204,
      "Laravel bridge is not active",
    );
    assert.equal(
      (await p.request.get(root + "/api/v1/products")).status(),
      200,
    );
    await go(root + "/admin/login");
    await p.locator("input[type=email]").fill("owner@example.test");
    await p
      .locator("input[type=password]")
      .fill(fs.readFileSync("outputs/e2e/.env.password", "utf8").trim());
    await btn("Sign in").click();
    await p.waitForURL(root + "/admin", { waitUntil: "domcontentloaded" });
    await go(root + "/admin/exhibits");
    const settings = btn("Hero and animation settings");
    const api = async (path) => {
      const response = await p.request.get(web + "/api/" + path);
      assert.equal(response.status(), 200);
      return response.json();
    };
    const hero = await api("hero-config");
    const studies = await api("exhibition");
    assert.equal(studies.length, 25);
    assert.deepEqual(
      studies,
      await (await p.request.get(root + "/api/v1/exhibits")).json(),
    );
    const duration = hero.duration === 13 ? 12 : 13;
    await settings.click();
    const seconds = p.locator('[id="mountedActionSchema0.duration"]');
    await seconds.fill(String(duration));
    await btn("Submit").click();
    await seconds.waitFor({ state: "hidden" });
    assert.equal((await api("hero-config")).duration, duration);
    await settings.click();
    await seconds.fill(String(hero.duration));
    await btn("Submit").click();
    await seconds.waitFor({ state: "hidden" });
    assert.equal((await api("hero-config")).duration, hero.duration);
    console.log("25 studies and reversible animation changes verified");
    await go(root + "/admin/products");
    await p.waitForFunction(
      () => window.Livewire && window.Livewire.all().length > 0,
    );
    await btn("Add product").click();
    await p.locator("select:visible").last().waitFor({ timeout: 20000 });
    const id = "test-" + Date.now();
    const input = (name) =>
      p.locator('[id="mountedActionSchema0.' + name + '"]');
    await input("type").selectOption("Gemstone");
    await p.locator('input[id$=".carats"]:visible').fill("1.72");
    await input("name").fill("Browser Sapphire " + id);
    await input("slug").fill(id);
    await input("reference").fill(id);
    await input("internal_notes").fill("PRIVATE-FIXTURE");
    await btn("Create").click();
    const row = p.getByRole("row").filter({ hasText: id }).first();
    await row.waitFor();
    console.log("created", id);
    const inventory = async () => {
      const r = await p.request.get(web + "/api/inventory");
      assert.equal(r.status(), 200);
      return r.json();
    };
    assert(!(await inventory()).some((g) => g.slug === id));
    console.log("draft private");
    await go(root + "/admin/media");
    const upload = async (kind) => {
      await btn("Upload media").click();
      await input("kind").selectOption(kind);
      const filename = kind + "-" + id + ".png";
      await p
        .locator("input[type=file]")
        .last()
        .setInputFiles({
          name: filename,
          mimeType: "image/png",
          buffer: fs.readFileSync("public/gem-vault-all/sapphire.png"),
        });
      await p
        .locator(
          '.filepond--item[data-filepond-item-state="processing-complete"]',
        )
        .first()
        .waitFor({ timeout: 25000 });
      await btn("Submit").click();
      const uploaded = p.getByRole("row").filter({ hasText: filename }).first();
      await uploaded.waitFor({ timeout: 20000 });
      console.log("uploaded", filename);
      return uploaded;
    };
    const photo = await upload("photo");
    await photo.getByText("Product links").click();
    await input("position").waitFor();
    const pick = async (key, value) => {
      await input(key).click();
      const search = p
        .locator(
          '.fi-modal-window:visible input[placeholder*="search" i]:visible',
        )
        .last();
      await search.fill(value);
      await p
        .locator(".fi-modal-window:visible")
        .getByText(value, { exact: true })
        .filter({ visible: true })
        .first()
        .click({ timeout: 12000 });
    };
    await pick("product", id);
    await btn("Submit").click();
    await photo.getByText(id, { exact: true }).waitFor({ timeout: 12000 });
    await photo.getByText("Publish settings").click();
    await input("public").click();
    await btn("Submit").click();
    await photo
      .getByText("Public", { exact: true })
      .waitFor({ timeout: 12000 });
    console.log("linked photo");
    await upload("certificate");
    await go(root + "/admin/certificates");
    await btn("Add certificate").click();
    await input("report_number").fill("REPORT-" + id);
    await pick("product_id", id);
    await pick("laboratory_id", "Browser test lab");
    await pick("media_id", "certificate-" + id + ".png");
    await btn("Create").click();
    await p
      .getByRole("row")
      .filter({ hasText: "REPORT-" + id })
      .first()
      .waitFor({ timeout: 18000 });
    console.log("attached report");
    await go(root + "/admin/products");
    const rowClick = (text) =>
      row.getByText(text, { exact: true }).first().click();
    await rowClick("Publish");
    await btn("Confirm").click();
    await row.getByText("Published", { exact: true }).waitFor();
    const listing = (await inventory()).find((g) => g.slug === id);
    assert.equal(listing.status, "Available");
    assert(!JSON.stringify(listing).includes("PRIVATE-FIXTURE"));
    assert(listing.photo?.startsWith("/api/catalogue-media/"));
    const image = await p.request.get(web + listing.photo);
    assert.equal(image.status(), 200);
    assert.deepEqual(
      await image.body(),
      fs.readFileSync("public/gem-vault-all/sapphire.png"),
    );
    const guest = await browser.newPage();
    const restricted = await guest.goto(root + "/admin/products");
    assert(restricted.url().endsWith("/admin/login"));
    await guest.close();
    console.log("media bytes and guest denial verified");
    const detail = web + "/collection/" + id;
    const page = await go(detail);
    assert.equal(page.status(), 200);
    await p
      .getByText("Browser Sapphire " + id, { exact: true })
      .first()
      .waitFor();
    console.log("published and rendered");
    await go(web + "/enquiry?stone=" + id);
    await p.locator("select[name=gemstone]").selectOption(id);
    for (const [name, value] of Object.entries({
      fullName: "Test Person",
      email: "test@example.test",
      phone: "+94000000000",
      country: "Sri Lanka",
      message: "Is the test item available for viewing?",
    }))
      await p.locator('[name="' + name + '"]:visible').fill(value);
    await p.locator("[name=consent]").check();
    await p.waitForTimeout(1300);
    const receipt = p.waitForResponse((r) => r.url() === web + "/api/enquiry");
    await p.locator("form button[type=submit]:visible").last().click();
    const result = await (await receipt).json();
    assert(result.reference, JSON.stringify(result));
    await p.getByText("Enquiry received").waitFor();
    await go(root + "/admin/enquiries");
    await p.getByText(result.reference, { exact: true }).waitFor();
    console.log("enquiry received by admin");
    await go(root + "/admin/products");
    await rowClick("Inventory");
    await p
      .getByText("Update stock", { exact: true })
      .filter({ visible: true })
      .first()
      .click();
    await input("availability").selectOption("Sold");
    await input("reason").fill("Browser test sale");
    await btn("Submit").click();
    await row.getByText("Sold", { exact: true }).waitFor();
    assert.equal((await inventory()).find((g) => g.slug === id).status, "Sold");
    await go(detail);
    await p.getByText("Sold Out", { exact: true }).first().waitFor();
    console.log("sold verified");
  } catch (e) {
    await fields();
    console.log((await p.locator("body").innerText()).slice(-350));
    throw e;
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e.message.slice(0, 450));
  process.exitCode = 1;
});
