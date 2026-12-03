import { ArrowRight, CheckCircle2, Compass, ShieldCheck } from "lucide-solid";
import { createMemo, createSignal, onMount, Show } from "solid-js";
import "../styles/tokens.css";

type Actor = "human" | "machine";
type Environment = "server" | "browser" | "native" | "constrained";
type Goal = "api" | "login-and-api";

interface Recommendation {
  flow: string;
  spec: string;
  clientType: string;
  summary: string;
  requirements: string[];
  lessonHref: string;
  lessonLabel: string;
  simHref?: string;
  simLabel?: string;
}

function decide(
  actor: Actor,
  environment: Environment,
  goal: Goal,
): Recommendation {
  if (actor === "machine") {
    return {
      flow: "Client Credentials Grant",
      spec: "RFC 6749 §4.4 · OAuth 2.1",
      clientType: "Confidential client (service / daemon)",
      summary:
        "No human user or browser is involved. The service authenticates directly at POST /token (ideally via private_key_jwt or mTLS) and receives an access token scoped to its own workload identity.",
      requirements: [
        "Authenticate with asymmetric keys (private_key_jwt or RFC 8705 mTLS) rather than static shared secrets where possible.",
        "Bind aud to the exact target resource server (RFC 8707) and keep scopes minimal.",
        "Do not issue refresh tokens—simply request a fresh access token when the current one expires.",
      ],
      lessonHref: "/learn/client-credentials-and-device-grant/",
      lessonLabel: "Client credentials and device grant",
    };
  }

  if (environment === "constrained") {
    return {
      flow: "Device Authorization Grant",
      spec: "RFC 8628",
      clientType: "Public client (TV, CLI, IoT device)",
      summary:
        "The device displays a short user_code and verification URL so the user signs in on a separate phone or laptop browser while the device polls POST /token.",
      requirements: [
        "Honor the server’s polling interval and slow_down backoff responses.",
        "Never ask the user to type their password directly on the constrained device.",
        "Keep user_code lifetimes short and expire unredeemed device codes quickly.",
      ],
      lessonHref: "/learn/client-credentials-and-device-grant/",
      lessonLabel: "Client credentials and device grant",
      simHref: "#device",
      simLabel: "Step through Device grant",
    };
  }

  if (environment === "server") {
    if (goal === "login-and-api") {
      return {
        flow: "OpenID Connect + Authorization Code + PKCE (Confidential / BFF)",
        spec: "OIDC Core 1.0 · RFC 7636 · RFC 9700",
        clientType: "Confidential web server or Backend-for-Frontend (BFF)",
        summary:
          "Your backend runs the Authorization Code + PKCE flow with scope=openid, verifies the ID token (signature, iss, aud, nonce, exp), keeps tokens off the browser, and manages an HttpOnly, Secure session cookie.",
        requirements: [
          "Require PKCE S256 even for confidential clients (RFC 9700 §2.1.1).",
          "Validate iss, aud, exp, and nonce on the ID token before establishing a session.",
          "Prefer PAR (RFC 9126) for request integrity and exact redirect_uri matching.",
        ],
        lessonHref: "/learn/authentication-with-oidc/",
        lessonLabel: "Authentication with OpenID Connect",
        simHref: "#oidc",
        simLabel: "Step through OIDC sign-in",
      };
    }

    return {
      flow: "Authorization Code + PKCE (Confidential client / BFF)",
      spec: "RFC 6749 §4.1 · RFC 7636 · RFC 9700",
      clientType: "Confidential web server or Backend-for-Frontend (BFF)",
      summary:
        "Your backend exchanges the authorization code over the TLS back channel with client authentication plus PKCE S256, keeping access and refresh tokens out of browser JavaScript.",
      requirements: [
        "Use PKCE S256 and exact redirect_uri matching.",
        "Store tokens on the backend and issue an HttpOnly, Secure, SameSite session cookie to the browser.",
        "Consider PAR (RFC 9126) and mTLS/DPoP when calling high-value APIs.",
      ],
      lessonHref: "/learn/browser-based-clients-bff-vs-spa/",
      lessonLabel: "Browser-based clients: BFF vs SPA",
      simHref: "#pkce",
      simLabel: "Step through Authorization Code + PKCE",
    };
  }

  if (environment === "browser") {
    return {
      flow:
        goal === "login-and-api"
          ? "OIDC + Authorization Code + PKCE (SPA, or prefer BFF)"
          : "Authorization Code + PKCE + DPoP / Rotation (SPA, or prefer BFF)",
      spec: "RFC 7636 · RFC 9700 · RFC 9449",
      clientType: "Public browser client (SPA)",
      summary:
        "Browser JavaScript cannot hold a client secret and is exposed to XSS. Prefer a Backend-for-Frontend (BFF) when you control a backend; if you must run a pure SPA, use Authorization Code + PKCE S256 with DPoP or refresh token rotation.",
      requirements: [
        "Never use the deprecated Implicit grant (response_type=token).",
        "Use PKCE S256 and validate iss on callbacks (RFC 9207) if supporting multiple issuers.",
        "Bind tokens with DPoP (non-extractable Web Crypto key) and enforce refresh token rotation with reuse detection.",
      ],
      lessonHref: "/learn/browser-based-clients-bff-vs-spa/",
      lessonLabel: "Browser-based clients: BFF vs SPA",
      simHref: "#par-dpop",
      simLabel: "Step through PAR + DPoP",
    };
  }

  // native mobile / desktop app
  return {
    flow:
      goal === "login-and-api"
        ? "OIDC + Authorization Code + PKCE (System Browser · RFC 8252)"
        : "Authorization Code + PKCE (System Browser · RFC 8252)",
    spec: "RFC 8252 · RFC 7636 · RFC 9700",
    clientType: "Public native client (iOS, Android, desktop)",
    summary:
      "Launch the OS system browser (ASWebAuthenticationSession, Custom Tabs, or loopback redirect on desktop) instead of an embedded WebView, and protect the code exchange with PKCE S256.",
    requirements: [
      "Use Claimed HTTPS App Links / Universal Links (or loopback 127.0.0.1 on desktop) rather than hijackable custom URI schemes.",
      "Always use PKCE S256 and refresh token rotation with reuse detection.",
      "Never embed a static client secret inside a shipped mobile or desktop binary.",
    ],
    lessonHref: "/learn/authorization-code-pkce/",
    lessonLabel: "Authorization Code with PKCE",
    simHref: "#pkce",
    simLabel: "Step through Authorization Code + PKCE",
  };
}

