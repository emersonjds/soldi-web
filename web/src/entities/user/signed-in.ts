import { api, dataOrThrow } from "@/shared/api/client";

/** The session cookies are HttpOnly, so public pages read this marker to know whether asking for the session is worth a request (SOL-260). */
const SIGNED_IN_MARKER = "soldi-signed-in";

export const hasSignedInMarker = () => localStorage.getItem(SIGNED_IN_MARKER) !== null;

export const markSignedIn = () => localStorage.setItem(SIGNED_IN_MARKER, "1");

export const clearSignedIn = () => localStorage.removeItem(SIGNED_IN_MARKER);

/** `GET /api/auth/me`, `null` without a session; keeps the marker in step with the answer. */
export const fetchMe = async () => {
  const result = await api.GET("/api/auth/me");
  if (result.response.status === 401) {
    clearSignedIn();
    return null;
  }
  const user = dataOrThrow(result);
  markSignedIn();
  return user;
};
