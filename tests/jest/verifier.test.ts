import { compareOutput } from "../../scripts/verifier/compare.ts";
import { checkConfig } from "../../scripts/verifier/config-check.ts";
import { detectRunner } from "../../scripts/verifier/languages.ts";
import {
  buildDockerArgs,
  runInSandbox,
  type Exec,
  type SandboxResult,
} from "../../scripts/verifier/sandbox.ts";
import { verifyExercise } from "../../scripts/verifier/verify.ts";

const fixedNow = () => new Date("2026-12-01T00:00:00.000Z");
const base = {
  text: "console.log(3)",
  topicSlug: "javascript",
  contentHash: "h",
};
const ok: SandboxResult = { exitCode: 0, stdout: "3\n", stderr: "", timedOut: false };

describe("detectRunner", () => {
  it("maps topics to runners", () => {
    expect(detectRunner("javascript")).toEqual({
      kind: "node",
      extension: "js",
    });
    expect(detectRunner("TypeScript")).toEqual({
      kind: "node",
      extension: "ts",
    });
    expect(detectRunner("kubernetes")).toEqual({
      kind: "config",
      format: "yaml",
    });
  });

  it("falls back to the category", () => {
    expect(detectRunner("devops", "yaml")).toEqual({
      kind: "config",
      format: "yaml",
    });
  });

  it("returns null for an unknown language", () => {
    expect(detectRunner("rust")).toBeNull();
  });
});

describe("compareOutput", () => {
  it("ignores CRLF and trailing whitespace", () => {
    expect(compareOutput("a\nb", "a  \r\nb\r\n\r\n")).toEqual({ ok: true });
  });

  it("reports the first different line", () => {
    expect(compareOutput("a\nb", "a\nc")).toEqual({
      ok: false,
      line: 2,
      expected: "b",
      actual: "c",
    });
  });

  it("reports a missing line", () => {
    expect(compareOutput("a\nb", "a")).toMatchObject({
      ok: false,
      line: 2,
      actual: "(no line)",
    });
  });
});

describe("checkConfig", () => {
  it("accepts valid YAML and JSON", () => {
    expect(checkConfig("yaml", "a:\n  b: 1\n")).toEqual({ ok: true });
    expect(checkConfig("json", '{"a":1}')).toEqual({ ok: true });
  });

  it("rejects invalid YAML and JSON", () => {
    expect(checkConfig("yaml", "a: [1, 2").ok).toBe(false);
    expect(checkConfig("json", "{a:1}").ok).toBe(false);
  });
});

describe("buildDockerArgs", () => {
  const args = buildDockerArgs({
    containerName: "c1",
    codeDirectory: "/tmp/x",
    fileName: "main.js",
  });

  it("removes network access and privileges", () => {
    expect(args).toEqual(
      expect.arrayContaining([
        "--network",
        "none",
        "--read-only",
        "--cap-drop",
        "ALL",
      ]),
    );
    expect(args).toEqual(
      expect.arrayContaining(["--security-opt", "no-new-privileges"]),
    );
  });

  it("mounts the code read-only and passes no environment variables", () => {
    expect(args).toContain("/tmp/x:/work:ro");
    expect(args).not.toContain("-e");
    expect(args).not.toContain("--env");
  });
});

describe("runInSandbox", () => {
  const runner = { kind: "node", extension: "js" } as const;

  it("passes the docker arguments to the executor", async () => {
    const exec: Exec = jest.fn().mockResolvedValue(ok);

    await expect(
      runInSandbox(runner, "console.log(3)", { exec }),
    ).resolves.toEqual(ok);
    expect(exec).toHaveBeenCalledWith(
      "docker",
      expect.arrayContaining(["--network", "none"]),
      10_000,
    );
  });

  it("kills the container after a timeout", async () => {
    const exec: Exec = jest
      .fn()
      .mockResolvedValueOnce({ ...ok, exitCode: null, timedOut: true })
      .mockResolvedValueOnce(ok);

    await runInSandbox(runner, "while(true){}", { exec });

    expect((exec as jest.Mock).mock.calls[1][1][0]).toBe("kill");
  });
});

describe("verifyExercise", () => {
  const run = (result = ok) => jest.fn().mockResolvedValue(result);

  it("passes when the output matches", async () => {
    const result = await verifyExercise(
      { ...base, expectedOutput: "3" },
      run(),
      fixedNow,
    );

    expect(result).toEqual({
      status: "pass",
      message: "Output matches expectedOutput",
      checkedAt: "2026-12-01T00:00:00.000Z",
      contentHash: "h",
    });
  });

  it("fails when the output differs", async () => {
    const result = await verifyExercise(
      { ...base, expectedOutput: "4" },
      run(),
      fixedNow,
    );

    expect(result.status).toBe("fail");
    expect(result.message).toContain('expected "4", got "3"');
  });

  it("fails on a non-zero exit code", async () => {
    const result = await verifyExercise(
      { ...base, expectedOutput: "3" },
      run({ ...ok, exitCode: 1, stderr: "ReferenceError: x" }),
      fixedNow,
    );

    expect(result.status).toBe("fail");
    expect(result.message).toContain("ReferenceError");
  });

  it("fails on a timeout", async () => {
    const result = await verifyExercise(
      { ...base, expectedOutput: "3" },
      run({ ...ok, exitCode: null, timedOut: true }),
      fixedNow,
    );

    expect(result).toMatchObject({
      status: "fail",
      message: "The code did not finish in time",
    });
  });

  it("skips when there is no expectedOutput", async () => {
    const runNode = run();

    const result = await verifyExercise(base, runNode, fixedNow);

    expect(result.status).toBe("skipped");
    expect(runNode).not.toHaveBeenCalled();
  });

  it("skips an unknown language without running code", async () => {
    const runNode = run();

    const result = await verifyExercise(
      { ...base, topicSlug: "rust", expectedOutput: "3" },
      runNode,
      fixedNow,
    );

    expect(result.status).toBe("skipped");
    expect(runNode).not.toHaveBeenCalled();
  });

  it("checks configuration samples with a parser and does not run code", async () => {
    const runNode = run();

    const good = await verifyExercise(
      { ...base, topicSlug: "yaml", text: "a: 1" },
      runNode,
      fixedNow,
    );
    const bad = await verifyExercise(
      { ...base, topicSlug: "yaml", text: "a: [1" },
      runNode,
      fixedNow,
    );

    expect(good.status).toBe("pass");
    expect(bad.status).toBe("fail");
    expect(runNode).not.toHaveBeenCalled();
  });
});
