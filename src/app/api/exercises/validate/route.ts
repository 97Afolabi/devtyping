import { NextResponse } from "next/server";
import { requireSubmitter } from "../../../../lib/server/firebase-auth";
import { findSubmissionConflicts } from "../../../../lib/server/firestore-admin";
import { readGuardedBody } from "../../../../lib/server/api-guard";
import { validateSubmission } from "../../../../lib/server/exercise-parsers";

// Checks a submission without saving it. Returns every error in one response.
export async function POST(request: Request) {
  try {
    const user = await requireSubmitter(request);

    const guarded = await readGuardedBody(request, `submit:${user.username}`);
    if ("response" in guarded) {
      return guarded.response;
    }
    const body = guarded.body;

    const { errors, value } = validateSubmission(body);
    if (!value) {
      return NextResponse.json({ valid: false, errors });
    }

    const conflicts = await findSubmissionConflicts(
      value.topicSlug,
      value.text,
    );

    return NextResponse.json({
      valid: conflicts.length === 0,
      errors: conflicts,
    });
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : "Unable to validate exercise";

    if (
      errorMessage.includes("authorization") ||
      errorMessage.includes("authentication") ||
      errorMessage.includes("authenticated")
    ) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    return NextResponse.json(
      { error: "Unable to validate exercise" },
      { status: 500 },
    );
  }
}
