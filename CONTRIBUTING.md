# Contributing

Thanks for contributing an exercise. This repo is MIT-licensed, so every exercise needs a clear, compatible licence trail — that's what this document covers.

## Content sourcing policy

### Permitted sources

| Source | Licence | Use |
|---|---|---|
| Your own implementation | original | Preferred. No obligations. |
| TheAlgorithms/* | MIT | Code only — **not** the docs (some of those repos' docs are CC BY-SA). Retain the notice. |
| Exercism track repos | MIT | Exercise names and stubs. Retain the notice. |
| Permissive OSS (MIT/Apache-2.0) | per repo | Real-world code samples. Retain the notice. |
| Algorithm *names* (Wikipedia list, cp-algorithms nav, CLRS TOC) | n/a — ideas | Names and taxonomy only, never the prose. |

### Prohibited sources

- **Copied or closely paraphrased problem statements** from LeetCode, HackerRank, Codewars or any other source. Their terms claim questions and solutions as their property. Write your own statement. You can link to the original with `practiceLinks` (see below).
- **Project Euler content.** CC BY-NC-SA 4.0 — the NonCommercial term forecloses monetisation permanently, and ShareAlike conflicts with this repo's MIT licence.
- **Verbatim cp-algorithms prose or code.** CC BY-SA 4.0 — ShareAlike would infect the exercise. Reimplement from the algorithm's description instead.
- **Any GPL / GFDL / CC-\*-SA content** copied into the repo — incompatible with MIT.
- **Scraping third-party problem catalogues.** Curate practice links by hand or from public indexes.

### The three-layer rule

Every exercise is made of three independently-safe layers:

1. **Title** — the established name of the algorithm/pattern. Not owned by anyone.
2. **Code** — written by you, or copied under a permissive licence with attribution.
3. **Problem statement** — original text that you write. Do not copy it or paraphrase it closely from another source. Use `practiceLinks` to point at where a similar problem lives.

### Sample requirements

Every sample must meet these rules:

- Use 30 or more lines where appropriate. Do not match the length of older samples.
- Use descriptive variable and method names.
- Add short inline comments where they help understanding. Multiple lines are fine.
- Start with a short problem statement that shows the purpose of the code.
- Add a sample input and output to clarify the problem and the expected result.
- Run the code. The output you show must be the real output.
- Do not submit content that already exists. The site rejects a sample when its content hash matches an existing sample.

## Submitting an exercise

Every exercise requires a `source` block declaring where the code came from:

- `kind`: `"original"` (you wrote it), `"derived"` (adapted from a permissively-licensed source), or `"verbatim"` (copied as-is from a permissively-licensed source)
- `origin`: `"self"` for original work, or the upstream repo/project (e.g. `"TheAlgorithms/Go"`, `"exercism/python"`)
- `url` (optional): link to the upstream file, if `kind` isn't `"original"`
- `license`: `"MIT"`, `"CC-BY-SA-4.0"`, `"Apache-2.0"`, or `"original"`
- `attribution` (optional, required when `license` isn't `"original"`): the notice text to carry over

If you're linking to an external practice problem (LeetCode/HackerRank/Codewars/etc.), use the `practiceLinks` field rather than pasting another site's problem statement into the exercise:

- `label`: the problem title only — no description, difficulty rating, or acceptance rate
- `url`: link to the problem
- `provider`: `"leetcode"`, `"hackerrank"`, `"codewars"`, or `"other"`
- `free`: whether the problem is free to access — prefer free problems as the primary link
