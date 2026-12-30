import { expect, test } from "@playwright/test";

const lessonSlugs = [
  "authentication-vs-authorization",
  "oauth-actors-and-trust-boundaries",
  "authorization-code-pkce",
  "client-credentials-and-device-grant",
  "refresh-tokens-and-grant-lifecycles",
  "endpoints-redirects-and-consent",
  "authentication-with-oidc",
  "id-tokens-claims-and-nonce",
  "discovery-jwks-and-userinfo",
  "access-id-and-refresh-tokens",
  "jwt-paseto-and-opaque-tokens",
  "jws-and-jwe",
  "introspection-expiration-and-revocation",
  "key-management-and-rotation",
  "scopes-and-permissions",
  "rbac-and-abac",
  "audience-consent-and-least-privilege",
  "state-csrf-and-code-interception",
  "redirect-uri-validation",
  "token-theft-replay-and-rotation",
  "issuer-and-audience-checks",
  "deprecated-and-discouraged-flows",
  "clickjacking-and-frame-ancestors",
  "pushed-authorization-requests-par",
  "browser-based-clients-bff-vs-spa",
  "token-exchange-dpop-and-mtls",
  "federation-and-multi-tenancy",
  "oauth-metadata-and-interoperability",
];

test("follows the system theme and preserves manual choices across pages", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  const root = page.locator("html");
  const header = page.locator(".site-header");
  const footer = page.locator(".site-footer");
  const compactDemo = page.locator(".simulation-compact");
  await expect(root).toHaveCSS("background-color", "rgb(11, 18, 34)");
  await expect(header).toHaveCSS("background-color", "rgb(16, 27, 47)");
  await expect(footer).toHaveCSS("background-color", "rgb(16, 27, 47)");
  await expect(compactDemo.locator(".diagram-pane")).toHaveCSS(
    "background-color",
    "rgb(16, 23, 42)",
  );
  await expect(header.locator(".wordmark-dark")).toBeVisible();
  await expect(header.locator(".wordmark-light")).toBeHidden();
  await expect(footer.locator(".wordmark-dark")).toBeVisible();
  await expect(footer.locator(".wordmark-light")).toBeHidden();

  await page.emulateMedia({ colorScheme: "light" });
  await expect(root).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await expect(header).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await expect(footer).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await expect(compactDemo).toHaveCSS("border-top-color", "rgb(16, 23, 42)");
  await expect(compactDemo.locator(".diagram-pane")).toHaveCSS(
    "background-color",
    "rgb(248, 250, 252)",
  );
  await expect(header.locator(".wordmark-light")).toBeVisible();
  await expect(header.locator(".wordmark-dark")).toBeHidden();
  await expect(footer.locator(".wordmark-light")).toBeVisible();
  await expect(footer.locator(".wordmark-dark")).toBeHidden();

  const darkToggle = page.getByRole("button", { name: "Switch to dark mode" });
  await darkToggle.press("Enter");
  await expect(root).toHaveCSS("background-color", "rgb(11, 18, 34)");
  await expect(header).toHaveCSS("background-color", "rgb(16, 27, 47)");
  await expect(footer).toHaveCSS("background-color", "rgb(16, 27, 47)");
  await expect(header.locator(".wordmark-dark")).toBeVisible();
  await expect(footer.locator(".wordmark-dark")).toBeVisible();

  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("link", { name: "Learn" })
    .click();
  await expect(root).toHaveCSS("background-color", "rgb(11, 18, 34)");
  await expect(header).toHaveCSS("background-color", "rgb(16, 27, 47)");
  await expect(footer).toHaveCSS("background-color", "rgb(16, 27, 47)");

  await page.emulateMedia({ colorScheme: "dark" });
  await page.getByRole("button", { name: "Switch to light mode" }).click();
  await page.reload();
  await expect(root).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await expect(header).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await expect(footer).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await expect(header.locator(".wordmark-light")).toBeVisible();
  await expect(header.locator(".wordmark-dark")).toBeHidden();
  await expect(footer.locator(".wordmark-light")).toBeVisible();
  await expect(footer.locator(".wordmark-dark")).toBeHidden();

  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("link", { name: "Playground" })
    .click();
  await expect(page.locator("#pkce .simulation")).toHaveCSS(
    "border-top-color",
    "rgb(16, 23, 42)",
  );
  await expect(page.locator("#pkce .simulation .diagram-pane")).toHaveCSS(
    "background-color",
    "rgb(248, 250, 252)",
  );
  await expect(page.locator("#tokens .token-inspector")).toHaveCSS(
    "border-top-color",
    "rgb(16, 23, 42)",
  );
  await expect(page.locator("#tokens .token-fields pre").first()).toHaveCSS(
    "background-color",
    "rgb(248, 250, 252)",
  );
});

test("serves all lesson directory indexes with production canonicals and a sitemap", async ({
  page,
  request,
}) => {
  await page.goto("/learn/");
  for (const slug of lessonSlugs) {
    const route = `/learn/${slug}/`;
    await expect(page.locator(`main a[href="${route}"]`)).toBeVisible();
    const response = await request.get(route);
    expect(response.status()).toBe(200);
    expect(await response.text()).toContain(
      `rel="canonical" href="https://oauth.how${route}"`,
    );
  }
  const sitemapIndex = await (await request.get("/sitemap-index.xml")).text();
  expect(sitemapIndex).toContain("https://oauth.how/sitemap-0.xml");
  const sitemap = await (await request.get("/sitemap-0.xml")).text();
  for (const slug of lessonSlugs)
    expect(sitemap).toContain(`https://oauth.how/learn/${slug}/`);
  expect(sitemap).not.toContain("/404");
  expect(await (await request.get("/robots.txt")).text()).toContain(
    "Sitemap: https://oauth.how/sitemap-index.xml",
  );
  expect((await request.get("/learn/missing-lesson/")).status()).toBe(404);
});

