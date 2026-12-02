import { auth } from "./auth";

async function getIdToken(): Promise<string> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error("Please log in");
  }

  return currentUser.getIdToken();
}

async function sendWithAuth<TBody extends object>(
  method: "POST" | "PATCH",
  endpoint: string,
  body: TBody,
): Promise<Response> {
  const token = await getIdToken();

  return fetch(endpoint, {
    method,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
}

export function postWithAuth<TBody extends object>(
  endpoint: string,
  body: TBody,
): Promise<Response> {
  return sendWithAuth("POST", endpoint, body);
}

export function patchWithAuth<TBody extends object>(
  endpoint: string,
  body: TBody,
): Promise<Response> {
  return sendWithAuth("PATCH", endpoint, body);
}