export default function FlowPicker() {
  const [ready, setReady] = createSignal(false);
  const [actor, setActor] = createSignal<Actor>("human");
  const [environment, setEnvironment] = createSignal<Environment>("server");
  const [goal, setGoal] = createSignal<Goal>("api");

  onMount(() => setReady(true));

  const rec = createMemo(() => decide(actor(), environment(), goal()));

  return (
    <div class="token-inspector flow-picker">
      <div class="picker-questions">
        <fieldset class="picker-group">
          <legend>1. Who is initiating access?</legend>
          <div class="picker-options">
            <button
              type="button"
              class="token-mode-tab"
              classList={{ active: actor() === "human" }}
              aria-pressed={actor() === "human"}
              disabled={!ready()}
              onClick={() => setActor("human")}
            >
              Human user
            </button>
            <button
              type="button"
              class="token-mode-tab"
              classList={{ active: actor() === "machine" }}
              aria-pressed={actor() === "machine"}
              disabled={!ready()}
              onClick={() => setActor("machine")}
            >
              Service / daemon (no user)
            </button>
          </div>
        </fieldset>

        <Show when={actor() === "human"}>
          <fieldset class="picker-group">
            <legend>2. Where does the client run?</legend>
            <div class="picker-options">
              <button
                type="button"
                class="token-mode-tab"
                classList={{ active: environment() === "server" }}
                aria-pressed={environment() === "server"}
                disabled={!ready()}
                onClick={() => setEnvironment("server")}
              >
                Web server / BFF
              </button>
              <button
                type="button"
                class="token-mode-tab"
                classList={{ active: environment() === "browser" }}
                aria-pressed={environment() === "browser"}
                disabled={!ready()}
                onClick={() => setEnvironment("browser")}
              >
                Pure browser SPA
              </button>
              <button
                type="button"
                class="token-mode-tab"
                classList={{ active: environment() === "native" }}
                aria-pressed={environment() === "native"}
                disabled={!ready()}
                onClick={() => setEnvironment("native")}
              >
                Mobile / desktop app
              </button>
              <button
                type="button"
                class="token-mode-tab"
                classList={{ active: environment() === "constrained" }}
                aria-pressed={environment() === "constrained"}
                disabled={!ready()}
                onClick={() => setEnvironment("constrained")}
              >
                TV / CLI / IoT (no browser)
              </button>
            </div>
          </fieldset>

          <Show when={environment() !== "constrained"}>
            <fieldset class="picker-group">
              <legend>3. What does the client need?</legend>
              <div class="picker-options">
                <button
                  type="button"
                  class="token-mode-tab"
                  classList={{ active: goal() === "api" }}
                  aria-pressed={goal() === "api"}
                  disabled={!ready()}
                  onClick={() => setGoal("api")}
                >
                  Delegated API access only
                </button>
                <button
                  type="button"
                  class="token-mode-tab"
                  classList={{ active: goal() === "login-and-api" }}
                  aria-pressed={goal() === "login-and-api"}
                  disabled={!ready()}
                  onClick={() => setGoal("login-and-api")}
                >
                  User sign-in (identity) + API
                </button>
              </div>
            </fieldset>
          </Show>
        </Show>
      </div>

      <div class="picker-result" role="status">
        <div class="picker-result-head">
          <span class="picker-badge">
            <Compass size={15} strokeWidth={1.8} aria-hidden="true" />
            Recommended flow
          </span>
          <span class="picker-spec">{rec().spec}</span>
        </div>
        <h3>{rec().flow}</h3>
        <p class="picker-client-type">
          <ShieldCheck size={15} strokeWidth={1.8} aria-hidden="true" />
          <strong>Client profile:</strong> {rec().clientType}
        </p>
        <p>{rec().summary}</p>
        <ul class="picker-checklist">
          {rec().requirements.map((item) => (
            <li>
              <CheckCircle2 size={15} strokeWidth={1.8} aria-hidden="true" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
        <div class="picker-links">
          <a class="button primary" href={rec().lessonHref}>
            Read: {rec().lessonLabel}
            <ArrowRight size={15} strokeWidth={1.8} aria-hidden="true" />
          </a>
          <Show when={rec().simHref}>
            <a class="button secondary" href={rec().simHref}>
              {rec().simLabel}
            </a>
          </Show>
        </div>
      </div>

      <noscript>
        <div class="picker-fallback">
          <p>
            <strong>Quick flow matrix (JavaScript disabled):</strong>
          </p>
          <ul>
            <li>
              <strong>Service-to-service (no user):</strong> Client Credentials
              Grant (RFC 6749 §4.4)
            </li>
            <li>
              <strong>Web server / BFF:</strong> Authorization Code + PKCE S256
              (+ OIDC <code>scope=openid</code> for sign-in)
            </li>
            <li>
              <strong>Pure SPA / Mobile / Desktop:</strong> Authorization Code +
              PKCE S256 + DPoP or refresh token rotation (RFC 9700 / RFC 8252)
            </li>
            <li>
              <strong>TV / CLI / IoT (no browser):</strong> Device Authorization
              Grant (RFC 8628)
            </li>
          </ul>
        </div>
      </noscript>
    </div>
  );
}
