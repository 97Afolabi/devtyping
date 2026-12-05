import { NextResponse } from "next/server";
import { refreshContentPages } from "../../../../lib/server/refresh-content";
import { requireAdminUser } from "../../../../lib/server/firebase-auth";
import {
  UnknownTopicError,
  updateTopic,
  UpdateTopicInput,
} from "../../../../lib/server/topics-admin";

type TopicRouteContext = {
  params: Promise<{ slug: string }>;
};

function parseUpdateBody(value: unknown): UpdateTopicInput {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error("Request body must be a JSON object");
  }
  const body = value as Record<string, unknown>;
  const input: UpdateTopicInput = {};

  if (body.title !== undefined) {
    if (typeof body.title !== "string" || !body.title.trim()) {
      throw new Error("Title must be a non-empty string");
    }
    input.title = body.title.trim();
  }
  for (const field of ["summary", "description"] as const) {
    if (body[field] !== undefined) {
      if (typeof body[field] !== "string") {
        throw new Error(`${field} must be a string`);
      }
      input[field] = (body[field] as string).trim();
    }
  }

  if (Object.keys(input).length === 0) {
    throw new Error("Provide at least one field to update");
  }
  return input;
}

export async function PATCH(request: Request, context: TopicRouteContext) {
  try {
    await requireAdminUser(request);

    let input: UpdateTopicInput;
    try {
      input = parseUpdateBody(await request.json());
    } catch (error) {
      return NextResponse.json(
        { error: error instanceof Error ? error.message : "Invalid input" },
        { status: 400 },
      );
    }

    const { slug } = await context.params;
    await updateTopic(slug, input);
    refreshContentPages();

    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof UnknownTopicError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }

    const errorMessage =
      error instanceof Error ? error.message : "Unable to update topic";

    if (errorMessage === "Forbidden") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (
      errorMessage.includes("authorization") ||
      errorMessage.includes("authentication") ||
      errorMessage.includes("authenticated")
    ) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    return NextResponse.json(
      { error: "Unable to update topic" },
      { status: 500 },
    );
  }
}
