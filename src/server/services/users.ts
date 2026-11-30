import bcrypt from "bcryptjs";
import { prisma } from "@/server/db";

const HASH_ROUNDS = 10;

export interface NewUser {
  email: string;
  password: string;
  name?: string;
}

/** Creates a user, or returns null when the email is taken. */
export async function createUser({ email, password, name }: NewUser) {
  if (await prisma.user.findUnique({ where: { email } })) return null;

  const passwordHash = await bcrypt.hash(password, HASH_ROUNDS);
  return prisma.user.create({ data: { email, passwordHash, name: name || null } });
}

/** Returns the user only when the password matches. */
export async function verifyCredentials(email: string, password: string) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user?.passwordHash) return null;

  return (await bcrypt.compare(password, user.passwordHash)) ? user : null;
}
