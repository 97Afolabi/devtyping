import { Verification } from "../../lib/interfaces/Exercise";

export interface VerificationLabel {
  text: string;
  tone: "pass" | "fail" | "neutral";
}

// A result is stale when the text changed after the check ran.
export function describeVerification(
  verification: Verification | undefined,
  currentContentHash: string | undefined,
): VerificationLabel {
  if (!verification) {
    return { text: "Not verified yet", tone: "neutral" };
  }
  if (currentContentHash && verification.contentHash !== currentContentHash) {
    return { text: "Verification is out of date", tone: "neutral" };
  }
  if (verification.status === "pass") {
    return { text: `Verified. ${verification.message}`, tone: "pass" };
  }
  if (verification.status === "fail") {
    return { text: `Failed. ${verification.message}`, tone: "fail" };
  }
  return { text: `Not checked. ${verification.message}`, tone: "neutral" };
}
