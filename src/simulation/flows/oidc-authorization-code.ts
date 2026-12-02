import { flowSchema, type HttpResponse } from "../schema";

const client = "https://reading.example";
const provider = "https://login.example";
const redirectUri = `${client}/oidc/callback`;
const scope = "openid profile email";
const pendingCookie = { Cookie: "__Host-reading_oidc=pending_txn_9K2p" };
const state = "pT7xL4mN9qR2vW8zK1cB6f";
const nonce = "nC5vH8jM3wQ7yP2rX9tL4b";
const code = "oidc_ac_8M4nQp2Vx7";
const verifier = "K7pQ2mX9vR4tL8nB3cW6yH1zF5dJ0sA4gU7eN2rT9kM";
const challenge = "_EMTnP_UMhzA2Ro6txmF41oTTQjxu0PLZCx-pvb0RSA";
const accessToken = "oidc_at_5R9vKm3Lp2Q8";
const keyId = "op-2026-rs256-1";
const idToken =
  "eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCIsImtpZCI6Im9wLTIwMjYtcnMyNTYtMSJ9." +
  "eyJpc3MiOiJodHRwczovL2xvZ2luLmV4YW1wbGUiLCJzdWIiOiJ1c3JfbWluYV85MiIsImF1ZCI6InJlYWRpbmctbGlzdCIsImV4cCI6MTc0NTQxMTQwMCwiaWF0IjoxNzQ1NDA5NjAwLCJhdXRoX3RpbWUiOjE3NDU0MDk1OTUsIm5vbmNlIjoibkM1dkg4ak0zd1E3eVAyclg5dEw0YiJ9." +
  "demo_rs256_signature_value";

const authorizeQuery = {
  response_type: "code",
  client_id: "reading-list",
  redirect_uri: redirectUri,
  scope,
  state,
  nonce,
  code_challenge: challenge,
  code_challenge_method: "S256",
};

const callbackQuery = { code, state };
const withQuery = (url: string, query: Record<string, string>) =>
  `${url}?${new URLSearchParams(query)}`;
const redirect = (location: string, status: 302 | 303): HttpResponse => ({
  status,
  reason: status === 302 ? "Found" : "See Other",
  headers: { Location: location, "Cache-Control": "no-store" },
});
const json = (value: unknown) => JSON.stringify(value, null, 2);

const oidc = (section: string, title: string) => ({
  label: `OpenID Connect Core §${section} · ${title}`,
  url: `https://openid.net/specs/openid-connect-core-1_0.html#${section}`,
});
const rfc = (number: number, section: string) => ({
  label: `RFC ${number} §${section}`,
  url: `https://www.rfc-editor.org/rfc/rfc${number}.html#section-${section}`,
});

