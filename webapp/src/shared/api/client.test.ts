import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createApiClient } from "./client";

const response = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    headers: { "Content-Type": "application/json" },
    status,
  });

describe("API client token refresh", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("refreshes after a 401 and retries with the new access token", async () => {
    fetchMock
      .mockResolvedValueOnce(response(401, { detail: "Token expired" }))
      .mockResolvedValueOnce(response(200, { filters: {} }))
      .mockResolvedValueOnce(response(200, { filters: {} }));
    const refreshAccessToken = vi.fn().mockResolvedValue("fresh-token");
    const api = createApiClient("expired-token", refreshAccessToken);

    await expect(api.getFilters()).resolves.toEqual({ filters: {} });
    await expect(api.getFilters()).resolves.toEqual({ filters: {} });

    expect(refreshAccessToken).toHaveBeenCalledOnce();
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(
      new Headers(fetchMock.mock.calls[0][1]?.headers).get("Authorization"),
    ).toBe("Bearer expired-token");
    expect(
      new Headers(fetchMock.mock.calls[1][1]?.headers).get("Authorization"),
    ).toBe("Bearer fresh-token");
    expect(
      new Headers(fetchMock.mock.calls[2][1]?.headers).get("Authorization"),
    ).toBe("Bearer fresh-token");
  });

  it("does not refresh on a 403 response", async () => {
    fetchMock.mockResolvedValueOnce(response(403, { detail: "Forbidden" }));
    const refreshAccessToken = vi.fn().mockResolvedValue("fresh-token");
    const api = createApiClient("current-token", refreshAccessToken);

    await expect(api.getFilters()).rejects.toMatchObject({ status: 403 });

    expect(refreshAccessToken).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("returns the original 401 when refresh finds no valid session", async () => {
    fetchMock.mockResolvedValueOnce(response(401, { detail: "Token expired" }));
    const refreshAccessToken = vi.fn().mockResolvedValue(null);
    const api = createApiClient("expired-token", refreshAccessToken);

    await expect(api.getFilters()).rejects.toMatchObject({ status: 401 });

    expect(refreshAccessToken).toHaveBeenCalledOnce();
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("does not retry again if the retried request also returns 401", async () => {
    fetchMock
      .mockResolvedValueOnce(response(401, { detail: "Token expired" }))
      .mockResolvedValueOnce(response(401, { detail: "Token rejected" }));
    const refreshAccessToken = vi.fn().mockResolvedValue("fresh-token");
    const api = createApiClient("expired-token", refreshAccessToken);

    await expect(api.getFilters()).rejects.toMatchObject({ status: 401 });

    expect(refreshAccessToken).toHaveBeenCalledOnce();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("shares one refresh between concurrent requests", async () => {
    fetchMock
      .mockResolvedValueOnce(response(401, { detail: "Token expired" }))
      .mockResolvedValueOnce(response(401, { detail: "Token expired" }))
      .mockResolvedValueOnce(response(200, { filters: {} }))
      .mockResolvedValueOnce(response(200, { filters: {} }));
    let resolveRefresh: (token: string) => void = () => {};
    const refreshAccessToken = vi.fn(
      () =>
        new Promise<string>((resolve) => {
          resolveRefresh = resolve;
        }),
    );
    const api = createApiClient("expired-token", refreshAccessToken);

    const requests = [api.getFilters(), api.getFilters()];
    await Promise.resolve();
    expect(refreshAccessToken).toHaveBeenCalledOnce();
    resolveRefresh("fresh-token");

    await expect(Promise.all(requests)).resolves.toEqual([
      { filters: {} },
      { filters: {} },
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });
});
