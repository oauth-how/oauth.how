export const curriculum = [
  {
    id: "foundations",
    title: "Foundations",
    level: "Beginner",
    topics: [
      "Identity, credentials, and sessions",
      "Permissions and delegated access",
    ],
  },
  {
    id: "oauth",
    title: "OAuth 2.0",
    level: "Beginner to intermediate",
    topics: [],
  },
  {
    id: "oidc",
    title: "OpenID Connect",
    level: "Intermediate",
    topics: [
      "RP-initiated and back-channel logout",
      "Pairwise subjects and claim privacy",
      "Why Authorization Code + PKCE replaces Implicit and Hybrid flows",
    ],
  },
  {
    id: "tokens",
    title: "Tokens and cryptography",
    level: "Intermediate",
    topics: [],
  },
  {
    id: "authorization",
    title: "Authorization models",
    level: "Intermediate",
    topics: [
      "Relationship-based access control (ReBAC)",
      "Rich Authorization Requests (RFC 9396)",
      "Step-up authentication and incremental consent",
    ],
  },
  {
    id: "security",
    title: "Security",
    level: "Intermediate to advanced",
    topics: [],
  },
  {
    id: "advanced",
    title: "Advanced topics",
    level: "Advanced",
    topics: [],
  },
] as const satisfies readonly {
  id: string;
  title: string;
  level: string;
  topics: readonly string[];
}[];

export const tracks = curriculum.map(({ id }) => id);

export const lessonDiagrams = [
  "authn-vs-authz",
  "actors-and-boundaries",
  "token-consumers",
  "token-formats",
  "oidc-id-token-validation",
  "oidc-discovery-jwks-userinfo",
  "authz-scopes-vs-permissions",
  "authz-rbac-vs-abac",
  "authz-audience-least-privilege",
  "sec-csrf-and-pkce",
  "sec-redirect-uri-matching",
  "sec-refresh-token-rotation",
  "sec-mixup-and-iss",
  "sec-deprecated-vs-modern",
  "sec-clickjacking-frame-ancestors",
  "sec-par-integrity",
  "sec-bff-vs-spa",
  "adv-exchange-dpop-mtls",
  "adv-federation-multitenancy",
  "adv-metadata-interop",
  "oauth-refresh-lifecycle",
  "oauth-endpoints-consent",
  "tokens-jws-vs-jwe",
  "tokens-introspection-revocation",
  "tokens-key-rotation",
] as const;

export type LessonDiagramId = (typeof lessonDiagrams)[number];
