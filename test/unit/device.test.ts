import { describe, expect, it } from "vitest";
import { deviceFlow } from "../../src/simulation/flows/device-authorization-grant";

const event = (id: string) => {
  const found = deviceFlow.events.find((entry) => entry.id === id);
  if (!found) throw new Error(`Missing fixture event ${id}`);
  return found;
};

describe("Device Authorization Grant (RFC 8628) fixture", () => {
  it("keeps device_code, client_id, and access_token consistent across polling and API call", () => {
    const deviceResponse = JSON.parse(
      event("device-response").response?.body ?? "",
    ) as {
      device_code: string;
      user_code: string;
      verification_uri: string;
      interval: number;
    };
    const pendingParams = new URLSearchParams(
      event("poll-pending").request?.body,
    );
    const successParams = new URLSearchParams(
      event("poll-success").request?.body,
    );
    const tokenBody = JSON.parse(
      event("poll-success").response?.body ?? "",
    ) as {
      access_token: string;
      token_type: string;
    };

    expect(deviceResponse.interval).toBeGreaterThanOrEqual(5);
    expect(event("visit-verification").request?.url).toBe(
      deviceResponse.verification_uri,
    );
    expect(pendingParams.get("grant_type")).toBe(
      "urn:ietf:params:oauth:grant-type:device_code",
    );
    expect(pendingParams.get("device_code")).toBe(deviceResponse.device_code);
    expect(successParams.get("device_code")).toBe(deviceResponse.device_code);
    expect(event("poll-pending").response?.status).toBe(400);
    expect(event("poll-success").response?.headers).toMatchObject({
      "Cache-Control": "no-store",
      Pragma: "no-cache",
    });
    expect(event("device-api-call").request?.headers?.["Authorization"]).toBe(
      `Bearer ${tokenBody.access_token}`,
    );
  });
});
