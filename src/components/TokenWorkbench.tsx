import { Braces, Eraser, KeyRound, ShieldCheck } from "lucide-solid";
import { createMemo, createSignal, For, onMount, Show } from "solid-js";
import {
  checkClaims,
  inspectToken,
  verifySignature,
  type Inspection,
} from "../lib/token-inspection";
import { demoPublicKey, samples } from "../lib/token-samples";
import JsonCode from "./JsonCode";
import "../styles/tokens.css";

export default function TokenWorkbench() {
  const [ready, setReady] = createSignal(false);
  const [token, setToken] = createSignal("");
  const [publicKeys, setPublicKeys] = createSignal("");
  const [issuer, setIssuer] = createSignal("");
  const [audience, setAudience] = createSignal("");
  const [inspection, setInspection] = createSignal<Inspection>();
  const [message, setMessage] = createSignal("");
  const [pending, setPending] = createSignal(false);
  const [signature, setSignature] = createSignal<{
    text: string;
    ok: boolean;
  }>();
  const jwt = () => inspection()?.jwt;
  const checks = createMemo(() => {
    const parsed = jwt();
    return parsed
      ? checkClaims(
          parsed.payload,
          issuer().trim(),
          audience().trim(),
          Date.now() / 1000,
        )
      : [];
  });

  let revision = 0;
  let tokenField: HTMLTextAreaElement | undefined;
  onMount(() => setReady(true));

  function resetSignature() {
    revision += 1;
    setSignature(undefined);
    setPending(false);
  }

  function inspect(value: string) {
    resetSignature();
    setInspection(undefined);
    setMessage("");
    try {
      const result = inspectToken(value);
      setInspection(result);
      setMessage(result.format + ". " + result.description);
    } catch (error) {
      setMessage(
        error instanceof Error &&
          !(error instanceof SyntaxError) &&
          !(error instanceof DOMException)
          ? error.message
          : "The token contains an invalid encoded header or payload.",
      );
    }
  }

  function loadSample() {
    setToken(samples.valid.token);
    setPublicKeys(JSON.stringify(demoPublicKey, null, 2));
    setIssuer("https://login.example");
    setAudience("https://library-api.example");
    inspect(samples.valid.token);
  }

  function clear() {
    resetSignature();
    setToken("");
    setPublicKeys("");
    setIssuer("");
    setAudience("");
    setInspection(undefined);
    setMessage("");
    tokenField?.focus();
  }

  async function verify() {
    const parsed = jwt();
    if (!parsed) return;
    const activeRevision = ++revision;
    setPending(true);
    setSignature(undefined);
    try {
      const ok = await verifySignature(parsed, publicKeys());
      if (revision === activeRevision)
        setSignature({
          ok,
          text: ok
            ? "Signature matches the supplied public key."
            : "Signature does not match the supplied public key.",
        });
    } catch (error) {
      if (revision === activeRevision)
        setSignature({
          ok: false,
          text:
            error instanceof Error
              ? error.message
              : "The signature could not be checked.",
        });
    } finally {
      if (revision === activeRevision) setPending(false);
    }
  }

  return (
    <div class="token-inspector token-workbench">
      <div class="workbench-inputs">
        <label class="workbench-field">
          <span>Token</span>
          <textarea
            ref={(element) => {
              tokenField = element;
            }}
            rows={6}
            maxlength={65536}
            autocomplete="off"
            autocapitalize="off"
            spellcheck={false}
            placeholder="Paste a JWT, PASETO v4 token, or opaque token"
            value={token()}
            disabled={!ready()}
            onInput={(event) => {
              setToken(event.currentTarget.value);
              setInspection(undefined);
              setMessage("");
              resetSignature();
            }}
          />
        </label>
        <div class="workbench-actions">
          <button
            type="button"
            class="button primary"
            disabled={!ready() || !token().trim()}
            onClick={() => inspect(token())}
          >
            <Braces size={17} aria-hidden="true" /> Inspect token
          </button>
          <button
            type="button"
            class="button secondary"
            disabled={!ready()}
            onClick={loadSample}
          >
            Load sample JWT
          </button>
          <button
            type="button"
            class="button secondary"
            disabled={!ready()}
            onClick={clear}
          >
            <Eraser size={17} aria-hidden="true" /> Clear
          </button>
        </div>
        <noscript>
          <p>Enable JavaScript to inspect a token locally.</p>
        </noscript>
      </div>
      <p class="workbench-status" role="status">
        {message()}
      </p>
      <Show when={inspection()?.sections.length}>
        <div class="token-fields workbench-output">
          <For each={inspection()?.sections}>
            {(section) => (
              <div>
                <h3>{section.title}</h3>
                <pre tabindex="0" aria-label={section.title}>
                  <JsonCode value={section.value} />
                </pre>
              </div>
            )}
          </For>
        </div>
      </Show>
      <Show when={jwt()}>
        <div class="workbench-checks">
          <section aria-labelledby="claim-checks-heading">
            <h3 id="claim-checks-heading">Claim checks</h3>
            <p>
              Compare the issuer and audience with values you expect. Time
              checks use your browser’s clock.
            </p>
            <label class="workbench-field">
              <span>Expected issuer</span>
              <input
                autocomplete="off"
                value={issuer()}
                onInput={(event) => setIssuer(event.currentTarget.value)}
              />
            </label>
            <label class="workbench-field">
              <span>Expected audience</span>
              <input
                autocomplete="off"
                value={audience()}
                onInput={(event) => setAudience(event.currentTarget.value)}
              />
            </label>
            <dl class="workbench-claims">
              <For each={checks()}>
                {(check) => (
                  <div>
                    <dt>
                      <code>{check.label}</code>
                    </dt>
                    <dd class={check.status}>{check.detail}</dd>
                  </div>
                )}
              </For>
            </dl>
          </section>
          <section aria-labelledby="signature-check-heading">
            <h3 id="signature-check-heading">
              <ShieldCheck size={18} aria-hidden="true" /> Signature check
            </h3>
            <p>
              Paste a public JWK or JWKS copied from your trusted issuer. Web
              Crypto checks RS256 and ES256 signatures locally.
            </p>
            <label class="workbench-field">
              <span>Public JWK or JWKS</span>
              <textarea
                rows={5}
                maxlength={65536}
                autocomplete="off"
                spellcheck={false}
                value={publicKeys()}
                onInput={(event) => {
                  setPublicKeys(event.currentTarget.value);
                  resetSignature();
                }}
              />
            </label>
            <button
              type="button"
              class="button secondary"
              disabled={pending() || !publicKeys().trim()}
              onClick={() => void verify()}
            >
              <KeyRound size={17} aria-hidden="true" />{" "}
              {pending() ? "Checking…" : "Verify signature"}
            </button>
            <p
              classList={{
                pass: signature()?.ok ?? false,
                fail: signature()?.ok === false,
              }}
              role="status"
            >
              {signature()?.text}
            </p>
          </section>
        </div>
      </Show>
    </div>
  );
}
