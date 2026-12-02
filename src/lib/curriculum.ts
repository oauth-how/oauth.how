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
    topics: [
      "Client Credentials and Device Authorization Grant",
      "Refresh tokens",
      "Endpoints, redirects, scopes, and consent",
    ],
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
    topics: [
      "JWS and JWE",
      "Introspection, expiration, and revocation",
      "Key management and signing-key rotation",
    ],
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
    topics: [
      "State, CSRF, and code interception",
      "Redirect URI validation",
      "Theft, replay, and refresh token rotation",
      "Issuer and audience checks",
      "Deprecated and discouraged flows",
    ],
  },
  {
    id: "advanced",
    title: "Advanced topics",
    level: "Advanced",
    topics: [
      "Token exchange, DPoP, PAR, and mTLS",
      "Federation and multi-tenancy",
      "OAuth metadata and interoperability",
    ],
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
] as const;

export type LessonDiagramId = (typeof lessonDiagrams)[number];
