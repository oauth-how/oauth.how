import { flowSchema } from "../schema";

const provider = "https://login.example";
const clientId = "reading-list-web";
const rt1 = "rt_gen1_4Kp9Lm2Vx8Qr";
const rt2 = "rt_gen2_8Nw5Ty3Zc1Hb";
const at2 = "at_gen2_6Jm1Pr9Df4Ks";
const json = (value: unknown) => JSON.stringify(value, null, 2);

const rfc = (number: number, section: string) => ({
  label: `RFC ${number} §${section}`,
  url: `https://www.rfc-editor.org/rfc/rfc${number}.html#section-${section}`,
});

export const refreshRotationFlow = flowSchema.parse({
  id: "refresh-token-rotation",
  title: "Refresh Token Rotation & Reuse Detection (RFC 9700)",
  participants: [
    { id: "client", label: "Reading List client", shortLabel: "Client" },
    { id: "attacker", label: "Stolen-token attacker", shortLabel: "Attacker" },
    {
      id: "authorization-server",
      label: "Authorization server",
      shortLabel: "Auth server",
    },
  ],
  events: [
    {
      id: "legit-refresh-request",
      from: "client",
      to: "authorization-server",
      kind: "http-request",
      channel: "back-channel",
      title: "Client refreshes with generation-1 token (RT1)",
      explanation:
        "Mina’s short-lived access token expired. Reading List sends its current refresh token (RT1) to the token endpoint to renew access without interrupting Mina.",
      security:
        "Refresh tokens travel only on the TLS back channel and never in browser redirects.",
      request: {
        method: "POST",
        url: `${provider}/token`,
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "refresh_token",
          client_id: clientId,
          refresh_token: rt1,
        }).toString(),
      },
      references: [rfc(6749, "6"), rfc(9700, "4.14.2")],
    },
    {
      id: "legit-refresh-response",
      from: "authorization-server",
      to: "client",
      kind: "http-response",
      channel: "back-channel",
      title: "Issue AT2 + rotated RT2 and mark RT1 spent",
      explanation:
        "The authorization server validates RT1, marks RT1 as spent in the grant family, and returns a new access token (AT2) alongside a brand-new refresh token (RT2).",
      security:
        "Each successful refresh rotates the refresh token so any previous generation becomes a tripwire if replayed.",
      response: {
        status: 200,
        reason: "OK",
        headers: {
          "Cache-Control": "no-store",
          "Content-Type": "application/json",
        },
        body: json({
          token_type: "Bearer",
          access_token: at2,
          expires_in: 600,
          refresh_token: rt2,
          scope: "books:read",
        }),
      },
      references: [rfc(6749, "6"), rfc(9700, "4.14.2")],
    },
    {
      id: "attacker-replay-request",
      from: "attacker",
      to: "authorization-server",
      kind: "http-request",
      channel: "back-channel",
      title: "Attacker replays stolen RT1",
      explanation:
        "An attacker who previously exfiltrated RT1 from a compromised device or log attempts to mint their own access token by presenting RT1 to /token.",
      security:
        "Without rotation, this replay would silently succeed and give the attacker indefinite access.",
      request: {
        method: "POST",
        url: `${provider}/token`,
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "refresh_token",
          client_id: clientId,
          refresh_token: rt1,
        }).toString(),
      },
      references: [rfc(9700, "4.14.2")],
    },
    {
      id: "reuse-detected-response",
      from: "authorization-server",
      to: "attacker",
      kind: "http-response",
      channel: "back-channel",
      title: "Detect RT1 reuse, revoke token family, return invalid_grant",
      explanation:
        "The authorization server sees that RT1 was already spent. Treating reuse as proof of token theft, it immediately revokes the entire token family—including RT2—and rejects the request.",
      security:
        "Revoking the whole family ensures that even if the attacker had used RT1 first, the thief’s newer refresh token is killed as soon as the legitimate client presents RT1.",
      response: {
        status: 400,
        reason: "Bad Request",
        headers: {
          "Cache-Control": "no-store",
          "Content-Type": "application/json",
        },
        body: json({
          error: "invalid_grant",
          error_description: "Refresh token reuse detected; grant revoked.",
        }),
      },
      references: [rfc(6749, "5.2"), rfc(9700, "4.14.2")],
    },
    {
      id: "client-next-refresh",
      from: "client",
      to: "authorization-server",
      kind: "http-request",
      channel: "back-channel",
      title: "Legitimate client tries to refresh with RT2",
      explanation:
        "Ten minutes later when AT2 expires, Reading List presents RT2 to continue Mina’s session.",
      security:
        "The client does not yet know RT1 was stolen until the server rejects the revoked family.",
      request: {
        method: "POST",
        url: `${provider}/token`,
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "refresh_token",
          client_id: clientId,
          refresh_token: rt2,
        }).toString(),
      },
      references: [rfc(6749, "6")],
    },
    {
      id: "client-forced-reauth",
      from: "authorization-server",
      to: "client",
      kind: "http-response",
      channel: "back-channel",
      title: "Reject revoked RT2 and require fresh sign-in",
      explanation:
        "Because the token family was revoked on reuse detection, RT2 is rejected with 400 invalid_grant. Reading List clears its local session and redirects Mina through a fresh Authorization Code + PKCE flow.",
      security:
        "For public clients, RFC 9700 requires either refresh token rotation with reuse detection or sender-constrained refresh tokens (DPoP/mTLS).",
      response: {
        status: 400,
        reason: "Bad Request",
        headers: {
          "Cache-Control": "no-store",
          "Content-Type": "application/json",
        },
        body: json({
          error: "invalid_grant",
          error_description: "Token family has been revoked.",
        }),
      },
      references: [rfc(9700, "4.14.2")],
    },
  ],
});
