import { checkConfig } from "./config-check.ts";
import { compareOutput } from "./compare.ts";
import { detectRunner, type Runner } from "./languages.ts";
import type { SandboxResult } from "./sandbox.ts";

export interface VerificationResult {
  status: "pass" | "fail" | "skipped";
  message: string;
  checkedAt: string;
  contentHash: string;
}

export interface VerifyInput {
  text: string;
  expectedOutput?: string;
  topicSlug: string;
  category?: string;
  contentHash: string;
}

export type RunNode = (
  runner: Extract<Runner, { kind: "node" }>,
  code: string,
) => Promise<SandboxResult>;

const MAX_MESSAGE_LENGTH = 500;
const clip = (text: string) => text.trim().slice(0, MAX_MESSAGE_LENGTH);

export async function verifyExercise(
  input: VerifyInput,
  runNode: RunNode,
  now: () => Date = () => new Date(),
): Promise<VerificationResult> {
  const finish = (
    status: VerificationResult["status"],
    message: string,
  ): VerificationResult => ({
    status,
    message,
    checkedAt: now().toISOString(),
    contentHash: input.contentHash,
  });

  const runner = detectRunner(input.topicSlug, input.category);
  if (!runner) {
    return finish("skipped", "No runner for this topic");
  }

  if (runner.kind === "config") {
    const check = checkConfig(runner.format, input.text);
    return check.ok
      ? finish("pass", `Valid ${runner.format}`)
      : finish("fail", clip(check.message));
  }

  if (!input.expectedOutput) {
    return finish("skipped", "No expectedOutput to compare");
  }

  const result = await runNode(runner, input.text);
  if (result.timedOut) {
    return finish("fail", "The code did not finish in time");
  }
  if (result.exitCode !== 0) {
    return finish(
      "fail",
      clip(`Exit code ${result.exitCode}. ${result.stderr}`),
    );
  }

  const comparison = compareOutput(input.expectedOutput, result.stdout);
  return comparison.ok
    ? finish("pass", "Output matches expectedOutput")
    : finish(
        "fail",
        clip(
          `Line ${comparison.line}: expected "${comparison.expected}", got "${comparison.actual}"`,
        ),
      );
}
