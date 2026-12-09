import { NextResponse } from "next/server";
import { LogoutSessionResponse } from "@workspace/api-zod";
import { clearSessionCookie } from "@/server/session";

export async function POST() {
  const response = NextResponse.json(LogoutSessionResponse.parse({ success: true }));
  clearSessionCookie(response);
  return response;
}
