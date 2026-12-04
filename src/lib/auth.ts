import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import {
  AUTH_COOKIE_NAME,
  type SessionPayload,
  verifySessionToken,
} from "@/lib/jwt";

export {
  AUTH_COOKIE_NAME,
  signSessionToken,
  verifySessionToken,
  type SessionPayload,
  type UserRole,
} from "@/lib/jwt";

export async function getSession(
  request?: NextRequest
): Promise<SessionPayload | null> {
  if (request) {
    const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;
    return verifySessionToken(token);
  }
  const cookieStore = cookies();
  const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}
