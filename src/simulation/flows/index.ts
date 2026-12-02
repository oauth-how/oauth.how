import { pkceFlow } from "./authorization-code-pkce";
import { oidcFlow } from "./oidc-authorization-code";

export const flows = {
  "authorization-code-pkce": pkceFlow,
  "oidc-authorization-code": oidcFlow,
} as const;

export function isFlowId(value: unknown): value is keyof typeof flows {
  return typeof value === "string" && Object.hasOwn(flows, value);
}
