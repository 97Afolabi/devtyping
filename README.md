This is a [Next.js](https://nextjs.org/) project bootstrapped with [`create-next-app`](https://github.com/vercel/next.js/tree/canary/packages/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open <http://localhost:3000> with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/basic-features/font-optimization) to automatically optimize and load Inter, a custom Google Font.

## Learn More

To learn more about Next.js, take a look at the following resources:

* [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
* [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js/) - your feedback and contributions are welcome!

## Firestore Rules Tests

Rules tests run against the Firestore emulator. You need Java 11 or newer (Java 21 for firebase-tools 15 and newer).

```bash
yarn test:rules
```

## Content Hash Backfill

Each exercise has a `contentHash` in `exercise_details`. Each hash has a record in `content_hashes/{hash}` that holds the slug. Run the backfill once to add these to existing exercises.

1. Set `FIREBASE_SERVICE_ACCOUNT_JSON` for a non-production Firebase project.
2. Run a dry run. It prints the project, the planned writes and any duplicates. It does not change data.

```bash
node scripts/backfill-content-hashes.ts
```

3. Run the script again with `--apply` to write the data.

```bash
node scripts/backfill-content-hashes.ts --apply
```

You can run the script more than once. It never overwrites an existing hash record. It never deletes or deactivates duplicates. It only reports them.

## Quality Checks

Run checks with yarn:

```bash
yarn lint
yarn build
```

## Contributor API

These routes accept a human Firebase token or the agent key (see Agent Access).

| Route | Purpose |
|---|---|
| `GET /api/topics` | Lists active topics. No sign-in needed. |
| `POST /api/exercises/validate` | Checks a submission and returns every error. Saves nothing. |
| `POST /api/exercises` | Creates a sample. Returns `{ ok, slug }`. |
| `PATCH /api/exercises/[slug]` | Updates a sample. Admins, and the agent for its own samples. |
| `DELETE /api/exercises/[slug]` | Admin only. Deletes a sample and frees its content hash. |

Submission fields: `title`, `topic`, `text`, `source`, and the optional `practiceLinks`, `category`, `difficulty` and `expectedOutput`. `expectedOutput` is the exact output of the code. A verifier compares it with the real output.

Status codes:

* 400: invalid input. The response has an `errors` list with every problem.
* 401: missing or invalid credentials.
* 403: not allowed.
* 409: the content already exists. The response has `existingSlug`.
* 413: the body is larger than 100 KB.
* 429: more than 20 requests in one minute for one user. The server counts per instance, so treat this as a soft limit.

Limits: the title has at most 150 characters. The text has at most 50,000 characters. `expectedOutput` has at most 10,000 characters.

A reviewer (admin) can also send `topic` in a `PATCH` to move a sample to another topic. Both topic counts update. The agent cannot change the topic.

## Sample Verifier

The verifier runs pending samples and saves a pass or fail result. The Review page shows the result.

* JavaScript and TypeScript samples run in a Docker container. The container has no network, no capabilities, a read-only file system, 256 MB of memory, and no environment variables. The default image is `node:24-alpine`.
* YAML and JSON samples get a parser check. The check does not validate a schema.
* A sample needs `expectedOutput` to run. The verifier compares the output after it removes CRLF and trailing whitespace.
* A topic with no runner is skipped.
* A result is out of date when the text hash changed after the check.

Install Docker, then set `FIREBASE_SERVICE_ACCOUNT_JSON` and run:

```bash
yarn verify:pending
```

Add `--dry-run` to print results without saving them. Add `--force` to check samples again.

## Drafting Agent

The agent drafts a sample, tests it in the sandbox, reviews it with a second model call, validates it, and submits it. It stops after three attempts. It stops at once when the content already exists.

| Variable | Use |
|---|---|
| `ANTHROPIC_API_KEY` | The model client only. |
| `AGENT_API_KEY` | The submit step only. The model and the sandbox never get it. |
| `AGENT_MODEL` | Optional. The default is `claude-sonnet-5-5`. |
| `AGENT_BASE_URL` | Optional. The default is `http://localhost:3000`. |

```bash
node scripts/agent/cli.ts --topic javascript --idea "debounce a function"
```

Add `--allow-unverified` for a topic with no runner.

To measure draft quality, run the 20 cases in `scripts/agent/evals/cases.json`. The script drafts and tests each case once. It does not submit.

```bash
node scripts/agent/eval.ts
```

## Agent Access

An agent can submit samples with an API key. Humans keep using the web form and GitHub sign-in.

Set these environment variables on the server:

| Variable | Value |
|---|---|
| `AGENT_API_KEY` | A long random string. |
| `AGENT_AUTHOR` | The GitHub username that owns the agent samples. |
| `AGENT_OWNER_UID` | The Firebase UID of that account. |

The agent sends `Authorization: Bearer <AGENT_API_KEY>` to `POST /api/exercises`. The server checks that the user record for `AGENT_OWNER_UID` has the username `AGENT_AUTHOR`. The agent never has admin rights, even if the linked account is an admin. Admin routes reject the key.

A GitHub rename does not update the stored username. Change the user record and `AGENT_AUTHOR` together.

## Managing Topics

Only admins can add or edit topics. Admins see a Topics link in the menu.

1. Open `/topics`. The page lists the topics with their slugs and sample counts. It shows 10 topics on each page. Use **Previous** and **Next** to change the page.
2. Select **Add topic** to add a topic. A dialog opens with an empty form.
3. Select **Edit** on a row to change a topic. The same dialog opens with the current values.
4. Select **Save**. The list refreshes.

An edit can change the title, the summary and the description. The slug stays the same, so the page address and the links to samples do not change. An edit never changes the sample counts or the status. `PATCH /api/topics/[slug]` is admin only. It returns 404 for an unknown topic.

## Security Notes

* Privileged write operations are handled through authenticated API routes:
  * `/api/topics`
  * `/api/topics/[slug]` (PATCH)
  * `/api/exercises`
  * `/api/exercises/[slug]` (PATCH)
  * `/api/exercises/[slug]/status`
* Firestore rules baseline is defined in `firestore.rules`.
* `PATCH /api/exercises/[slug]` updates a sample. Admins can update any sample. The agent can update only samples where the author is `AGENT_AUTHOR`. Send any of `title`, `text`, `practiceLinks`, `category` and `difficulty`. The slug and votes stay the same. A text change updates the content hash. The route returns 409 when the new text already exists, and when the backfill did not run. An admin update keeps the status. An agent update of a live sample sets it to inactive until a reviewer approves it again.
* Clients cannot create exercises. Clients cannot write `exercise_details` or `content_hashes`. Only the Admin SDK writes them, through the API routes. Users cannot change their own `username`.
* `POST /api/exercises` rejects a sample when its content hash already exists. It returns HTTP 409. The check ignores the title, the slug and practice links. Line endings and trailing whitespace do not change the hash.

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template\&filter=next.js\&utm_source=create-next-app\&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/deployment) for more details.
