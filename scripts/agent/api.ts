export interface SubmissionBody {
  title: string;
  topic: string;
  text: string;
  source: { kind: "original"; origin: "self"; license: "original" };
  category?: string;
  difficulty?: 1 | 2 | 3;
  expectedOutput?: string;
}

export type SubmitResult =
  | { ok: true; slug: string }
  | { ok: false; status: number; error: string; existingSlug?: string };

export interface AgentApi {
  validate(body: SubmissionBody): Promise<{ valid: boolean; errors: string[] }>;
  submit(body: SubmissionBody): Promise<SubmitResult>;
}

// Only this module holds the API key. The model and the sandbox never get it.
export function createApiClient(baseUrl: string, apiKey: string): AgentApi {
  const post = (path: string, body: SubmissionBody) =>
    fetch(`${baseUrl}${path}`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${apiKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
    });

  return {
    async validate(body) {
      const response = await post("/api/exercises/validate", body);
      const json = await response.json();
      if (!response.ok) {
        return {
          valid: false,
          errors: json.errors ?? [json.error ?? "Failed"],
        };
      }
      return { valid: json.valid, errors: json.errors };
    },
    async submit(body) {
      const response = await post("/api/exercises", body);
      const json = await response.json();
      return response.ok
        ? { ok: true, slug: json.slug }
        : {
            ok: false,
            status: response.status,
            error: json.error ?? "Failed",
            existingSlug: json.existingSlug,
          };
    },
  };
}

export async function fetchTopicSlugs(baseUrl: string): Promise<string[]> {
  const response = await fetch(`${baseUrl}/api/topics`);
  const json = await response.json();
  return (json.topics as { slug: string }[]).map((topic) => topic.slug);
}