export const oidcFlow = flowSchema.parse({
  id: "oidc-authorization-code",
  title: "OpenID Connect Authorization Code + PKCE",
  participants: [
    { id: "browser", label: "User’s browser", shortLabel: "Browser" },
    { id: "client", label: "Relying party (Client)", shortLabel: "Client" },
    {
      id: "authorization-server",
      label: "OpenID Provider",
      shortLabel: "Provider",
    },
  ],
  events: [
    {
      id: "start",
      from: "browser",
      to: "client",
      kind: "http-request",
      channel: "browser",
      title: "Start signing in with the library account",
      explanation:
        "Mina clicks Sign in with Library in Reading List. The relying party creates a fresh state, nonce, and PKCE verifier, derives the S256 challenge, and binds them to a short-lived browser transaction cookie.",
      security:
        "Generate fresh cryptographic randomness for state, nonce, and the PKCE verifier on every sign-in attempt so callbacks and ID tokens cannot be replayed.",
      request: {
        method: "GET",
        url: `${client}/sign-in`,
        headers: pendingCookie,
      },
      references: [
        oidc("AuthRequest", "Authentication Request"),
        rfc(7636, "4.1"),
      ],
    },
    {
      id: "start-redirect",
      from: "client",
      to: "browser",
      kind: "redirect",
      channel: "browser",
      title: "Redirect to the OpenID Provider with openid scope and nonce",
      explanation:
        "Reading List redirects Mina’s browser to the provider’s authorization endpoint. Including openid in scope requests an ID token, and nonce binds that future ID token to this browser transaction.",
      security:
        "The PKCE verifier stays on the relying party backend; only the S256 challenge, state, and nonce travel through the browser.",
      response: redirect(
        withQuery(`${provider}/authorize`, authorizeQuery),
        302,
      ),
      references: [
        oidc("AuthRequest", "Authentication Request"),
        rfc(7636, "4.3"),
      ],
    },
    {
      id: "authorize",
      from: "browser",
      to: "authorization-server",
      kind: "http-request",
      channel: "browser",
      title: "Send the OpenID authentication request",
      explanation:
        "The browser follows the redirect to login.example. The OpenID Provider validates the client_id, exact redirect_uri, openid scope, and PKCE challenge.",
      security:
        "If redirect_uri does not match a registered URI for reading-list, the provider must stop and must not redirect the browser.",
      request: {
        method: "GET",
        url: `${provider}/authorize`,
        query: authorizeQuery,
      },
      references: [
        oidc("AuthRequestValidation", "Authentication Request Validation"),
        rfc(9700, "2.1"),
      ],
    },
    {
      id: "sign-in",
      from: "browser",
      to: "authorization-server",
      kind: "authentication",
      channel: "browser",
      title: "Authenticate Mina at the OpenID Provider",
      explanation:
        "The OpenID Provider verifies Mina’s identity with her passkey or password and records the authentication time (auth_time). Reading List never sees her credentials.",
      security:
        "Separating authentication into the OpenID Provider keeps credentials out of every relying party.",
      references: [oidc("AuthRequest", "End-User Authentication")],
    },
    {
      id: "consent",
      from: "browser",
      to: "authorization-server",
      kind: "consent",
      channel: "browser",
      title: "Approve profile and email claims",
      explanation:
        "Mina confirms that Reading List may receive her identity and profile/email claims requested via the openid, profile, and email scopes.",
      security:
        "Request only the identity scopes needed for the application experience.",
      references: [oidc("ScopeClaims", "Requesting Claims using Scope Values")],
    },
    {
      id: "code-redirect",
      from: "authorization-server",
      to: "browser",
      kind: "redirect",
      channel: "browser",
      title: "Redirect back with an authorization code",
      explanation:
        "The OpenID Provider issues a single-use authorization code bound to the client, redirect URI, PKCE challenge, and nonce, and redirects Mina’s browser back to Reading List.",
      security:
        "No ID token or access token appears in the browser URL when using the Authorization Code flow.",
      response: redirect(withQuery(redirectUri, callbackQuery), 303),
      references: [oidc("AuthResponse", "Authentication Response")],
    },
    {
      id: "callback",
      from: "browser",
      to: "client",
      kind: "http-request",
      channel: "browser",
      title: "Deliver the callback code to Reading List",
      explanation:
        "Mina’s browser returns to /oidc/callback with code and state. Reading List confirms state matches the pending browser transaction cookie before redeeming the code.",
      security:
        "Reject callbacks whose state is missing or does not match the browser’s pending sign-in transaction.",
      request: {
        method: "GET",
        url: redirectUri,
        query: callbackQuery,
        headers: pendingCookie,
      },
      references: [
        oidc("AuthResponseValidation", "Authentication Response Validation"),
        rfc(9700, "2.1"),
      ],
    },
    {
      id: "exchange",
      from: "client",
      to: "authorization-server",
      kind: "http-request",
      channel: "back-channel",
      title: "Redeem the code and PKCE verifier at /token",
      explanation:
        "Reading List’s backend authenticates to the token endpoint over direct TLS and presents the authorization code, redirect_uri, and saved code_verifier.",
      security:
        "Both client authentication and the PKCE verifier bind this back-channel redemption to the original sign-in request.",
      request: {
        method: "POST",
        url: `${provider}/token`,
        headers: {
          Authorization: "Basic cmVhZGluZy1saXN0OmRlbW8tY2xpZW50LXNlY3JldA==",
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          grant_type: "authorization_code",
          code,
          redirect_uri: redirectUri,
          code_verifier: verifier,
        }).toString(),
      },
      references: [oidc("TokenRequest", "Token Request"), rfc(7636, "4.5")],
    },
    {
      id: "issue",
      from: "authorization-server",
      to: "client",
      kind: "token-issuance",
      channel: "back-channel",
      title: "Return the ID token and UserInfo access token",
      explanation:
        "After verifying the client, code, and PKCE challenge, the OpenID Provider returns a signed JWT id_token alongside an access_token scoped for UserInfo.",
      security:
        "Token responses must include Cache-Control: no-store and Pragma: no-cache.",
      response: {
        status: 200,
        reason: "OK",
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": "no-store",
          Pragma: "no-cache",
        },
        body: json({
          access_token: accessToken,
          token_type: "Bearer",
          expires_in: 600,
          scope,
          id_token: idToken,
        }),
      },
      references: [
        oidc("TokenResponse", "Token Response"),
        oidc("IDToken", "ID Token"),
      ],
    },
    {
      id: "jwks",
      from: "client",
      to: "authorization-server",
      kind: "http-request",
      channel: "back-channel",
      title: "Fetch the provider’s public signing keys (JWKS)",
      explanation:
        "Reading List looks up the signing key matching kid op-2026-rs256-1 from the jwks_uri published in /.well-known/openid-configuration (or uses its cached copy).",
      security:
        "Cache JWKS responses respecting HTTP caching headers and refresh when an unknown kid appears during key rotation.",
      request: {
        method: "GET",
        url: `${provider}/jwks.json`,
      },
      response: {
        status: 200,
        reason: "OK",
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": "public, max-age=3600",
        },
        body: json({
          keys: [
            {
              kty: "RSA",
              use: "sig",
              alg: "RS256",
              kid: keyId,
              n: "demo_modulus_base64url",
              e: "AQAB",
            },
          ],
        }),
      },
      references: [oidc("Signing", "Signing"), rfc(7517, "5")],
    },
    {
      id: "validate-id-token",
      from: "client",
      to: "client",
      kind: "token-validation",
      channel: "local",
      title: "Validate the ID token signature, claims, and nonce",
      explanation:
        "Reading List verifies the RS256 signature with the provider’s public key, then checks iss === https://login.example, aud includes reading-list, exp is in the future, and nonce matches the browser’s pending sign-in transaction.",
      security:
        "Never skip signature or claim verification, and never trust an ID token whose nonce does not match the initiating browser session.",
      references: [oidc("IDTokenValidation", "ID Token Validation")],
    },
    {
      id: "userinfo-request",
      from: "client",
      to: "authorization-server",
      kind: "http-request",
      channel: "back-channel",
      title: "Request fresh profile claims from /userinfo",
      explanation:
        "Reading List presents the Bearer access token to the UserInfo endpoint to retrieve Mina’s current name and verified email address.",
      security:
        "Send the access token—never the ID token—in the Authorization: Bearer header to UserInfo.",
      request: {
        method: "GET",
        url: `${provider}/userinfo`,
        headers: { Authorization: `Bearer ${accessToken}` },
      },
      references: [oidc("UserInfoRequest", "UserInfo Request")],
    },
    {
      id: "userinfo-response",
      from: "authorization-server",
      to: "client",
      kind: "http-response",
      channel: "back-channel",
      title: "Return profile claims and verify sub matches",
      explanation:
        "The OpenID Provider returns Mina’s claims. Reading List confirms that userinfo.sub (usr_mina_92) exactly matches the sub claim in the validated ID token.",
      security:
        "Per OpenID Connect Core §5.3.4, if the UserInfo sub does not match the ID token sub, the relying party must reject the response to prevent token substitution.",
      response: {
        status: 200,
        reason: "OK",
        headers: { "Content-Type": "application/json" },
        body: json({
          sub: "usr_mina_92",
          name: "Mina Alvarez",
          email: "mina@reading.example",
          email_verified: true,
        }),
      },
      references: [oidc("UserInfoResponse", "UserInfo Response")],
    },
    {
      id: "session-redirect",
      from: "client",
      to: "browser",
      kind: "redirect",
      channel: "browser",
      title: "Create the local app session and redirect to /account",
      explanation:
        "Now that Mina’s identity is verified, Reading List establishes its own local session cookie for usr_mina_92 and redirects the browser to a clean account URL.",
      security:
        "The ID token proves the sign-in event; Reading List manages its own application session afterward and strips callback parameters from the URL.",
      response: {
        ...redirect(`${client}/account`, 303),
        headers: {
          Location: `${client}/account`,
          "Set-Cookie":
            "__Host-reading_session=demo_session_Mina92; Path=/; HttpOnly; Secure; SameSite=Lax",
          "Cache-Control": "no-store",
          "Referrer-Policy": "no-referrer",
        },
      },
      references: [
        oidc("IDTokenValidation", "ID Token Validation"),
        rfc(9700, "4.2.4"),
      ],
    },
  ],
} satisfies import("../schema").Flow);
