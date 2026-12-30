import { expect, test } from "@playwright/test";

test("decodes tokens and reports independent signature and claim outcomes", async ({
  page,
}) => {
  await page.goto("/playground/#tokens");
  const lab = page.locator("#tokens");
  const sample = lab.getByRole("combobox", { name: "Sample", exact: true });
  const verify = lab.getByRole("button", { name: "Verify token" });
  const result = lab.getByRole("status");

  await expect(result).toContainText("Decoded values are untrusted");
  await verify.click();
  await expect(result).toContainText("Accepted.");

  await sample.selectOption("tampered");
  await expect(lab.locator(".token-fields")).toContainText("books:write");
  await expect(result).toContainText("Decoded values are untrusted");
  await verify.click();
  await expect(result).toContainText("The signature does not match");

  await sample.selectOption("wrong-audience");
  await verify.click();
  await expect(result).toContainText(
    "The signature is valid. The audience does not include the library API.",
  );

  await sample.selectOption("expired");
  await verify.click();
  await expect(result).toContainText(
    "The signature is valid. The token has expired",
  );
});

test("derives live PKCE S256 challenges in the browser", async ({ page }) => {
  await page.goto("/playground/#pkce-lab");
  const pkceLab = page.locator("#pkce-lab");
  const input = pkceLab.locator("input.pkce-input");
  const status = pkceLab.getByRole("status");

  await expect(input).toBeEnabled();
  await expect(pkceLab).toContainText(
    "code_challenge=cuP8PtQCuYvuX1Q8SvpKqsZx96-n56TR_nk4jGiG6QA",
  );

  await input.fill("short");
  await expect(status).toContainText("Invalid verifier");

  await pkceLab.getByRole("button", { name: "Generate verifier" }).click();
  await expect(status).toContainText("Valid RFC 7636 verifier");
  await expect(pkceLab).toContainText("code_challenge_method=S256");
});

test("compares PASETO v4 and opaque token introspection modes", async ({
  page,
}) => {
  await page.goto("/playground/#tokens");
  const lab = page.locator("#tokens");

  await lab.getByRole("tab", { name: "PASETO (v4)" }).click();
  await lab
    .getByRole("combobox", { name: "PASETO mode" })
    .selectOption("v4-local");
  await expect(lab.locator(".token-fields")).toContainText(
    "Ciphertext is opaque on the wire",
  );
  await lab.getByRole("button", { name: "Decrypt with API key" }).click();
  await expect(lab.getByRole("status")).toContainText("Decrypted & accepted.");
  await expect(lab.locator(".token-fields")).toContainText("usr_mina_92");

  await lab.getByRole("tab", { name: "Opaque + /introspect" }).click();
  await lab
    .getByRole("combobox", { name: "Opaque token state" })
    .selectOption("revoked");
  await lab.getByRole("button", { name: "Call POST /introspect" }).click();
  await expect(lab.getByRole("status")).toContainText("Inactive.");
  await expect(lab.locator(".token-fields")).toContainText('"active": false');
});

test("filters curriculum lessons and opens the in-lesson menu", async ({
  page,
}) => {
  await page.goto("/learn/");
  const filter = page.getByLabel("Filter lessons");
  await expect(filter).toBeVisible();
  await filter.fill("PASETO");
  await expect(page.locator("[data-filter-count]")).toContainText(
    "1 of 28 matching",
  );

  await page.goto("/learn/jwt-paseto-and-opaque-tokens/");
  const menu = page.locator(".lesson-menu");
  await menu.locator("summary").click();
  await expect(menu.locator('a[aria-current="page"]')).toContainText(
    "JWT vs PASETO vs opaque tokens",
  );
});

test("recommends OAuth flows in the Flow Picker and filters reference checklist", async ({
  page,
}) => {
  await page.goto("/playground/#flow-picker");
  const picker = page.locator("#flow-picker");
  const status = picker.getByRole("status");

  await expect(status).toContainText("Authorization Code + PKCE");
  await picker
    .getByRole("button", { name: "Service / daemon (no user)" })
    .click();
  await expect(status).toContainText("Client Credentials Grant");

  await picker.getByRole("button", { name: "Human user" }).click();
  await picker
    .getByRole("button", { name: "TV / CLI / IoT (no browser)" })
    .click();
  await expect(status).toContainText("Device Authorization Grant");

  await page.goto("/reference/#checklist");
  await page.getByLabel("Filter reference").fill("frame-ancestors");
  await expect(page.locator("[data-filter-count]")).toContainText("matching");
  await expect(page.locator(".reference-body")).toContainText(
    "Authorization Server",
  );
});

test("inspects a pasted token and checks its signature locally", async ({
  page,
}) => {
  await page.goto("/playground/#tokens");
  await page.getByRole("link", { name: "Inspect your own token" }).click();
  await expect(page).toHaveURL(/\/tools\/#token-inspector$/);
  const tool = page.locator("#token-inspector");
  const token = tool.getByLabel("Token", { exact: true });
  await tool.getByRole("button", { name: "Load sample JWT" }).click();
  const sample = await token.inputValue();
  await expect(tool.getByLabel("Claims", { exact: true })).toContainText(
    "books:read",
  );
  await expect(tool.locator(".syntax-key").first()).toBeVisible();
  await tool.getByLabel("Expected audience").fill("https://other.example");
  await expect(tool.locator(".workbench-claims")).toContainText(
    "Missing or different from expected",
  );
  await tool.getByRole("button", { name: "Verify signature" }).click();
  await expect(
    tool.getByText("Signature matches the supplied public key."),
  ).toBeVisible();

  await tool.getByRole("button", { name: "Clear" }).click();
  await expect(token).toBeEmpty();
  await token.fill("Bearer " + sample);
  await tool.getByRole("button", { name: "Inspect token" }).click();
  await expect(tool.getByLabel("Claims", { exact: true })).toContainText(
    "books:read",
  );
  await page.reload();
  await expect(token).toBeEmpty();
});
