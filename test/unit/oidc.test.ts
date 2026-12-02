import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { oidcFlow } from "../../src/simulation/flows/oidc-authorization-code";
import { formatRequest } from "../../src/simulation/http";

const event = (id: string) => {
  const found = oidcFlow.events.find((entry) => entry.id === id);
  if (!found) throw new Error(`Missing fixture event ${id}`);
  return found;
};

describe("OpenID Connect Authorization Code + PKCE fixture", () => {
  it("recomputes S256 and keeps openid scope, state, nonce, and code consistent", () => {
    const authorization = event("authorize").request!;
    const callback = event("callback").request!;
    const exchange = event("exchange").request!;
    const parameters = new URLSearchParams(exchange.body);
    const verifier = parameters.get("code_verifier")!;

    expect(verifier).toMatch(/^[A-Za-z0-9._~-]{43,128}$/);
    expect(
      createHash("sha256").update(verifier, "ascii").digest("base64url"),
    ).toBe(authorization.query?.code_challenge);
    expect(authorization.query?.scope?.split(" ")).toContain("openid");
    expect(authorization.query?.nonce).toBeTruthy();
    expect(callback.query?.state).toBe(authorization.query?.state);
    expect(parameters.get("code")).toBe(callback.query?.code);
    expect(parameters.get("redirect_uri")).toBe(
      authorization.query?.redirect_uri,
    );

    const browserEvents = oidcFlow.events.filter(
      ({ channel }) => channel === "browser",
    );
    expect(JSON.stringify(browserEvents)).not.toContain(verifier);
    expect(JSON.stringify(browserEvents)).not.toContain("code_verifier");
  });

  it("matches ID token header kid, issuer, audience, nonce, and UserInfo sub", () => {
    const authorization = event("authorize").request!;
    const tokenResponse = event("issue").response!;
    const jwksResponse = event("jwks").response!;
    const userinfoResponse = event("userinfo-response").response!;

    expect(tokenResponse.headers).toMatchObject({
      "Cache-Control": "no-store",
      Pragma: "no-cache",
    });

    const tokenBody = JSON.parse(tokenResponse.body ?? "") as {
      access_token: string;
      id_token: string;
      token_type: string;
    };
    const [encodedHeader, encodedPayload] = tokenBody.id_token.split(".");
    const header = JSON.parse(
      Buffer.from(encodedHeader!, "base64url").toString("utf8"),
    ) as { alg: string; kid: string };
    const payload = JSON.parse(
      Buffer.from(encodedPayload!, "base64url").toString("utf8"),
    ) as { iss: string; sub: string; aud: string; nonce: string };

    const jwks = JSON.parse(jwksResponse.body ?? "") as {
      keys: { kid: string; alg: string }[];
    };
    const userinfo = JSON.parse(userinfoResponse.body ?? "") as { sub: string };

    expect(jwks.keys.some((key) => key.kid === header.kid)).toBe(true);
    expect(payload.iss).toBe("https://login.example");
    expect(payload.aud).toBe(authorization.query?.client_id);
    expect(payload.nonce).toBe(authorization.query?.nonce);
    expect(userinfo.sub).toBe(payload.sub);
    expect(event("userinfo-request").request?.headers?.["Authorization"]).toBe(
      `Bearer ${tokenBody.access_token}`,
    );
  });

  it("pairs each OIDC redirect Location with the browser's next request", () => {
    for (const [redirectId, requestId] of [
      ["start-redirect", "authorize"],
      ["code-redirect", "callback"],
    ]) {
      const response = event(redirectId!).response!;
      const location = new URL(response.headers?.["Location"] ?? "");
      const browserRequest = event(requestId!).request!;
      expect(location.origin + location.pathname).toBe(browserRequest.url);
      expect(Object.fromEntries(location.searchParams)).toEqual(
        browserRequest.query,
      );
      expect(formatRequest(browserRequest)).toContain(
        `GET ${location.pathname}${location.search} HTTP/1.1`,
      );
    }
  });
});
