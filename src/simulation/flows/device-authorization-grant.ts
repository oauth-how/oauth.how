import { flowSchema } from "../schema";

const provider = "https://login.example";
const api = "https://library-api.example";
const clientId = "ebook-reader-cli";
const deviceCode = "dev_code_7Qp4Lm9Vx2Kn";
const userCode = "WDJB-MJHT";
const verificationUri = `${provider}/device`;
const accessToken = "dev_at_9Km3Lp7Vx4Qr";
const json = (value: unknown) => JSON.stringify(value, null, 2);

const rfc = (number: number, section: string) => ({
  label: `RFC ${number} §${section}`,
  url: `https://www.rfc-editor.org/rfc/rfc${number}.html#section-${section}`,
});

export const deviceFlow = flowSchema.parse({
  id: "device-authorization-grant",
  title: "Device Authorization Grant (RFC 8628)",
  participants: [
    { id: "client", label: "Input-constrained device", shortLabel: "Device" },
    { id: "browser", label: "Mina’s phone browser", shortLabel: "Browser" },
    {
      id: "authorization-server",
      label: "Authorization server",
      shortLabel: "Auth server",
    },
    { id: "api", label: "Library API", shortLabel: "API" },
  ],
  events: [
    {
      id: "device-request",
      from: "client",
      to: "authorization-server",
      kind: "http-request",
      channel: "back-channel",
      title: "Request a device code and user code",
      explanation:
        "Mina’s e-reader CLI has no browser. It posts its client_id and requested scope to the device authorization endpoint over TLS.",
      security:
        "Device clients are typically public clients; no user credentials are ever entered on the device itself.",
      request: {
        method: "POST",
        url: `${provider}/device_authorization`,
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: clientId,
          scope: "books:read",
        }).toString(),
      },
      references: [rfc(8628, "3.1")],
    },
    {
      id: "device-response",
      from: "authorization-server",
      to: "client",
      kind: "http-response",
      channel: "back-channel",
      title: "Return device_code, user_code, and polling interval",
      explanation:
        "The authorization server returns a high-entropy device_code for polling, a short user_code (WDJB-MJHT) for Mina to type, a verification_uri, expiry, and minimum polling interval (5 seconds).",
      security:
        "Keep device_code private to the device and display only user_code and verification_uri (or a QR code) on screen.",
      response: {
        status: 200,
        reason: "OK",
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": "no-store",
        },
        body: json({
          device_code: deviceCode,
          user_code: userCode,
          verification_uri: verificationUri,
          expires_in: 600,
          interval: 5,
        }),
      },
      references: [rfc(8628, "3.2")],
    },
    {
      id: "poll-pending",
      from: "client",
      to: "authorization-server",
      kind: "http-request",
      channel: "back-channel",
      title: "Poll /token while waiting for Mina’s approval",
      explanation:
        "The device begins polling the token endpoint every 5 seconds with grant_type=urn:ietf:params:oauth:grant-type:device_code and its device_code.",
      security:
        "Respect the interval value; if the server returns slow_down, increase the polling delay by at least 5 seconds.",
      request: {
        method: "POST",
        url: `${provider}/token`,
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "urn:ietf:params:oauth:grant-type:device_code",
          device_code: deviceCode,
          client_id: clientId,
        }).toString(),
      },
      response: {
        status: 400,
        reason: "Bad Request",
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": "no-store",
        },
        body: json({ error: "authorization_pending" }),
      },
      references: [rfc(8628, "3.4"), rfc(8628, "3.5")],
    },
    {
      id: "visit-verification",
      from: "browser",
      to: "authorization-server",
      kind: "http-request",
      channel: "browser",
      title: "Mina opens login.example/device on her phone",
      explanation:
        "Mina visits the short verification_uri on a device with a full browser and enters the code WDJB-MJHT shown on her e-reader.",
      security:
        "Using Mina’s phone browser lets her sign in with passkeys or MFA that the input-constrained device cannot support.",
      request: {
        method: "GET",
        url: verificationUri,
      },
      references: [rfc(8628, "3.3")],
    },
    {
      id: "approve-device",
      from: "browser",
      to: "authorization-server",
      kind: "consent",
      channel: "browser",
      title: "Mina signs in, enters WDJB-MJHT, and approves books:read",
      explanation:
        "After authenticating Mina, the authorization server verifies WDJB-MJHT, displays the client name and requested scope (books:read), and records her approval.",
      security:
        "Show the requesting app name clearly so Mina can reject phishing attempts where an attacker sends her a user_code.",
      references: [rfc(8628, "3.3"), rfc(8628, "5.4")],
    },
    {
      id: "poll-success",
      from: "client",
      to: "authorization-server",
      kind: "http-request",
      channel: "back-channel",
      title: "Next poll succeeds and receives an access token",
      explanation:
        "On the next polling interval, the device sends the same device_code and receives the issued access token.",
      security:
        "Once redeemed, the authorization server invalidates device_code so it cannot be exchanged twice.",
      request: {
        method: "POST",
        url: `${provider}/token`,
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "urn:ietf:params:oauth:grant-type:device_code",
          device_code: deviceCode,
          client_id: clientId,
        }).toString(),
      },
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
          scope: "books:read",
        }),
      },
      references: [rfc(8628, "3.5"), rfc(6749, "5.1")],
    },
    {
      id: "device-api-call",
      from: "client",
      to: "api",
      kind: "http-request",
      channel: "back-channel",
      title: "Sync Mina’s saved books from the Library API",
      explanation:
        "The e-reader presents the Bearer access token to the Library API and downloads Mina’s saved reading list.",
      request: {
        method: "GET",
        url: `${api}/v1/saved-books`,
        headers: { Authorization: `Bearer ${accessToken}` },
      },
      response: {
        status: 200,
        reason: "OK",
        headers: { "Content-Type": "application/json" },
        body: json({
          books: [{ id: "bk_17", title: "Maps of the Tidelands" }],
        }),
      },
      references: [rfc(6750, "2.1")],
    },
  ],
} satisfies import("../schema").Flow);
