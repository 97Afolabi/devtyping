import {
  requireAdminUser,
  requireSubmitter,
} from "../../src/lib/server/firebase-auth";
import { adminDb, getAdminAuth } from "../../src/lib/server/firebase-admin";

jest.mock("../../src/lib/server/firebase-admin", () => ({
  getAdminAuth: jest.fn(),
  adminDb: { collection: jest.fn() },
}));

const AGENT_KEY = "agent-key-with-plenty-of-length-0123456789";
const originalEnv = process.env;

function requestWith(token?: string) {
  return new Request("http://localhost", {
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
}

describe("requireSubmitter", () => {
  const verifyIdToken = jest.fn();
  const userGet = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    process.env = {
      ...originalEnv,
      AGENT_API_KEY: AGENT_KEY,
      AGENT_AUTHOR: "agent-owner",
      AGENT_OWNER_UID: "owner-uid",
    };
    (getAdminAuth as jest.Mock).mockResolvedValue({ verifyIdToken });
    (adminDb.collection as jest.Mock).mockReturnValue({
      doc: () => ({ get: userGet }),
    });
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it("accepts the agent key and returns the linked username", async () => {
    userGet.mockResolvedValue({ data: () => ({ username: "agent-owner" }) });

    await expect(requireSubmitter(requestWith(AGENT_KEY))).resolves.toEqual({
      username: "agent-owner",
      isAdmin: false,
      isAgent: true,
    });
  });

  it("never gives the agent admin rights", async () => {
    userGet.mockResolvedValue({
      data: () => ({ username: "agent-owner", isAdmin: true }),
    });

    const submitter = await requireSubmitter(requestWith(AGENT_KEY));
    expect(submitter.isAdmin).toBe(false);
  });

  it("rejects when the owner username does not match AGENT_AUTHOR", async () => {
    userGet.mockResolvedValue({ data: () => ({ username: "someone-else" }) });

    await expect(requireSubmitter(requestWith(AGENT_KEY))).rejects.toThrow(
      "Unable to resolve authenticated user",
    );
  });

  it("rejects when the owner record does not exist", async () => {
    userGet.mockResolvedValue({ data: () => undefined });

    await expect(requireSubmitter(requestWith(AGENT_KEY))).rejects.toThrow(
      "Unable to resolve authenticated user",
    );
  });

  it("treats a wrong key as a Firebase token and rejects it", async () => {
    verifyIdToken.mockRejectedValue(new Error("bad token"));

    await expect(requireSubmitter(requestWith("wrong-key"))).rejects.toThrow(
      "Invalid authentication token",
    );
  });

  it("rejects a missing key", async () => {
    await expect(requireSubmitter(requestWith())).rejects.toThrow(
      "Missing authorization header",
    );
  });

  it("ignores the agent path when an env variable is missing", async () => {
    delete process.env.AGENT_OWNER_UID;
    verifyIdToken.mockRejectedValue(new Error("bad token"));

    await expect(requireSubmitter(requestWith(AGENT_KEY))).rejects.toThrow(
      "Invalid authentication token",
    );
  });

  it("keeps human sign-in working", async () => {
    verifyIdToken.mockResolvedValue({ uid: "human-uid" });
    userGet.mockResolvedValue({
      exists: true,
      data: () => ({ username: "alice", isAdmin: false }),
    });

    await expect(
      requireSubmitter(requestWith("firebase-token")),
    ).resolves.toEqual({
      username: "alice",
      isAdmin: false,
      isAgent: false,
    });
  });

  it("does not let the agent key pass an admin route", async () => {
    verifyIdToken.mockRejectedValue(new Error("bad token"));

    await expect(requireAdminUser(requestWith(AGENT_KEY))).rejects.toThrow(
      "Invalid authentication token",
    );
  });
});