test("reads and inspects the complete PKCE transcript without JavaScript", async ({
  browser,
}) => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  try {
    await page.goto("/learn/authorization-code-pkce/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Authorization Code + PKCE",
    );
    await page.getByText("Read the complete transcript").click();
    const transcript = page.locator(".static-sequence");
    await expect(
      transcript.getByText("Exchange the code and verifier"),
    ).toBeVisible();
    await expect(
      transcript.getByText("HTTP/1.1 200 OK", { exact: false }).first(),
    ).toBeVisible();
    await expect(
      transcript.getByText("Open the saved-books page"),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Play", exact: true }),
    ).toBeDisabled();
  } finally {
    await page.close();
  }
});

test("keeps the homepage and dark-mode playground inside a mobile viewport", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "OAuth explained.",
  );
  await expect(
    page.getByRole("img", { name: "Authorization Code with PKCE preview" }),
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );

  await page.getByRole("link", { name: "Try the playground" }).click();
  const pkce = page.locator("#pkce");
  await expect(
    pkce.getByRole("button", { name: "Play", exact: true }),
  ).toBeInViewport();
  const select = pkce.getByLabel("Jump to step");
  await select.selectOption("7");
  await expect(pkce.locator(".http-message code")).toContainText(
    "code_verifier=",
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
});

test("steps through the compact live flow from the homepage first viewport", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const demo = page.getByRole("region", {
    name: "Interactive Authorization Code with PKCE preview",
  });
  const next = demo.getByRole("button", { name: "Next", exact: true });
  await expect(next).toBeInViewport();
  await expect(
    demo.getByText("HTTP request", { exact: true }),
  ).toBeInViewport();
  await expect(demo.locator(".http-message code")).toContainText(
    "GET /connect/library HTTP/1.1",
  );
  await next.click();
  await expect(demo.getByText("Step 2 of 14")).toBeVisible();
  await expect(demo.getByText("HTTP response", { exact: true })).toBeVisible();
  await expect(demo.locator(".http-message code")).toContainText(
    "Location: https://login.example/authorize",
  );
  await demo.getByRole("button", { name: "Previous", exact: true }).click();
  await expect(demo.getByText("Step 1 of 14")).toBeVisible();
});

test("keeps homepage hero copy and compact demo height stable across all steps", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 860 });
  await page.goto("/");
  const copy = page.locator(".hero-copy");
  const card = page.locator(".simulation-compact");
  const detail = card.locator(".http-message, .preview-explanation");
  const next = card.getByRole("button", { name: "Next", exact: true });
  await expect(next).toBeEnabled();

  const initialCopy = await copy.boundingBox();
  const initialCard = await card.boundingBox();
  const initialDetail = await detail.boundingBox();
  expect(initialCopy).not.toBeNull();
  expect(initialCard).not.toBeNull();
  expect(initialDetail).not.toBeNull();

  for (let step = 2; step <= 14; step += 1) {
    await next.click();
    await expect(card.getByText(`Step ${step} of 14`)).toBeVisible();
    const currentCopy = await copy.boundingBox();
    const currentCard = await card.boundingBox();
    const currentDetail = await detail.boundingBox();
    expect(currentCopy?.y).toBe(initialCopy?.y);
    expect(currentCopy?.height).toBe(initialCopy?.height);
    expect(currentCard?.y).toBe(initialCard?.y);
    expect(currentCard?.height).toBe(initialCard?.height);
    expect(currentDetail?.y).toBe(initialDetail?.y);
    expect(currentDetail?.height).toBe(initialDetail?.height);
  }
});

test("lines up desktop navigation and keeps the tools usable on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 850 });
  await page.goto("/playground/");
  const links = page
    .getByRole("navigation", { name: "Playground sections" })
    .getByRole("link");
  const rows = await links.evaluateAll((items) =>
    items.reduce<number[]>(
      (ys, item) => [...ys, item.getBoundingClientRect().top],
      [],
    ),
  );
  expect(rows).toHaveLength(8);
  expect(new Set(rows.slice(0, 4)).size).toBe(1);
  expect(new Set(rows.slice(4)).size).toBe(1);
  expect(rows[4]).toBeGreaterThan(rows[0] ?? 0);

  await expect(
    page
      .locator("#oidc")
      .getByRole("link", { name: "Try it live with Permesi" }),
  ).toHaveAttribute("href", "https://permesi.oauth.how/");

  const nav = page.getByRole("navigation", { name: "Main navigation" });
  const navBox = await nav.boundingBox();
  const theme = await page.locator(".theme-toggle").boundingBox();
  expect(navBox && theme && theme.x - navBox.x - navBox.width).toBeLessThan(32);
  await nav.getByRole("link", { name: "Tools", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tools");
  await expect(
    page.locator(".terminal-example pre span[style]").first(),
  ).toBeVisible();

  await page.setViewportSize({ width: 360, height: 800 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
});
