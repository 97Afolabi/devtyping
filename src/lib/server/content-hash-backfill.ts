import { computeContentHash } from "./content-hash.ts";

export interface DetailInput {
  slug: string;
  text?: unknown;
  contentHash?: unknown;
}

export interface BackfillPlan {
  // Detail documents that need a new or changed contentHash.
  detailUpdates: { slug: string; contentHash: string }[];
  // Hash records to create. The slug is the owner of the hash.
  hashRecordCreates: { hash: string; slug: string }[];
  // Groups of slugs that share one hash. The first slug owns the hash.
  duplicateGroups: { hash: string; slugs: string[] }[];
  // Existing hash records that point to a slug with different content.
  staleRecords: { hash: string; recordSlug: string }[];
  // Slugs with no usable text.
  skipped: string[];
}

export function planBackfill(
  details: DetailInput[],
  existingRecords: Map<string, string>,
): BackfillPlan {
  const plan: BackfillPlan = {
    detailUpdates: [],
    hashRecordCreates: [],
    duplicateGroups: [],
    staleRecords: [],
    skipped: [],
  };
  const slugsByHash = new Map<string, string[]>();

  const sorted = [...details].sort((a, b) => a.slug.localeCompare(b.slug));
  for (const detail of sorted) {
    if (typeof detail.text !== "string" || detail.text.trim() === "") {
      plan.skipped.push(detail.slug);
      continue;
    }
    const hash = computeContentHash(detail.text);
    if (detail.contentHash !== hash) {
      plan.detailUpdates.push({ slug: detail.slug, contentHash: hash });
    }
    slugsByHash.set(hash, [...(slugsByHash.get(hash) ?? []), detail.slug]);
  }

  for (const [hash, slugs] of slugsByHash) {
    if (slugs.length > 1) {
      plan.duplicateGroups.push({ hash, slugs });
    }
    const recordSlug = existingRecords.get(hash);
    if (recordSlug === undefined) {
      plan.hashRecordCreates.push({ hash, slug: slugs[0] });
    } else if (!slugs.includes(recordSlug)) {
      plan.staleRecords.push({ hash, recordSlug });
    }
  }

  return plan;
}
