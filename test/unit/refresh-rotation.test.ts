import { describe, expect, it } from "vitest";
import { refreshRotationFlow } from "../../src/simulation/flows/refresh-token-rotation";

const event = (id: string) =>
  refreshRotationFlow.events.find((entry) => entry.id === id);

describe("refresh token rotation and reuse detection fixture", () => {
  it("rotates RT1 to RT2 and revokes the family on replay", () => {
    const firstReq = event("legit-refresh-request")?.request;
    const firstRes = event("legit-refresh-response")?.response;
    const replayReq = event("attacker-replay-request")?.request;
    const reuseRes = event("reuse-detected-response")?.response;
    const nextReq = event("client-next-refresh")?.request;
    const forcedReauth = event("client-forced-reauth")?.response;

    expect(firstReq?.body).toBeDefined();
    const firstParams = new URLSearchParams(firstReq?.body);
    const replayParams = new URLSearchParams(replayReq?.body);
    const nextParams = new URLSearchParams(nextReq?.body);

    const issued = JSON.parse(firstRes?.body ?? "{}") as {
      refresh_token?: string;
      access_token?: string;
    };

    expect(firstParams.get("grant_type")).toBe("refresh_token");
    expect(issued.refresh_token).toBeTruthy();
    expect(issued.refresh_token).not.toBe(firstParams.get("refresh_token"));

    // Attacker replays spent RT1
    expect(replayParams.get("refresh_token")).toBe(
      firstParams.get("refresh_token"),
    );
    expect(reuseRes?.status).toBe(400);
    expect(JSON.parse(reuseRes?.body ?? "{}").error).toBe("invalid_grant");

    // Legitimate client's RT2 is now revoked too
    expect(nextParams.get("refresh_token")).toBe(issued.refresh_token);
    expect(forcedReauth?.status).toBe(400);
    expect(JSON.parse(forcedReauth?.body ?? "{}").error).toBe("invalid_grant");
  });
});
