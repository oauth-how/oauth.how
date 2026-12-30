import {
  Braces,
  CheckCircle2,
  ChevronDown,
  CircleX,
  Clock3,
  KeyRound,
  Lock,
  Search,
  ShieldCheck,
} from "lucide-solid";
import { createMemo, createSignal, For, onMount, Show } from "solid-js";
import {
  decodeSample,
  verifySample,
  type ValidationResult,
} from "../lib/token-experiment";
import { samples } from "../lib/token-samples";
import "../styles/tokens.css";
import JsonCode from "./JsonCode";

type FormatMode = "jwt" | "paseto" | "opaque";
type Scenario = keyof typeof samples;
type PasetoScenario = "v4-public" | "v4-local";
type OpaqueScenario = "active" | "revoked";

const scenarios = Object.keys(samples) as Scenario[];
const showTime = (time: number) =>
  new Date(time * 1000).toISOString().replace(".000Z", "Z");

const pasetoSamples: Record<
  PasetoScenario,
  {
    label: string;
    token: string;
    envelope: Record<string, string>;
    footer: Record<string, string>;
    readableBeforeAction: boolean;
    claims: Record<string, unknown>;
    actionLabel: string;
    outcomeHeading: string;
    outcomeDetail: string;
  }
> = {
  "v4-public": {
    label: "v4.public · Ed25519 signed",
    token:
      "v4.public.eyJpc3MiOiJodHRwczovL2F1dGguZXhhbXBsZSIsInN1YiI6InVzcl9taW5hXzkyIiwiYXVkIjoiaHR0cHM6Ly9saWJyYXJ5LWFwaS5leGFtcGxlIiwic2NvcGUiOiJib29rczpyZWFkIiwiZXhwIjoiMjAyNS0wMS0wMVQwMDowNTowMFoifQ.<64-byte-ed25519-sig>.eyJraWQiOiJrNC5waWQuMjAyNS0wMSJ9",
    envelope: {
      version: "v4 (fixed modern suite)",
      purpose: "public (asymmetric Ed25519 signature)",
      algHeader: "none — algorithm is locked by version",
    },
    footer: {
      kid: "k4.pid.2025-01",
    },
    readableBeforeAction: true,
    claims: {
      iss: "https://auth.example",
      sub: "usr_mina_92",
      aud: "https://library-api.example",
      scope: "books:read",
      exp: "2025-01-01T00:05:00Z",
    },
    actionLabel: "Verify v4.public",
    outcomeHeading: "Accepted.",
    outcomeDetail:
      "Ed25519 signature and authenticated footer match key k4.pid.2025-01. Version-locked primitives prevent alg:none and key-confusion attacks.",
  },
  "v4-local": {
    label: "v4.local · XChaCha20 encrypted",
    token:
      "v4.local.sJ9xK2mN8pQ4rT6vW0yZ3bC5dF7gH9jL1nP3qR5tV7wX9zB1cD3eF5gH7jK9mN1pQ3rT5vW7yZ.<blake2b-tag>.eyJraWQiOiJrNC5saWQuMjAyNS0wMSJ9",
    envelope: {
      version: "v4 (fixed modern suite)",
      purpose: "local (XChaCha20-Poly1305 + BLAKE2b MAC)",
      algHeader: "none — cipher is locked by version",
    },
    footer: {
      kid: "k4.lid.2025-01",
    },
    readableBeforeAction: false,
    claims: {
      iss: "https://auth.example",
      sub: "usr_mina_92",
      aud: "https://library-api.example",
      scope: "books:read",
      exp: "2025-01-01T00:05:00Z",
    },
    actionLabel: "Decrypt with API key",
    outcomeHeading: "Decrypted & accepted.",
    outcomeDetail:
      "Authenticated ciphertext decrypted with symmetric key k4.lid.2025-01. Browsers and intermediaries cannot read claims on the wire.",
  },
};

const opaqueSamples: Record<
  OpaqueScenario,
  {
    label: string;
    token: string;
    active: boolean;
    introspection: Record<string, unknown>;
    outcomeDetail: string;
  }
