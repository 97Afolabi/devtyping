import Anthropic from "@anthropic-ai/sdk";

export interface Model {
  complete(prompt: { system: string; user: string }): Promise<string>;
}

// The client reads ANTHROPIC_API_KEY. It never sees AGENT_API_KEY.
export function createAnthropicModel(
  modelName = process.env.AGENT_MODEL ?? "claude-sonnet-5-5",
): Model {
  const client = new Anthropic();
  return {
    async complete({ system, user }) {
      const response = await client.messages.create({
        model: modelName,
        max_tokens: 4096,
        system,
        messages: [{ role: "user", content: user }],
      });
      return response.content
        .flatMap((block) => (block.type === "text" ? [block.text] : []))
        .join("");
    },
  };
}
