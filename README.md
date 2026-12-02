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

## Security Notes

* Privileged write operations are handled through authenticated API routes:
  * `/api/topics`
  * `/api/exercises`
  * `/api/exercises/[slug]/status`
* Firestore rules baseline is defined in `firestore.rules`.
* Clients cannot create exercises. Clients cannot write `exercise_details` or `content_hashes`. Only the Admin SDK writes them, through the API routes. Users cannot change their own `username`.
* `POST /api/exercises` rejects a sample when its content hash already exists. It returns HTTP 409. The check ignores the title, the slug and practice links. Line endings and trailing whitespace do not change the hash.

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template\&filter=next.js\&utm_source=create-next-app\&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/deployment) for more details.
