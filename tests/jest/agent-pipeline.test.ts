import type { AgentApi } from "../../scripts/agent/api.ts";
import {
  draftAndTest,
  parseDraft,
  runAgent,
  type AgentDeps,
} from "../../scripts/agent/pipeline.ts";
import type { VerificationResult } from "../../scripts/verifier/verify.ts";

const task = { topicSlug: "javascript", idea: "debounce" };
const longText = Array.from({ length: 32 }, (_, i) => `// line ${i}`).join(
  "\n",
);

const draftReply = (overrides: object = {}) =>
  JSON.stringify({
    title: "Debounce",
    text: longText,
    expectedOutput: "done",
    category: "functions",
    difficulty: 2,
    ...overrides,
  });
const approve = JSON.stringify({ approved: true, issues: [] });

const pass: VerificationResult = {
  status: "pass",
  message: "ok",
  checkedAt: "t",
  contentHash: "h",
};

function setup(replies: string[], overrides: Partial<AgentDeps> = {}) {
  const complete = jest.fn();
  replies.forEach((reply) => complete.mockResolvedValueOnce(reply));
  const api: jest.Mocked<AgentApi> = {
    validate: jest.fn().mockResolvedValue({ valid: true, errors: [] }),
    submit: jest.fn().mockResolvedValue({ ok: true, slug: "debounce-1" }),
  };
  const verify = jest.fn().mockResolvedValue(pass);
  const deps: AgentDeps = { model: { complete }, verify, api, ...overrides };
  return { complete, api, verify, deps };
}

describe("parseDraft", () => {
  it("reads JSON inside a code fence", () => {
    const draft = parseDraft("```json\n" + draftReply() + "\n```");
    expect(draft.title).toBe("Debounce");
    expect(draft.difficulty).toBe(2);
  });

  it("rejects text that is not JSON", () => {
    expect(() => parseDraft("no json here")).toThrow("not valid JSON");
  });

  it("rejects a draft with no text", () => {
    expect(() => parseDraft(JSON.stringify({ title: "x" }))).toThrow("no text");
  });
});

describe("draftAndTest", () => {
  it("reports a draft that is too short", async () => {
    const { deps, verify } = setup([draftReply({ text: "one line" })]);

    const { problems } = await draftAndTest(task, [], deps);

    expect(problems[0]).toMatch(/at least 30/);
    expect(verify).not.toHaveBeenCalled();
  });

  it("reports a failed test", async () => {
    const { deps } = setup([draftReply()], {
      verify: jest
        .fn()
        .mockResolvedValue({ ...pass, status: "fail", message: "Line 1" }),
    });

    expect((await draftAndTest(task, [], deps)).problems[0]).toMatch(
      /Test fail. Line 1/,
    );
  });

  it("treats a skipped test as a problem unless unverified drafts are allowed", async () => {
    const skipped = jest.fn().mockResolvedValue({ ...pass, status: "skipped" });

    const strict = setup([draftReply()], { verify: skipped });
    const loose = setup([draftReply()], {
      verify: skipped,
      requireVerified: false,
    });

    expect((await draftAndTest(task, [], strict.deps)).problems).toHaveLength(
      1,
    );
    expect((await draftAndTest(task, [], loose.deps)).problems).toHaveLength(0);
  });
});

describe("runAgent", () => {
  it("submits on the first attempt", async () => {
    const { deps, api } = setup([draftReply(), approve]);

    await expect(runAgent(task, deps)).resolves.toEqual({
      status: "submitted",
      slug: "debounce-1",
      attempts: 1,
    });
    expect(api.submit).toHaveBeenCalledWith(
      expect.objectContaining({
        topic: "javascript",
        source: { kind: "original", origin: "self", license: "original" },
      }),
    );
  });

  it("sends the test failure back to the model and succeeds on attempt 2", async () => {
    const { deps, complete } = setup([draftReply(), draftReply(), approve], {
      verify: jest
        .fn()
        .mockResolvedValueOnce({
          ...pass,
          status: "fail",
          message: "Line 2 differs",
        })
        .mockResolvedValue(pass),
    });

    const outcome = await runAgent(task, deps);

    expect(outcome).toMatchObject({ status: "submitted", attempts: 2 });
    expect(complete.mock.calls[1][0].user).toContain("Line 2 differs");
  });

  it("stops after three attempts", async () => {
    const { deps, complete } = setup(
      Array(3).fill(draftReply({ text: "short" })),
    );

    const outcome = await runAgent(task, deps);

    expect(outcome).toMatchObject({ status: "failed", attempts: 3 });
    expect(complete).toHaveBeenCalledTimes(3);
  });

  it("does not submit when the model review rejects the draft", async () => {
    const rejected = JSON.stringify({
      approved: false,
      issues: ["Comment is wrong"],
    });
    const { deps, api, complete } = setup([
      draftReply(),
      rejected,
      draftReply(),
      approve,
    ]);

    const outcome = await runAgent(task, deps);

    expect(outcome).toMatchObject({ status: "submitted", attempts: 2 });
    expect(complete.mock.calls[2][0].user).toContain("Comment is wrong");
    expect(api.submit).toHaveBeenCalledTimes(1);
  });

  it("stops at once when validation finds a duplicate", async () => {
    const { deps, api, complete } = setup([draftReply(), approve]);
    api.validate.mockResolvedValue({
      valid: false,
      errors: ["An exercise with the same content already exists (x)"],
    });

    const outcome = await runAgent(task, deps);

    expect(outcome).toMatchObject({ status: "duplicate", attempts: 1 });
    expect(complete).toHaveBeenCalledTimes(2);
    expect(api.submit).not.toHaveBeenCalled();
  });

  it("stops at once when the submit returns 409", async () => {
    const { deps, api } = setup([draftReply(), approve]);
    api.submit.mockResolvedValue({
      ok: false,
      status: 409,
      error: "Duplicate",
    });

    await expect(runAgent(task, deps)).resolves.toMatchObject({
      status: "duplicate",
      attempts: 1,
    });
  });

  it("fails without a retry on a server error", async () => {
    const { deps, api } = setup([draftReply(), approve]);
    api.submit.mockResolvedValue({ ok: false, status: 500, error: "Down" });

    await expect(runAgent(task, deps)).resolves.toMatchObject({
      status: "failed",
      attempts: 1,
    });
  });

  it("never puts the API key in a prompt", async () => {
    process.env.AGENT_API_KEY = "secret-agent-key";
    const { deps, complete } = setup([draftReply(), approve]);

    await runAgent(task, deps);

    const prompts = complete.mock.calls
      .map(([p]) => p.system + p.user)
      .join("");
    expect(prompts).not.toContain("secret-agent-key");
    delete process.env.AGENT_API_KEY;
  });
});
