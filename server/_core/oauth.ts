import { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";
import type { Express, Request, Response } from "express";
import * as db from "../db";
import { getSessionCookieOptions } from "./cookies";
import { createSessionToken } from "./auth";
import { createHash } from "crypto";

function hashPassword(password: string): string {
  return createHash("sha256").update(password + "linguamarket_salt_2026").digest("hex");
}

export function registerOAuthRoutes(app: Express) {

  // ── REGISTER ──────────────────────────────────────────────
  app.post("/api/auth/register", async (req: Request, res: Response) => {
    const { email, password, name } = req.body;
    if (!email || !password || !name) {
      res.status(400).json({ error: "email, password and name are required" });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: "Password must be at least 6 characters" });
      return;
    }
    try {
      const existing = await db.getUserByEmail(email);
      if (existing) {
        res.status(409).json({ error: "An account with this email already exists" });
        return;
      }

      const passwordHash = hashPassword(password);
      const openId = `local_${Date.now()}_${Math.random().toString(36).slice(2)}`;

      await db.upsertUser({
        openId,
        name,
        email,
        loginMethod: "email",
        lastSignedIn: new Date(),
        passwordHash,
      } as any);

      const user = await db.getUserByEmail(email);
      if (!user) throw new Error("User creation failed");

      const token = await createSessionToken(user.id, email, name);
      const cookieOptions = getSessionCookieOptions(req);
      res.cookie(COOKIE_NAME, token, { ...cookieOptions, maxAge: ONE_YEAR_MS });
      res.json({ success: true, user: { id: user.id, email: user.email, name: user.name } });
    } catch (error: any) {
      console.error("[Auth] Register failed", error);
      res.status(500).json({ error: error.message || "Registration failed" });
    }
  });

  // ── LOGIN ─────────────────────────────────────────────────
  app.post("/api/auth/login", async (req: Request, res: Response) => {
    const { email, password } = req.body;
    if (!email || !password) {
      res.status(400).json({ error: "email and password are required" });
      return;
    }
    try {
      const user = await db.getUserByEmail(email);
      if (!user || !(user as any).passwordHash) {
        res.status(401).json({ error: "Invalid email or password" });
        return;
      }

      const hash = hashPassword(password);
      if (hash !== (user as any).passwordHash) {
        res.status(401).json({ error: "Invalid email or password" });
        return;
      }

      await db.updateUser(user.id, { lastSignedIn: new Date() });

      const token = await createSessionToken(user.id, user.email!, user.name!);
      const cookieOptions = getSessionCookieOptions(req);
      res.cookie(COOKIE_NAME, token, { ...cookieOptions, maxAge: ONE_YEAR_MS });
      res.json({ success: true, user: { id: user.id, email: user.email, name: user.name, userType: user.userType } });
    } catch (error: any) {
      console.error("[Auth] Login failed", error);
      res.status(500).json({ error: "Login failed" });
    }
  });

  // ── LOGOUT ────────────────────────────────────────────────
  app.post("/api/auth/logout", (req: Request, res: Response) => {
    res.clearCookie(COOKIE_NAME);
    res.json({ success: true });
  });

  // ── ME (current user) ─────────────────────────────────────
  app.get("/api/auth/me", async (req: Request, res: Response) => {
    const { authenticateRequest } = await import("./auth");
    const user = await authenticateRequest(req);
    if (!user) { res.status(401).json({ error: "Not authenticated" }); return; }
    res.json({ user });
  });
}
