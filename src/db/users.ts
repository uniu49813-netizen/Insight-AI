import { db } from './index.ts';
import { users, chatSessions, userTasks } from './schema.ts';
import { eq } from 'drizzle-orm';

export async function getOrCreateUser(uid: string, email: string, displayName?: string, photoUrl?: string) {
  try {
    const result = await db.insert(users)
      .values({
        uid,
        email,
        displayName: displayName || null,
        photoUrl: photoUrl || null,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          displayName: displayName || null,
          photoUrl: photoUrl || null,
          updatedAt: new Date(),
        },
      })
      .returning();

    return result[0];
  } catch (error) {
    console.error("Database user upsert failed:", error);
    throw new Error("Database user upsert failed", { cause: error });
  }
}

export async function getUserSessions(uid: string) {
  try {
    return await db.select().from(chatSessions).where(eq(chatSessions.userId, uid));
  } catch (error) {
    console.error("Database getUserSessions failed:", error);
    throw new Error("Database getUserSessions failed", { cause: error });
  }
}

export async function saveUserSession(uid: string, session: { id: string; title: string; model: string; messages: any[] }) {
  try {
    const result = await db.insert(chatSessions)
      .values({
        id: session.id,
        userId: uid,
        title: session.title,
        model: session.model,
        messages: session.messages,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: chatSessions.id,
        set: {
          title: session.title,
          model: session.model,
          messages: session.messages,
          updatedAt: new Date(),
        },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error("Database saveUserSession failed:", error);
    throw new Error("Database saveUserSession failed", { cause: error });
  }
}

export async function deleteUserSession(uid: string, sessionId: string) {
  try {
    await db.delete(chatSessions).where(eq(chatSessions.id, sessionId));
    return { success: true };
  } catch (error) {
    console.error("Database deleteUserSession failed:", error);
    throw new Error("Database deleteUserSession failed", { cause: error });
  }
}
