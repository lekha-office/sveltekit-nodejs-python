import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import type { AuthUser } from '@boilerplate/shared-lib';
import type { DrizzleDB } from '../db/index.js';
import { users, type UserRow } from '../db/schema.js';

export class UserRepository {
  constructor(private readonly db: DrizzleDB) {}

  public findByEmail(email: string): UserRow | undefined {
    const normalized = email.trim().toLowerCase();
    return this.db.select().from(users).where(eq(users.email, normalized)).get();
  }

  public findById(id: string): UserRow | undefined {
    return this.db.select().from(users).where(eq(users.id, id)).get();
  }

  public async createUser(input: {
    email: string;
    displayName: string;
    password: string;
    role?: 'user' | 'admin';
  }): Promise<AuthUser> {
    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    const passwordHash = await bcrypt.hash(input.password, 10);
    const normalizedEmail = input.email.trim().toLowerCase();
    const role = input.role === 'admin' ? 'admin' : 'user';

    this.db
      .insert(users)
      .values({
        id,
        email: normalizedEmail,
        displayName: input.displayName.trim(),
        passwordHash,
        role,
        createdAt: now,
        updatedAt: now,
      })
      .run();

    return {
      id,
      email: normalizedEmail,
      displayName: input.displayName.trim(),
      role,
    };
  }

  public async verifyPassword(user: UserRow, password: string): Promise<boolean> {
    return bcrypt.compare(password, user.passwordHash);
  }

  public toAuthUser(row: UserRow): AuthUser {
    return {
      id: row.id,
      email: row.email,
      displayName: row.displayName,
      role: row.role === 'admin' ? 'admin' : 'user',
    };
  }
}
