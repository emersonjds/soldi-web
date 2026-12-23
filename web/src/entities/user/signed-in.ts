import { api, dataOrThrow } from "@/shared/api/client";
import { clearPrivateStorage } from "@/shared/lib/private-storage";

/** The session cookies are HttpOnly, so public pages read this marker to know whether asking for the session is worth a request (SOL-260). */
const SIGNED_IN_MARKER = "soldi-signed-in";

/** Storage throws a SecurityError when the browser blocks site data; the marker then reads as absent. */
const withStorage = <Result>(use: () => Result, fallback: Result): Result => {
  try {
    return use();
  } catch {
    return fallback;
  }
};

export const hasSignedInMarker = () => withStorage(() => localStorage.getItem(SIGNED_IN_MARKER) !== null, false);

export const markSignedIn = () => withStorage(() => localStorage.setItem(SIGNED_IN_MARKER, "1"), undefined);

export const clearSignedIn = () => withStorage(() => localStorage.removeItem(SIGNED_IN_MARKER), undefined);

export const forgetPerson = () => {
  clearSignedIn();
  clearPrivateStorage();
};

/** `GET /api/auth/me`, `null` without a session; keeps what this browser stores in step with the answer. */
export const fetchMe = async () => {
  const result = await api.GET("/api/auth/me");
  if (result.response.status === 401) {
    forgetPerson();
    return null;
  }
  const user = dataOrThrow(result);
  markSignedIn();
  return user;
};
