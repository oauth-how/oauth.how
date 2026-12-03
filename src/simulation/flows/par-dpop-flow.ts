import { flowSchema } from "../schema";

const provider = "https://login.example";
const api = "https://library-api.example";
const clientId = "reading-list-spa";
const requestUri =
  "urn:ietf:params:oauth:request_uri:6esc_11ACC5bwc014ltc14eY22c";
const authCode = "dpop_code_8Vm2Kr5Lp9Qx";
const dpopToken = "dpop_at_3Nx7Qw4Zm8Kp";
const dpopProofToken =
  "eyJ0eXAiOiJkcG9wK2p3dCIsImFsZyI6IkVTMjU2IiwiandrIjp7Imt0eSI6IkVDIiwiY3J2IjoiUC0yNTYiLCJ4IjoiLi4uIiwieSI6Ii4uLiJ9fQ.eyJqdGkiOiJ0b2tlbi1wcm9vZi0xIiwiaHRtIjoiUE9TVCIsImh0dSI6Imh0dHBzOi8vbG9naW4uZXhhbXBsZS90b2tlbiIsImlhdCI6MTczNTY4OTYwNX0.<es256-sig>";
const dpopProofApi =
  "eyJ0eXAiOiJkcG9wK2p3dCIsImFsZyI6IkVTMjU2IiwiandrIjp7Imt0eSI6IkVDIiwiY3J2IjoiUC0yNTYiLCJ4IjoiLi4uIiwieSI6Ii4uLiJ9fQ.eyJqdGkiOiJhcGktcHJvb2YtMiIsImh0bSI6IkdFVCIsImh0dSI6Imh0dHBzOi8vbGlicmFyeS1hcGkuZXhhbXBsZS92MS9zYXZlZC1ib29rcyIsImF0aCI6Ilh6OV9rTDJwUW00VnJ5OGhKc2xDIiwiaWF0IjoxNzM1Njg5NjA3fQ.<es256-sig>";
const json = (value: unknown) => JSON.stringify(value, null, 2);

const rfc = (number: number, section: string) => ({
  label: `RFC ${number} §${section}`,
  url: `https://www.rfc-editor.org/rfc/rfc${number}.html#section-${section}`,
});

export const parDpopFlow = flowSchema.parse({
  id: "par-dpop-flow",
  title: "PAR + DPoP-Bound API Call (RFC 9126 & RFC 9449)",
  participants: [
    { id: "client", label: "Reading List client", shortLabel: "Client" },
    { id: "browser", label: "Mina’s browser", shortLabel: "Browser" },
    {
      id: "authorization-server",
      label: "Authorization server",
      shortLabel: "Auth server",
    },
    { id: "api", label: "Library API", shortLabel: "API" },
  ],
  events: [
    {
      id: "par-request",
      from: "client",
      to: "authorization-server",
      kind: "http-request",
      channel: "back-channel",
      title: "Push authorization parameters to /par",
      explanation:
        "Instead of putting scopes, redirect_uri, and PKCE parameters in a browser query string, the client posts them directly to the Pushed Authorization Request endpoint over TLS.",
      security:
        "PAR guarantees request integrity and confidentiality before the browser ever visits /authorize.",
      request: {
        method: "POST",
        url: `${provider}/par`,
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: clientId,
          response_type: "code",
          redirect_uri: "https://reading-list.example/oauth/callback",
          scope: "books:read",
          code_challenge: "cuP8PtQCuYvuX1Q8SvpKqsZx96-n56TR_nk4jGiG6QA",
          code_challenge_method: "S256",
          dpop_jkt: "0ZcOCORZNYy-DWpqq30jZyJGHTN0d2HglBV3uiguA4I",
        }).toString(),
      },
      references: [rfc(9126, "2.1"), rfc(9449, "10")],
    },
    {
      id: "par-response",
      from: "authorization-server",
      to: "client",
      kind: "http-response",
      channel: "back-channel",
      title: "Return single-use request_uri handle",
      explanation:
        "The authorization server validates the pushed parameters, stores them briefly, and returns an opaque, short-lived request_uri reference.",
      security:
        "The request_uri expires quickly (here 60 seconds) and is bound to the submitting client_id.",
      response: {
        status: 201,
        reason: "Created",
        headers: {
          "Cache-Control": "no-store",
          "Content-Type": "application/json",
        },
        body: json({
          request_uri: requestUri,
          expires_in: 60,
        }),
      },
      references: [rfc(9126, "2.2")],
    },
    {
      id: "front-channel-par-authorize",
      from: "browser",
      to: "authorization-server",
      kind: "http-request",
      channel: "browser",
      title: "Redirect browser to /authorize with only request_uri",
      explanation:
        "Mina’s browser navigates to /authorize carrying only client_id and request_uri. After Mina signs in and approves, the server redirects back with an authorization code.",
      security:
        "No scopes, state, or PKCE parameters are exposed or tamperable in the browser address bar.",
      request: {
        method: "GET",
        url: `${provider}/authorize?${new URLSearchParams({
          client_id: clientId,
          request_uri: requestUri,
        }).toString()}`,
        headers: { Accept: "text/html" },
      },
      references: [rfc(9126, "4")],
    },
    {
      id: "dpop-token-request",
      from: "client",
      to: "authorization-server",
      kind: "http-request",
      channel: "back-channel",
      title: "Exchange code with a signed DPoP proof header",
      explanation:
        "The client redeems the authorization code and attaches a freshly signed DPoP proof JWT proving possession of its private key for POST https://login.example/token.",
      security:
        "The DPoP proof binds the token request to the client’s asymmetric key pair (jwk thumbprint).",
      request: {
        method: "POST",
        url: `${provider}/token`,
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          DPoP: dpopProofToken,
        },
        body: new URLSearchParams({
          grant_type: "authorization_code",
          client_id: clientId,
          code: authCode,
          redirect_uri: "https://reading-list.example/oauth/callback",
          code_verifier: "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk",
        }).toString(),
      },
      references: [rfc(9449, "5")],
    },
    {
      id: "dpop-token-response",
      from: "authorization-server",
      to: "client",
      kind: "http-response",
      channel: "back-channel",
      title: "Issue sender-constrained DPoP access token",
      explanation:
        "After verifying PKCE and the DPoP proof signature, the server issues an access token with token_type DPoP whose cnf.jkt claim matches the client’s public key thumbprint.",
      security:
        "Unlike a Bearer token, this access token is useless if exfiltrated without the client’s private key.",
      response: {
        status: 200,
        reason: "OK",
        headers: {
          "Cache-Control": "no-store",
          "Content-Type": "application/json",
        },
        body: json({
          token_type: "DPoP",
          access_token: dpopToken,
          expires_in: 600,
          scope: "books:read",
        }),
      },
      references: [rfc(9449, "5"), rfc(9449, "6.1")],
    },
    {
      id: "dpop-api-request",
      from: "client",
      to: "api",
      kind: "http-request",
      channel: "back-channel",
      title: "Call Library API with DPoP token and fresh proof",
      explanation:
        "To read Mina’s saved books, the client sends Authorization: DPoP <token> alongside a fresh DPoP proof signed for GET https://library-api.example/v1/saved-books that includes the access token hash (ath).",
      security:
        "The API verifies the proof’s htm, htu, jti, ath, and that its jwk thumbprint matches the access token’s cnf.jkt.",
      request: {
        method: "GET",
        url: `${api}/v1/saved-books`,
        headers: {
          Authorization: `DPoP ${dpopToken}`,
          DPoP: dpopProofApi,
          Accept: "application/json",
        },
      },
      references: [rfc(9449, "7")],
    },
  ],
});
