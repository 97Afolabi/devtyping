import { createHash, timingSafeEqual } from "node:crypto";
import { User } from "../data/firebase/firestore/users";
import { adminDb, getAdminAuth } from "./firebase-admin";

export interface AuthenticatedUser extends User {
  uid: string;
}

function getBearerToken(request: Request): string {
  const authorizationHeader = request.headers.get("authorization");
  if (!authorizationHeader) {
    throw new Error("Missing authorization header");
  }

  const [scheme, token] = authorizationHeader.split(" ");
  if (scheme?.toLowerCase() !== "bearer" || !token) {
    throw new Error("Invalid authorization header format");
  }

  return token;
}

async function getUidFromIdToken(idToken: string): Promise<string> {
  try {
    const adminAuth = await getAdminAuth();
    const decodedToken = await adminAuth.verifyIdToken(idToken);
    return decodedToken.uid;
  } catch {
    throw new Error("Invalid authentication token");
  }
}

export async function requireAuthenticatedUser(
  request: Request,
): Promise<AuthenticatedUser> {
  const idToken = getBearerToken(request);
  const uid = await getUidFromIdToken(idToken);

  const userSnap = await adminDb.collection("users").doc(uid).get();
  if (!userSnap.exists) {
    throw new Error("Unable to resolve authenticated user");
  }

  const user = userSnap.data() as User;
  return {
    ...user,
    uid,
  };
}

export async function requireAdminUser(
  request: Request,
): Promise<AuthenticatedUser> {
  const user = await requireAuthenticatedUser(request);
  if (!user.isAdmin) {
    throw new Error("Forbidden");
  }

  return user;
}

export interface Submitter {
  username: string;
  isAdmin: boolean;
  isAgent: boolean;
}

const sha256 = (value: string) => createHash("sha256").update(value).digest();

// Compare digests so the comparison has a fixed length and takes constant time.
function isAgentKey(token: string, agentKey: string): boolean {
  return timingSafeEqual(sha256(token), sha256(agentKey));
}

export async function requireSubmitter(request: Request): Promise<Submitter> {
  const { AGENT_API_KEY, AGENT_AUTHOR, AGENT_OWNER_UID } = process.env;
  const token = getBearerToken(request);

  if (
    AGENT_API_KEY &&
    AGENT_AUTHOR &&
    AGENT_OWNER_UID &&
    isAgentKey(token, AGENT_API_KEY)
  ) {
    const ownerSnap = await adminDb
      .collection("users")
      .doc(AGENT_OWNER_UID)
      .get();
    if (ownerSnap.data()?.username !== AGENT_AUTHOR) {
      throw new Error("Unable to resolve authenticated user");
    }
    // The agent never has admin rights, even if the linked account does.
    return { username: AGENT_AUTHOR, isAdmin: false, isAgent: true };
  }

  const user = await requireAuthenticatedUser(request);
  return { username: user.username, isAdmin: user.isAdmin, isAgent: false };
}
