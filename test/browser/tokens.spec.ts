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
