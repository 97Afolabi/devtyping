import { NextResponse } from "next/server";
import { requireAdminUser } from "../../../lib/server/firebase-auth";
import {
  createTopic,
  TopicExistsError,
} from "../../../lib/server/firestore-admin";
import { listActiveTopics } from "../../../lib/server/firestore-read";

interface CreateTopicRequestBody {
  title?: string;
  summary?: string;
  description?: string;
}

// Public list of topics. The agent uses it to pick a topic slug.
export async function GET() {
  try {
    const topics = await listActiveTopics();
    return NextResponse.json({ topics });
  } catch {
    return NextResponse.json(
      { error: "Unable to list topics" },
      { status: 500 },
    );
  }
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
