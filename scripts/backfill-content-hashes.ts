// Usage: node scripts/backfill-content-hashes.ts [--apply]
// Needs FIREBASE_SERVICE_ACCOUNT_JSON for the target project.
import { cert, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { planBackfill } from "../src/lib/server/content-hash-backfill.ts";

const BATCH_SIZE = 400;
const apply = process.argv.includes("--apply");

const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
if (!serviceAccountJson) {
  throw new Error("Set FIREBASE_SERVICE_ACCOUNT_JSON");
}
const serviceAccount = JSON.parse(serviceAccountJson);
const db = getFirestore(initializeApp({ credential: cert(serviceAccount) }));

console.log(`Project: ${serviceAccount.project_id}`);
console.log(apply ? "Mode: APPLY" : "Mode: dry run (add --apply to write)");

const detailSnap = await db.collection("exercise_details").get();
const recordSnap = await db.collection("content_hashes").get();

const details = detailSnap.docs.map((doc) => ({
  slug: doc.id,
  text: doc.get("text"),
  contentHash: doc.get("contentHash"),
}));
const existingRecords = new Map<string, string>(
  recordSnap.docs.map((doc) => [doc.id, doc.get("slug") as string]),
);

const plan = planBackfill(details, existingRecords);

console.log(`Exercises read: ${details.length}`);
console.log(`Hash fields to write: ${plan.detailUpdates.length}`);
console.log(`Hash records to create: ${plan.hashRecordCreates.length}`);
console.log(`Skipped, no text: ${plan.skipped.length}`);
for (const slug of plan.skipped) {
  console.log(`  skipped: ${slug}`);
}
console.log(`Duplicate groups: ${plan.duplicateGroups.length}`);
for (const group of plan.duplicateGroups) {
  console.log(`  ${group.hash.slice(0, 12)}: ${group.slugs.join(", ")}`);
}
console.log(`Stale hash records: ${plan.staleRecords.length}`);
for (const stale of plan.staleRecords) {
  console.log(`  ${stale.hash.slice(0, 12)} points to ${stale.recordSlug}`);
}

if (!apply) {
  console.log("Dry run finished. No data changed.");
  process.exit(0);
}

type Write =
  | { kind: "detail"; slug: string; contentHash: string }
  | { kind: "record"; hash: string; slug: string };

const writes: Write[] = [
  ...plan.detailUpdates.map((u) => ({ kind: "detail" as const, ...u })),
  ...plan.hashRecordCreates.map((r) => ({ kind: "record" as const, ...r })),
];

for (let start = 0; start < writes.length; start += BATCH_SIZE) {
  const batch = db.batch();
  for (const write of writes.slice(start, start + BATCH_SIZE)) {
    if (write.kind === "detail") {
      batch.update(db.collection("exercise_details").doc(write.slug), {
        contentHash: write.contentHash,
      });
    } else {
      // create() fails if the record exists, so a rerun never overwrites.
      batch.create(db.collection("content_hashes").doc(write.hash), {
        slug: write.slug,
      });
    }
  }
  await batch.commit();
}

console.log(`Done. ${writes.length} writes committed.`);
