import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { readFileSync } from "node:fs";
import {
  doc,
  getDoc,
  setDoc,
  setLogLevel,
  updateDoc,
} from "firebase/firestore";

// Refused writes are expected here. Hide the SDK warnings.
setLogLevel("silent");

let env: RulesTestEnvironment;

const baseUser = {
  slug: "alice",
  username: "alice",
  isActive: true,
  isAdmin: false,
};

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-devtyping",
    firestore: { rules: readFileSync("firestore.rules", "utf8") },
  });
});

afterAll(async () => {
  await env.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, "users/alice"), baseUser);
    await setDoc(doc(db, "users/admin"), {
      ...baseUser,
      slug: "admin",
      username: "admin",
      isAdmin: true,
    });
    await setDoc(doc(db, "exercises/sample"), {
      slug: "sample",
      author: "alice",
      isActive: false,
    });
    await setDoc(doc(db, "exercise_details/sample"), {
      slug: "sample",
      text: "x = 1",
    });
  });
});

describe("users", () => {
  it("refuses an owner changing their own username", async () => {
    const db = env.authenticatedContext("alice").firestore();
    await assertFails(
      updateDoc(doc(db, "users/alice"), { ...baseUser, username: "mallory" }),
    );
  });

  it("allows an owner to update other fields", async () => {
    const db = env.authenticatedContext("alice").firestore();
    await assertSucceeds(
      updateDoc(doc(db, "users/alice"), { ...baseUser, isActive: false }),
    );
  });

  it("refuses an owner making themselves admin", async () => {
    const db = env.authenticatedContext("alice").firestore();
    await assertFails(
      updateDoc(doc(db, "users/alice"), { ...baseUser, isAdmin: true }),
    );
  });
});

describe("exercises", () => {
  it("refuses client creation of an exercise", async () => {
    const db = env.authenticatedContext("alice").firestore();
    await assertFails(
      setDoc(doc(db, "exercises/new"), {
        slug: "new",
        author: "alice",
        isActive: false,
        source: { kind: "original", origin: "self", license: "original" },
      }),
    );
  });

  it("still lets anyone read an exercise", async () => {
    const db = env.unauthenticatedContext().firestore();
    await assertSucceeds(getDoc(doc(db, "exercises/sample")));
  });

  it("still lets an admin update an exercise", async () => {
    const db = env.authenticatedContext("admin").firestore();
    await assertSucceeds(
      updateDoc(doc(db, "exercises/sample"), { isActive: true }),
    );
  });
});

describe("exercise_details", () => {
  it("refuses client creation of details", async () => {
    const db = env.authenticatedContext("alice").firestore();
    await assertFails(
      setDoc(doc(db, "exercise_details/new"), { slug: "new", text: "y = 2" }),
    );
  });

  it("refuses an admin client update of details", async () => {
    const db = env.authenticatedContext("admin").firestore();
    await assertFails(
      updateDoc(doc(db, "exercise_details/sample"), { text: "y = 2" }),
    );
  });

  it("still lets anyone read details", async () => {
    const db = env.unauthenticatedContext().firestore();
    await assertSucceeds(getDoc(doc(db, "exercise_details/sample")));
  });
});

describe("content_hashes", () => {
  it("refuses client reads and writes", async () => {
    const db = env.authenticatedContext("admin").firestore();
    await assertFails(getDoc(doc(db, "content_hashes/abc")));
    await assertFails(setDoc(doc(db, "content_hashes/abc"), { slug: "x" }));
  });
});
