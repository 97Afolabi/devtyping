// In-memory stand-in for the parts of the Admin SDK that the server code uses.
type Ref = { collection: string; id: string };
type Query = {
  collection: string;
  field: string;
  value: unknown;
  max: number;
  limit: (n: number) => Query;
};

export const store = new Map<string, Record<string, unknown>>();

const key = (ref: Ref) => `${ref.collection}/${ref.id}`;

function snapshot(ref: Ref) {
  const data = store.get(key(ref));
  return {
    id: ref.id,
    exists: data !== undefined,
    data: () => data,
    get: (field: string) => data?.[field],
  };
}

function runQuery(query: Query) {
  const docs = [...store.entries()]
    .filter(
      ([path, data]) =>
        path.startsWith(`${query.collection}/`) &&
        data[query.field] === query.value,
    )
    .slice(0, query.max)
    .map(([path]) =>
      snapshot({ collection: query.collection, id: path.split("/")[1] }),
    );
  return { docs, empty: docs.length === 0 };
}

function applyUpdate(current: Record<string, unknown>, patch: object) {
  const next = { ...current };
  for (const [field, value] of Object.entries(patch)) {
    const increment = (value as { __inc?: number } | null)?.__inc;
    next[field] =
      increment !== undefined ? Number(next[field] ?? 0) + increment : value;
  }
  return next;
}

let queue: Promise<unknown> = Promise.resolve();

export function createFakeDb() {
  const makeQuery = (collection: string, field: string, value: unknown) => {
    const query: Query = {
      collection,
      field,
      value,
      max: Infinity,
      limit: (n: number) => ({ ...query, max: n }),
    };
    return query;
  };

  return {
    collection: (name: string) => ({
      doc: (id: string): Ref => ({ collection: name, id }),
      where: (field: string, _op: string, value: unknown) =>
        makeQuery(name, field, value),
    }),
    // Transactions run one at a time, like Firestore retries on a conflict.
    runTransaction: (fn: (transaction: unknown) => Promise<unknown>) => {
      const run = queue.then(async () => {
        const writes: (() => void)[] = [];
        const transaction = {
          get: async (target: Ref | Query) =>
            "field" in target ? runQuery(target) : snapshot(target),
          create: (ref: Ref, data: object) =>
            writes.push(() => {
              if (store.has(key(ref))) throw new Error("already exists");
              store.set(key(ref), data as Record<string, unknown>);
            }),
          set: (ref: Ref, data: object) =>
            writes.push(() => store.set(key(ref), data as never)),
          update: (ref: Ref, data: object) =>
            writes.push(() =>
              store.set(key(ref), applyUpdate(store.get(key(ref)) ?? {}, data)),
            ),
          delete: (ref: Ref) => writes.push(() => store.delete(key(ref))),
        };
        const result = await fn(transaction);
        writes.forEach((write) => write());
        return result;
      });
      queue = run.catch(() => undefined);
      return run;
    },
  };
}
