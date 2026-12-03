import { describe, expect, it } from "vitest";
import { parDpopFlow } from "../../src/simulation/flows/par-dpop-flow";

const event = (id: string) =>
  parDpopFlow.events.find((entry) => entry.id === id);

describe("PAR and DPoP-bound API call fixture", () => {
  it("pushes parameters to /par, uses request_uri, and binds API calls with DPoP", () => {
    const parReq = event("par-request")?.request;
    const parRes = event("par-response")?.response;
    const authReq = event("front-channel-par-authorize")?.request;
    const tokenReq = event("dpop-token-request")?.request;
    const tokenRes = event("dpop-token-response")?.response;
    const apiReq = event("dpop-api-request")?.request;

    expect(parReq?.url).toContain("/par");
    expect(parRes?.status).toBe(201);
    const parBody = JSON.parse(parRes?.body ?? "{}") as {
      request_uri?: string;
    };
    expect(parBody.request_uri).toMatch(/^urn:ietf:params:oauth:request_uri:/);

    const authUrl = new URL(authReq?.url ?? "https://invalid.example");
    expect(authUrl.searchParams.get("request_uri")).toBe(parBody.request_uri);
    expect(authUrl.searchParams.get("scope")).toBeNull();

    expect(tokenReq?.headers?.DPoP).toBeTruthy();
    const issued = JSON.parse(tokenRes?.body ?? "{}") as {
      token_type?: string;
      access_token?: string;
    };
    expect(issued.token_type).toBe("DPoP");

    expect(apiReq?.headers?.Authorization).toBe(`DPoP ${issued.access_token}`);
    expect(apiReq?.headers?.DPoP).toBeTruthy();
    expect(apiReq?.headers?.DPoP).not.toBe(tokenReq?.headers?.DPoP);
  });
});
