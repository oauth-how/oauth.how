import { base64url, decodeObject, decodeSample } from "./token-experiment";

type Section = { title: string; value: unknown };
type Jwt = ReturnType<typeof decodeSample>;

export type Inspection = {
  format: string;
  description: string;
  sections: Section[];
  jwt?: Jwt;
};

function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function readable(bytes: Uint8Array): unknown {
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return `${bytes.length} binary bytes`;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

export function inspectToken(input: string): Inspection {
  const token = input.trim().replace(/^Bearer[ \t]+/i, "");
  if (!token || /\s/.test(token)) throw new Error("Paste one token.");

  const parts = token.split(".");
  const [first, second, third, fourth] = parts;
  if (first === "v4" && (second === "public" || second === "local")) {
    if (!third || parts.length > 4 || (parts.length === 4 && !fourth))
      throw new Error("Expected a PASETO v4 body and an optional footer.");
    const body = base64url(third);
    if (body.length < 64) throw new Error("The PASETO v4 body is truncated.");
    const sections: Section[] = [
      {
        title: "Envelope",
        value: { version: first, purpose: second, bodyBytes: body.length },
      },
    ];
    if (second === "public")
      sections.push({ title: "Payload", value: readable(body.slice(0, -64)) });
    if (fourth)
      sections.push({ title: "Footer", value: readable(base64url(fourth)) });
    return {
      format: `PASETO ${first}.${second}`,
      description:
        second === "public"
          ? "The payload and footer are unverified."
          : "The payload is encrypted. The footer is readable and unverified.",
      sections,
    };
  }
  if (/^v[1-4][a-z]?\.(public|local)\./.test(token)) {
    return {
      format: "PASETO",
      description: "Envelope inspection supports v4.public and v4.local.",
      sections: [],
    };
  }
  if (parts.length === 5 && first) {
    const header = decodeObject(first);
    if (
      typeof header["enc"] === "string" &&
      typeof header["alg"] === "string"
    ) {
      return {
        format: "Compact JWE",
        description:
          "The protected header is readable. The payload is encrypted.",
        sections: [{ title: "Protected header", value: header }],
      };
    }
  }
  if (parts.length === 3 && first && second) {
    if (!third) {
      if (decodeObject(first)["alg"] !== "none")
        throw new Error("The JWT signature is missing.");
      return {
        format: "Unsigned JWT",
        description: "This token contains claims without a signature.",
        sections: [
          { title: "Header", value: decodeObject(first) },
          { title: "Claims", value: decodeObject(second) },
        ],
      };
    }
    const jwt = decodeSample(token);
    return {
      format: "Signed JWT (JWS)",
      description:
        "Decoded claims are untrusted until the signature and claims are checked.",
      sections: [
        { title: "Header", value: jwt.header },
        { title: "Claims", value: jwt.payload },
      ],
      jwt,
    };
  }
  return {
    format: "Opaque or unrecognized token",
    description:
      "There are no local claims to decode. An authorized client can ask the issuer’s introspection endpoint about an opaque token.",
    sections: [],
  };
}

export function checkClaims(
  claims: Jwt["payload"],
  expectedIssuer: string,
  expectedAudience: string,
  now: number,
) {
  const dates = (["exp", "nbf"] as const).map((claim) => {
    const value = claims[claim];
    if (value === undefined)
      return { label: claim, detail: "Missing", status: "skip" };
    if (typeof value !== "number" || !Number.isFinite(value))
      return {
        label: claim,
        detail: "Expected a timestamp in seconds",
        status: "fail",
      };
    const date = new Date(value * 1_000);
    if (!Number.isFinite(date.getTime()))
      return {
        label: claim,
        detail: "Timestamp is out of range",
        status: "fail",
      };
    const ok = claim === "exp" ? now < value : now >= value;
    const state =
      claim === "exp"
        ? ok
          ? "Unexpired"
          : "Expired"
        : ok
          ? "Active"
          : "Not active yet";
    return {
      label: claim,
      detail: `${state} · ${date.toISOString()}`,
      status: ok ? "pass" : "fail",
    };
  });
  const audience = claims["aud"];
  const matchesAudience =
    audience === expectedAudience ||
    (Array.isArray(audience) &&
      audience.every((value) => typeof value === "string") &&
      audience.includes(expectedAudience));
  const expectations = [
    {
      label: "iss",
      expected: expectedIssuer,
      matches: claims["iss"] === expectedIssuer,
    },
    { label: "aud", expected: expectedAudience, matches: matchesAudience },
  ].map(({ label, expected, matches }) => ({
    label,
    detail: expected
      ? matches
        ? "Matches expected value"
        : "Missing or different from expected"
      : "No expected value entered",
    status: expected ? (matches ? "pass" : "fail") : "skip",
  }));
  return [...dates, ...expectations];
}

export async function verifySignature(jwt: Jwt, publicKeys: string) {
  const { alg, kid } = jwt.header;
  if (alg !== "RS256" && alg !== "ES256")
    throw new Error("Signature checks support RS256 and ES256.");
  if ("crit" in jwt.header || "b64" in jwt.header)
    throw new Error("This token uses an unsupported JWS header extension.");
  if (kid !== undefined && typeof kid !== "string")
    throw new Error("The key ID must be a string.");

  let input: unknown;
  try {
    input = JSON.parse(publicKeys) as unknown;
  } catch {
    throw new Error("Enter a valid public JWK or JWKS JSON object.");
  }
  if (!object(input))
    throw new Error("Enter a public JWK or JWKS JSON object.");
  const isSet = Array.isArray(input["keys"]);
  const candidates: unknown[] = isSet ? (input["keys"] as unknown[]) : [input];
  const keys = candidates.filter(
    (key): key is Record<string, unknown> =>
      object(key) &&
      !("d" in key) &&
      (key["alg"] === undefined || key["alg"] === alg) &&
      (key["use"] === undefined || key["use"] === "sig") &&
      (key["key_ops"] === undefined ||
        (Array.isArray(key["key_ops"]) && key["key_ops"].includes("verify"))) &&
      (kid === undefined ||
        key["kid"] === kid ||
        (!isSet && key["kid"] === undefined)) &&
      (alg === "RS256"
        ? key["kty"] === "RSA"
        : key["kty"] === "EC" && key["crv"] === "P-256"),
  );
  if (keys.length !== 1)
    throw new Error(
      "Supply one matching public signing key. Compare the token’s kid with the key set.",
    );
  const algorithm =
    alg === "RS256"
      ? { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }
      : { name: "ECDSA", namedCurve: "P-256", hash: "SHA-256" };
  const key = await crypto.subtle
    .importKey("jwk", keys[0] as JsonWebKey, algorithm, false, ["verify"])
    .catch(() => {
      throw new Error("The supplied public signing key could not be imported.");
    });
  if (
    alg === "RS256" &&
    (key.algorithm as RsaHashedKeyAlgorithm).modulusLength < 2048
  )
    throw new Error("RS256 requires a key of at least 2048 bits.");
  return crypto.subtle.verify(algorithm, key, jwt.signature, jwt.signingInput);
}
