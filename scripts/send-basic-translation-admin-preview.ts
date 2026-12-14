import "dotenv/config";
import { eq } from "drizzle-orm";
import { users } from "../drizzle/schema";
import { getDb } from "../server/db";
import { sendBasicTranslationJobsAnnouncementEmail } from "../server/_core/email";

const database = await getDb();
if (!database) throw new Error("Database is unavailable");

const admins = await database
  .select({ email: users.email, name: users.name })
  .from(users)
  .where(eq(users.role, "admin"));

const recipients = admins.filter(
  (admin): admin is { email: string; name: string | null } => Boolean(admin.email),
);

if (recipients.length === 0) throw new Error("No administrator email addresses found");

const results = await Promise.allSettled(
  recipients.map((admin) =>
    sendBasicTranslationJobsAnnouncementEmail(
      admin.email,
      admin.name || "Administrator",
    ),
  ),
);

const accepted = results.filter(
  (result) => result.status === "fulfilled" && result.value === true,
).length;
const failed = results.length - accepted;

console.log(JSON.stringify({ recipients: recipients.length, accepted, failed }));
if (failed > 0) process.exitCode = 1;
