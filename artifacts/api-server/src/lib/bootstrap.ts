import { hash } from "bcryptjs";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { logger } from "./logger";

function requireAdminConfig(): { email: string; password: string; name: string } {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  const name = process.env.ADMIN_NAME ?? "Admin";

  if (!password) {
    logger.warn(
      { email: email ?? "admin@agencyos.com" },
      `Bootstrap: ADMIN_PASSWORD environment variable not set — using default admin password.`
    );
  }

  const resolvedEmail = email ?? "admin@agencyos.com";
  const DEFAULT_PASSWORD = "Admin@123";
  const resolvedPassword = password ?? DEFAULT_PASSWORD;

  if (!password) {
    logger.warn(
      { email: resolvedEmail, defaultPassword: DEFAULT_PASSWORD },
      `Bootstrap: ADMIN_PASSWORD not set — using default password. Set ADMIN_PASSWORD in Replit Secrets to use a custom password.`
    );
  }

  return { email: resolvedEmail, password: resolvedPassword, name };
}

export async function bootstrapDatabase(): Promise<void> {
  try {
    const { email, password, name } = requireAdminConfig();
    const [existing] = await db.select({ id: usersTable.id }).from(usersTable).where(eq(usersTable.email, email));
    if (!existing) {
      const passwordHash = await hash(password, 12);
      await db.insert(usersTable).values({
        name,
        email,
        password: passwordHash,
        role: "SUPER_ADMIN",
        systemRole: "SUPER_ADMIN",
        isActive: true,
      });
      logger.info({ email }, "Bootstrap: admin user created");
    } else {
      if (process.env.ADMIN_PASSWORD) {
        const passwordHash = await hash(password, 12);
        await db.update(usersTable).set({ password: passwordHash }).where(eq(usersTable.email, email));
        logger.info({ email }, "Bootstrap: admin user already exists — password synced from ADMIN_PASSWORD");
      } else {
        logger.info({ email }, "Bootstrap: admin user already exists — password unchanged");
      }
    }
  } catch (err) {
    logger.error({ err }, "Bootstrap failed");
    throw err;
  }
}
