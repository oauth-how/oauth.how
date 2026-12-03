import { pkceFlow } from "./authorization-code-pkce";
import { oidcFlow } from "./oidc-authorization-code";
import { deviceFlow } from "./device-authorization-grant";
import { refreshRotationFlow } from "./refresh-token-rotation";

export const flows = {
  "authorization-code-pkce": pkceFlow,
  "oidc-authorization-code": oidcFlow,
  "device-authorization-grant": deviceFlow,
  "refresh-token-rotation": refreshRotationFlow,
} as const;

export function isFlowId(value: unknown): value is keyof typeof flows {
  return typeof value === "string" && Object.hasOwn(flows, value);
}
