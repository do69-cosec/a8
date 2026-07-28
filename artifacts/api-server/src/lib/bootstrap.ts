import { hash } from "bcryptjs";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { logger } from "./logger";
import { syncAllUsers } from "../services/userService";

interface AdminConfig {
  email: string;
  password: string;
  name: string;
}

/**
 * Validates and retrieves initial admin configuration from environment variables.
 */
export function getAdminConfig(): AdminConfig {
  const email = process.env.DEFAULT_ADMIN_EMAIL || process.env.ADMIN_EMAIL || "admin@agencyos.com";
  const password = process.env.DEFAULT_ADMIN_PASSWORD || process.env.ADMIN_PASSWORD || "Admin@123";
  const name = process.env.DEFAULT_ADMIN_NAME || process.env.ADMIN_NAME || "Admin";

  return { email, password, name };
}

/**
 * Performs essential startup environment checks and logs warnings if optional variables are missing.
 */
export function verifyEnvironment(): void {
  if (!process.env.JWT_SECRET) {
    logger.warn("Bootstrap: JWT_SECRET is not set in environment variables. Falling back to default development secret.");
  }
  if (!process.env.DATABASE_URL) {
    logger.warn("Bootstrap: DATABASE_URL is not set. Database operations may fail if default connection parameters are invalid.");
  }
}

/**
 * Seeds the initial Super Admin account if no user with the specified admin email exists.
 * Does NOT overwrite or reset password if the user already exists.
 */
export async function seedDefaultAdmin(): Promise<void> {
  const { email, password, name } = getAdminConfig();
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
    logger.info({ email }, "Bootstrap: initial admin user created");
  } else {
    logger.info({ email }, "Bootstrap: admin user already exists — password and profile left unchanged");
  }
}

/**
 * Main database and service startup initialization workflow.
 * Executes environment checks, admin seeding, and user entity synchronization deterministically.
 */
export async function bootstrapDatabase(): Promise<void> {
  try {
    verifyEnvironment();
    await seedDefaultAdmin();
    await syncAllUsers();
    logger.info("Bootstrap: database initialization completed successfully.");
  } catch (err) {
    logger.error({ err }, "Bootstrap: database initialization failed.");
    throw err;
  }
}

