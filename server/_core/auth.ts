import { SignJWT, jwtVerify } from "jose";
import { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";
import { ENV } from "./env";
import type { Request } from "express";
import { parse as parseCookieHeader } from "cookie";
import * as db from "../db";
import type { User } from "../../drizzle/schema";

const getSecret = () => new TextEncoder().encode(ENV.cookieSecret || "dev-secret-change-in-prod-32chars!!");

export async function createSessionToken(userId: number, email: string, name: string): Promise<string> {
  return new SignJWT({ userId, email, name })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("1y")
    .sign(getSecret());
}

export async function verifySessionToken(token: string): Promise<{ userId: number; email: string; name: string } | null> {
  try {
    const { payload } = await jwtVerify(token, getSecret());
    return payload as any;
  } catch {
    return null;
  }
}

export async function authenticateRequest(req: Request): Promise<User | null> {
  try {
    const cookieHeader = req.headers.cookie || "";
    const cookies = parseCookieHeader(cookieHeader);
    const token = cookies[COOKIE_NAME];
    if (!token) return null;
    const payload = await verifySessionToken(token);
    if (!payload) return null;
    const user = await db.getUserById(payload.userId);
    return user || null;
  } catch {
    return null;
  }
}