> = {
  active: {
    label: "Active opaque handle",
    token: "opk_9f2c7b1e4a8d3c6f0b5e1a7d2c4f8a90",
    active: true,
    introspection: {
      active: true,
      sub: "usr_mina_92",
      client_id: "reading-list-web",
      aud: "https://library-api.example",
      scope: "books:read",
      token_type: "Bearer",
      exp: 1735689900,
    },
    outcomeDetail:
      "POST /introspect returned active: true with live authorization metadata from auth.example.",
  },
  revoked: {
    label: "Revoked opaque handle",
    token: "opk_3e1a9c4b8f2d7e5a6c0b1d4f9a8e2c71",
    active: false,
    introspection: {
      active: false,
    },
    outcomeDetail:
      "POST /introspect returned active: false. Revocation took effect immediately without waiting for token expiry.",
  },
};

export default function TokenInspector() {
  const [ready, setReady] = createSignal(false);
  const [mode, setMode] = createSignal<FormatMode>("jwt");

  // JWT state
  const [scenario, setScenario] = createSignal<Scenario>("valid");
  const [result, setResult] = createSignal<ValidationResult>();
  const [pending, setPending] = createSignal(false);
  const [failed, setFailed] = createSignal(false);
  const sample = createMemo(() => samples[scenario()]);
  const decoded = createMemo(() => decodeSample(sample().token));

  // PASETO state
  const [pasetoScenario, setPasetoScenario] =
    createSignal<PasetoScenario>("v4-public");
  const [pasetoChecked, setPasetoChecked] = createSignal(false);
  const paseto = createMemo(() => pasetoSamples[pasetoScenario()]);

  // Opaque state
  const [opaqueScenario, setOpaqueScenario] =
    createSignal<OpaqueScenario>("active");
  const [opaqueChecked, setOpaqueChecked] = createSignal(false);
  const opaque = createMemo(() => opaqueSamples[opaqueScenario()]);

  let revision = 0;
  onMount(() => setReady(true));

  function select(value: string) {
    const next = scenarios.find((key) => key === value);
    if (!next) return;
    revision += 1;
    setScenario(next);
    setResult(undefined);
    setPending(false);
    setFailed(false);
  }

  function selectPaseto(value: string) {
    if (value !== "v4-public" && value !== "v4-local") return;
    setPasetoScenario(value);
    setPasetoChecked(false);
  }

  function selectOpaque(value: string) {
    if (value !== "active" && value !== "revoked") return;
    setOpaqueScenario(value);
    setOpaqueChecked(false);
  }

  async function verify() {
    const activeRevision = revision;
    setPending(true);
    setFailed(false);
    try {
      const outcome = await verifySample(sample().token, sample().now);
      if (revision === activeRevision) setResult(outcome);
    } catch {
      if (revision === activeRevision) setFailed(true);
    } finally {
      if (revision === activeRevision) setPending(false);
    }
  }

  return (
    <div class="token-inspector">
      <div class="token-modes" role="tablist" aria-label="Token format">
        <button
          type="button"
          role="tab"
          aria-selected={mode() === "jwt"}
          class="token-mode-tab"
          classList={{ active: mode() === "jwt" }}
          disabled={!ready()}
          onClick={() => setMode("jwt")}
        >
          <Braces size={15} strokeWidth={1.8} aria-hidden="true" />
          JWT (JWS)
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode() === "paseto"}
          class="token-mode-tab"
          classList={{ active: mode() === "paseto" }}
          disabled={!ready()}
          onClick={() => setMode("paseto")}
        >
          <Lock size={15} strokeWidth={1.8} aria-hidden="true" />
          PASETO (v4)
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode() === "opaque"}
          class="token-mode-tab"
          classList={{ active: mode() === "opaque" }}
          disabled={!ready()}
          onClick={() => setMode("opaque")}
        >
          <Search size={15} strokeWidth={1.8} aria-hidden="true" />
          Opaque + /introspect
        </button>
      </div>

      <Show when={mode() === "jwt"}>
        <div class="token-controls">
          <label>
            <span>Sample</span>
            <span class="select-field">
              <select
                disabled={!ready()}
                value={scenario()}
                onChange={(event) => select(event.currentTarget.value)}
              >
                <For each={scenarios}>
                  {(key) => <option value={key}>{samples[key].label}</option>}
                </For>
              </select>
              <ChevronDown size={16} strokeWidth={1.8} aria-hidden="true" />
            </span>
          </label>
          <span class="token-clock">
            <span>
              <Clock3 size={15} strokeWidth={1.8} aria-hidden="true" />
              Lab clock
            </span>
            <time dateTime={showTime(sample().now)}>
              {showTime(sample().now)}
            </time>
          </span>
          <button
            type="button"
            class="button primary"
            disabled={!ready() || pending()}
            onClick={() => void verify()}
          >
            <ShieldCheck size={17} strokeWidth={1.8} aria-hidden="true" />
            {pending() ? "Verifying…" : "Verify token"}
          </button>
        </div>

        <details class="token-raw">
          <summary>
            <ChevronDown size={16} strokeWidth={1.8} aria-hidden="true" />
            View compact token
          </summary>
          <pre>
            <code>{sample().token}</code>
          </pre>
        </details>

        <div class="token-fields">
          <div>
            <h3>
              <Braces size={16} strokeWidth={1.8} aria-hidden="true" />
              Decoded header
            </h3>
            <pre>
              <JsonCode value={decoded().header} />
            </pre>
          </div>
          <div>
            <h3>
              <Braces size={16} strokeWidth={1.8} aria-hidden="true" />
              Decoded claims
            </h3>
            <pre>
              <JsonCode value={decoded().payload} />
            </pre>
          </div>
        </div>

        <div class="token-result" role="status">
          <Show
            when={result()}
            fallback={
              <p>
                {failed()
                  ? "Verification needs Web Crypto over HTTPS or localhost."
                  : "Decoded values are untrusted until verified."}
              </p>
            }
          >
            {(outcome) => {
              const value = outcome();
              return (
                <p classList={{ accepted: value.ok, rejected: !value.ok }}>
                  {value.ok ? (
                    <CheckCircle2
                      size={18}
                      strokeWidth={1.8}
                      aria-hidden="true"
                    />
                  ) : (
                    <CircleX size={18} strokeWidth={1.8} aria-hidden="true" />
                  )}
                  <span>
                    <strong>{value.ok ? "Accepted." : "Rejected."}</strong>{" "}
                    {value.ok
                      ? "The signature is valid and the claims satisfy the library API’s lab policy."
                      : `${value.signature === "valid" ? "The signature is valid. " : ""}${value.reason}`}
                  </span>
                </p>
              );
            }}
          </Show>
        </div>
      </Show>

      <Show when={mode() === "paseto"}>
        <div class="token-controls">
          <label>
            <span>PASETO mode</span>
            <span class="select-field">
              <select
                disabled={!ready()}
                value={pasetoScenario()}
                onChange={(event) => selectPaseto(event.currentTarget.value)}
              >
                <option value="v4-public">
                  {pasetoSamples["v4-public"].label}
                </option>
                <option value="v4-local">
                  {pasetoSamples["v4-local"].label}
                </option>
              </select>
              <ChevronDown size={16} strokeWidth={1.8} aria-hidden="true" />
            </span>
          </label>
          <button
            type="button"
            class="button primary"
            disabled={!ready()}
            onClick={() => setPasetoChecked(true)}
          >
            <KeyRound size={17} strokeWidth={1.8} aria-hidden="true" />
            {paseto().actionLabel}
          </button>
        </div>

        <details class="token-raw" open>
          <summary>
            <ChevronDown size={16} strokeWidth={1.8} aria-hidden="true" />
            View wire token
          </summary>
          <pre>
            <code>{paseto().token}</code>
          </pre>
        </details>

        <div class="token-fields">
          <div>
            <h3>
              <Lock size={16} strokeWidth={1.8} aria-hidden="true" />
              Version, purpose &amp; footer
            </h3>
            <pre>
              <JsonCode
                value={{ ...paseto().envelope, footer: paseto().footer }}
              />
            </pre>
          </div>
          <div>
            <h3>
              <Braces size={16} strokeWidth={1.8} aria-hidden="true" />
              {paseto().readableBeforeAction || pasetoChecked()
                ? "Payload claims"
                : "Encrypted payload"}
            </h3>
            <pre>
              <Show
                when={paseto().readableBeforeAction || pasetoChecked()}
                fallback={
                  <code>
                    {
                      "// Ciphertext is opaque on the wire.\n// Only the intended recipient holding\n// symmetric key k4.lid.2025-01 can decrypt it."
                    }
                  </code>
                }
              >
                <JsonCode value={paseto().claims} />
              </Show>
            </pre>
          </div>
        </div>

        <div class="token-result" role="status">
          <Show
            when={pasetoChecked()}
            fallback={
              <p>
                {paseto().readableBeforeAction
                  ? "v4.public claims are Base64url-readable, but untrusted until verified with the Ed25519 public key."
                  : "v4.local hides all claims on the wire; only the authenticated footer is readable before decryption."}
              </p>
            }
          >
            <p class="accepted">
              <CheckCircle2 size={18} strokeWidth={1.8} aria-hidden="true" />
              <span>
                <strong>{paseto().outcomeHeading}</strong>{" "}
                {paseto().outcomeDetail}
              </span>
            </p>
          </Show>
        </div>
      </Show>

      <Show when={mode() === "opaque"}>
        <div class="token-controls">
          <label>
            <span>Opaque token state</span>
            <span class="select-field">
              <select
                disabled={!ready()}
                value={opaqueScenario()}
                onChange={(event) => selectOpaque(event.currentTarget.value)}
              >
                <option value="active">{opaqueSamples.active.label}</option>
                <option value="revoked">{opaqueSamples.revoked.label}</option>
              </select>
              <ChevronDown size={16} strokeWidth={1.8} aria-hidden="true" />
            </span>
          </label>
          <button
            type="button"
            class="button primary"
            disabled={!ready()}
            onClick={() => setOpaqueChecked(true)}
          >
            <Search size={17} strokeWidth={1.8} aria-hidden="true" />
            Call POST /introspect
          </button>
        </div>

        <div class="token-fields">
          <div>
            <h3>
              <KeyRound size={16} strokeWidth={1.8} aria-hidden="true" />
              Wire token (opaque handle)
            </h3>
            <pre>
              <code>{`Authorization: Bearer ${opaque().token}\n\n// Random reference identifier.\n// Local Base64url decoding yields nothing.`}</code>
            </pre>
          </div>
          <div>
            <h3>
              <Braces size={16} strokeWidth={1.8} aria-hidden="true" />
              RFC 7662 /introspect response
            </h3>
            <pre>
              <Show
                when={opaqueChecked()}
                fallback={
                  <code>
                    {
                      '// Click "Call POST /introspect" to query\n// auth.example for live token state.'
                    }
                  </code>
                }
              >
                <JsonCode value={opaque().introspection} />
              </Show>
            </pre>
          </div>
        </div>

        <div class="token-result" role="status">
          <Show
            when={opaqueChecked()}
            fallback={
              <p>
                Resource servers cannot validate opaque tokens locally—they ask{" "}
                <code>POST /introspect</code> for live active status.
              </p>
            }
          >
            <p
              classList={{
                accepted: opaque().active,
                rejected: !opaque().active,
              }}
            >
              {opaque().active ? (
                <CheckCircle2 size={18} strokeWidth={1.8} aria-hidden="true" />
              ) : (
                <CircleX size={18} strokeWidth={1.8} aria-hidden="true" />
              )}
              <span>
                <strong>{opaque().active ? "Active." : "Inactive."}</strong>{" "}
                {opaque().outcomeDetail}
              </span>
            </p>
          </Show>
        </div>
      </Show>
    </div>
  );
}
