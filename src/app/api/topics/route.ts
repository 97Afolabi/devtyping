import { NextResponse } from "next/server";
import { refreshContentPages } from "../../../lib/server/refresh-content";
import { requireAdminUser } from "../../../lib/server/firebase-auth";
import {
  createTopic,
  TopicExistsError,
} from "../../../lib/server/firestore-admin";

interface CreateTopicRequestBody {
  title?: string;
  summary?: string;
  description?: string;
}

export async function POST(request: Request) {
  try {
    await requireAdminUser(request);

    const body = (await request.json()) as CreateTopicRequestBody;
    const title = body.title?.trim();
    const summary = body.summary?.trim();
    const description = body.description?.trim();

    if (!title) {
      return NextResponse.json({ error: "Topic is required" }, { status: 400 });
    }

    await createTopic({
      title,
      summary: summary ?? "",
      description: description ?? "",
    });

    refreshContentPages();
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof TopicExistsError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }

    const errorMessage =
      error instanceof Error ? error.message : "Unable to create topic";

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
      { error: "Unable to create topic" },
      { status: 500 },
    );
  }
}
