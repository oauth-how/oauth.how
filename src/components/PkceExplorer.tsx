import { createEffect, createSignal, onMount } from "solid-js";
import { KeyRound, RefreshCw, ShieldCheck, ShieldAlert } from "lucide-solid";
import "../styles/tokens.css";

const defaultVerifier = "Jwmkro0pqtyWTbkt8AqNdlKXNeO6I6bj94bG37g_Pes";
const defaultChallenge = "cuP8PtQCuYvuX1Q8SvpKqsZx96-n56TR_nk4jGiG6QA";
const verifierPattern = /^[A-Za-z0-9._~-]{43,128}$/;

function bytesToBase64Url(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function randomVerifier() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return bytesToBase64Url(bytes);
}

export default function PkceExplorer() {
  const [ready, setReady] = createSignal(false);
  const [verifier, setVerifier] = createSignal(defaultVerifier);
  const [challenge, setChallenge] = createSignal(defaultChallenge);

  const isValid = () => verifierPattern.test(verifier());

  onMount(() => setReady(true));

  createEffect(() => {
    const value = verifier();
    if (!ready()) return;
    if (!verifierPattern.test(value)) {
      setChallenge("");
      return;
    }
    const bytes = new TextEncoder().encode(value);
    void crypto.subtle.digest("SHA-256", bytes).then((digest) => {
      if (verifier() === value) {
        setChallenge(bytesToBase64Url(new Uint8Array(digest)));
      }
    });
  });

  return (
    <div class="token-inspector pkce-explorer">
      <div class="token-controls pkce-controls">
        <label class="pkce-input-label">
          <span>
            <KeyRound size={15} strokeWidth={1.8} aria-hidden="true" />
            <code>code_verifier</code> (43–128 unreserved ASCII chars)
          </span>
          <input
            type="text"
            class="pkce-input mono"
            value={verifier()}
            disabled={!ready()}
            spellcheck={false}
            autocomplete="off"
            onInput={(event) => setVerifier(event.currentTarget.value)}
          />
        </label>
        <button
          type="button"
          class="button primary"
          disabled={!ready()}
          onClick={() => setVerifier(randomVerifier())}
        >
          <RefreshCw size={16} strokeWidth={1.8} aria-hidden="true" />
          Generate verifier
        </button>
      </div>

      <div class="token-fields">
        <div>
          <h3>1. Sent through browser (/authorize)</h3>
          <pre>
            <code>
              {isValid()
                ? `code_challenge=${challenge()}\ncode_challenge_method=S256`
                : "Enter a valid 43–128 char verifier to derive S256."}
            </code>
          </pre>
        </div>
        <div>
          <h3>2. Sent on back channel (POST /token)</h3>
          <pre>
            <code>
              {isValid()
                ? `grant_type=authorization_code\ncode_verifier=${verifier()}`
                : "Verifier must use A-Z, a-z, 0-9, -, ., _, ~ (43–128 chars)."}
            </code>
          </pre>
        </div>
      </div>

      <div class="token-result" role="status" aria-live="polite">
        {isValid() ? (
          <p class="accepted">
            <ShieldCheck size={17} strokeWidth={1.8} aria-hidden="true" />
            <span>
              Valid RFC 7636 verifier ({verifier().length} chars). Challenge
              computed locally with Web Crypto SHA-256.
            </span>
          </p>
        ) : (
          <p class="rejected">
            <ShieldAlert size={17} strokeWidth={1.8} aria-hidden="true" />
            <span>
              Invalid verifier ({verifier().length} chars): RFC 7636 §4.1
              requires 43–128 characters from <code>A-Z a-z 0-9 - . _ ~</code>.
            </span>
          </p>
        )}
      </div>
    </div>
  );
}
