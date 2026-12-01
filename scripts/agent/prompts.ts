export const SAMPLE_REQUIREMENTS = `- Use 30 or more lines of code and comments.
- Use descriptive variable and function names.
- Add short inline comments where they help understanding. Use several lines where needed.
- Start with a comment block that holds a short problem statement. Write it yourself. Do not copy or closely paraphrase text from any website.
- Add a sample input and the sample output in the comment block.
- Print the result with console.log so the output is easy to check.
- Do not use the network, files, environment variables or random values. The output must be the same on every run.`;

export const DRAFT_SYSTEM = `You write code samples for a site where people learn concepts by typing code.
Reply with one JSON object and nothing else. Use these keys:
"title" (the common name of the concept), "text" (the full code), "expectedOutput" (the exact text the code prints), "category" (a short label), "difficulty" (1, 2 or 3).
The code runs in a sandbox with no network. Requirements for "text":
${SAMPLE_REQUIREMENTS}`;

export const REVIEW_SYSTEM = `You review a code sample against these requirements:
${SAMPLE_REQUIREMENTS}
Also check that the problem statement looks original and that the comments are correct.
Reply with one JSON object and nothing else: {"approved": true or false, "issues": ["short issue", ...]}.`;

export function draftPrompt(
  topicSlug: string,
  idea: string,
  feedback: string[],
): string {
  const lines = [`Topic: ${topicSlug}`, `Concept to show: ${idea}`];
  if (feedback.length > 0) {
    lines.push(
      "Your last attempt failed. Fix every problem below.",
      ...feedback.map((item) => `- ${item}`),
    );
  }
  return lines.join("\n");
}
