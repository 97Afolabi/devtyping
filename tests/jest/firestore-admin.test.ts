import {
  createExercise,
  DuplicateContentError,
} from "../../src/lib/server/firestore-admin";
import { computeContentHash } from "../../src/lib/server/content-hash";

type Store = Map<string, Record<string, unknown>>;
// The fake passes its own transaction object to the callback.
// eslint-disable-next-line no-unused-vars
type TransactionCallback = (transaction: FakeTransaction) => Promise<void>;
type FakeTransaction = object;
const store: Store = new Map();

// Transactions run one at a time, like a Firestore transaction retry loop.
let queue: Promise<unknown> = Promise.resolve();

jest.mock("../../src/lib/server/firebase-admin", () => {
  const doc = (collection: string, id: string) => ({ collection, id });
  const key = (ref: { collection: string; id: string }) =>
    `${ref.collection}/${ref.id}`;
  const snapshot = (ref: { collection: string; id: string }) => {
    const data = store.get(key(ref));
    return {
      exists: data !== undefined,
      data: () => data,
      get: (field: string) => data?.[field],
    };
  };
  return {
    adminDb: {
      collection: (name: string) => ({ doc: (id: string) => doc(name, id) }),
      runTransaction: (fn: TransactionCallback) => {
        const run = queue.then(async () => {
          const writes: (() => void)[] = [];
          const transaction = {
            get: async (ref: { collection: string; id: string }) =>
              snapshot(ref),
            create: (ref: { collection: string; id: string }, data: object) => {
              writes.push(() => {
                if (store.has(key(ref))) throw new Error("already exists");
                store.set(key(ref), data as Record<string, unknown>);
              });
            },
            set: (ref: { collection: string; id: string }, data: object) => {
              writes.push(() => store.set(key(ref), data as never));
            },
            update: () => undefined,
          };
          await fn(transaction);
          writes.forEach((write) => write());
        });
        queue = run.catch(() => undefined);
        return run;
      },
    },
  };
});

const baseInput = {
  title: "Add numbers",
  topicSlug: "python",
  text: "def add(a, b):\n  return a + b",
  author: "alice",
  source: { kind: "original", origin: "self", license: "original" } as const,
};

describe("createExercise", () => {
  beforeEach(() => {
    store.clear();
    store.set("topics/python", { slug: "python" });
  });

  it("stores the content hash and a hash record", async () => {
    await createExercise(baseInput);

    const hash = computeContentHash(baseInput.text);
    const record = store.get(`content_hashes/${hash}`);
    expect(record).toBeDefined();
    const detail = store.get(`exercise_details/${record?.slug}`);
    expect(detail?.contentHash).toBe(hash);
  });

  it("stores expectedOutput in the details", async () => {
    const slug = await createExercise({ ...baseInput, expectedOutput: "3" });

    expect(store.get(`exercise_details/${slug}`)?.expectedOutput).toBe("3");
  });

  it("rejects the same content under another title", async () => {
    await createExercise(baseInput);
    await expect(
      createExercise({ ...baseInput, title: "Another title" }),
    ).rejects.toBeInstanceOf(DuplicateContentError);
  });

  it("rejects CRLF and trailing whitespace variants", async () => {
    await createExercise(baseInput);
    await expect(
      createExercise({
        ...baseInput,
        text: "def add(a, b):  \r\n  return a + b  \r\n",
      }),
    ).rejects.toBeInstanceOf(DuplicateContentError);
  });

  it("does not reject on a matching title only", async () => {
    await createExercise(baseInput);
    await expect(
      createExercise({ ...baseInput, text: "def sub(a, b):\n  return a - b" }),
    ).resolves.toMatch(/^add-numbers-\d{10}$/);
  });

  it("accepts only one of two concurrent identical submissions", async () => {
    const results = await Promise.allSettled([
      createExercise(baseInput),
      createExercise({ ...baseInput, title: "Other" }),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((r) => r.status === "rejected")).toHaveLength(1);
  });

  it("writes nothing when the content is a duplicate", async () => {
    await createExercise(baseInput);
    const sizeBefore = store.size;
    await createExercise({ ...baseInput, title: "Dup" }).catch(() => {});
    expect(store.size).toBe(sizeBefore);
  });
});
