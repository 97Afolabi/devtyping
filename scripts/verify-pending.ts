// Usage: node scripts/verify-pending.ts [--force] [--dry-run]
// Needs FIREBASE_SERVICE_ACCOUNT_JSON and Docker.
// Runs each pending sample and saves the result in exercise_details.verification.
import { cert, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { runInSandbox } from "./verifier/sandbox.ts";
import { verifyExercise } from "./verifier/verify.ts";

const force = process.argv.includes("--force");
const dryRun = process.argv.includes("--dry-run");

const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
if (!serviceAccountJson) {
  throw new Error("Set FIREBASE_SERVICE_ACCOUNT_JSON");
}
const serviceAccount = JSON.parse(serviceAccountJson);
const db = getFirestore(initializeApp({ credential: cert(serviceAccount) }));

console.log(`Project: ${serviceAccount.project_id}`);
console.log(dryRun ? "Mode: dry run" : "Mode: write results");

const pending = await db
  .collection("exercises")
  .where("isActive", "==", false)
  .get();
console.log(`Pending samples: ${pending.size}`);

const counts = { pass: 0, fail: 0, skipped: 0, unchanged: 0, noHash: 0 };

for (const exerciseDoc of pending.docs) {
  const slug = exerciseDoc.id;
  const detailRef = db.collection("exercise_details").doc(slug);
  const detail = await detailRef.get();
  const contentHash = detail.get("contentHash") as string | undefined;

  if (!detail.exists || !contentHash) {
    counts.noHash += 1;
    console.log(`${slug}: no contentHash. Run the backfill first.`);
    continue;
  }
  if (!force && detail.get("verification")?.contentHash === contentHash) {
    counts.unchanged += 1;
    continue;
  }

  const result = await verifyExercise(
    {
      text: detail.get("text"),
      expectedOutput: detail.get("expectedOutput"),
      topicSlug: exerciseDoc.get("topicSlug"),
      category: detail.get("category"),
      contentHash,
    },
    (runner, code) => runInSandbox(runner, code),
  );

  counts[result.status] += 1;
  console.log(`${slug}: ${result.status}. ${result.message}`);
  if (!dryRun) {
    await detailRef.update({ verification: result });
  }
}

console.log(
  `Done. pass ${counts.pass}, fail ${counts.fail}, skipped ${counts.skipped}, unchanged ${counts.unchanged}, no hash ${counts.noHash}.`,
);
