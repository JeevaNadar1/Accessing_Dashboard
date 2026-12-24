import { and, asc, eq, lt } from 'drizzle-orm';
import type {
  CategoryKey,
  DashboardState,
  Priority,
  Routine,
  StatusKey,
  Task,
} from '../types/dashboard.ts';
import { db } from './index.ts';
import { routines, tasks, userMeta, users } from './schema.ts';

const VALID_CATS = new Set<CategoryKey>(['general', 'fluid', 'indoeuro', 'alps']);
const VALID_STATUSES = new Set<StatusKey>(['todo', 'doing', 'wait', 'done']);

function safeCategory(v: string): CategoryKey {
  return VALID_CATS.has(v as CategoryKey) ? (v as CategoryKey) : 'general';
}

function safeStatus(v: string): StatusKey {
  return VALID_STATUSES.has(v as StatusKey) ? (v as StatusKey) : 'todo';
}

function safePriority(v: number): Priority {
  if (v === 1 || v === 2 || v === 3) return v;
  return 2;
}

function parseFocusMap(raw: string): Record<string, number> {
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(k) && typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        out[k] = Math.round(v);
      }
    }
    return out;
  } catch {
    return {};
  }
}

function mapTaskRow(row: typeof tasks.$inferSelect): Task {
  return {
    id: row.id,
    t: row.t,
    cat: safeCategory(row.cat),
    pri: safePriority(row.pri),
    due: row.due,
    est: row.est,
    st: safeStatus(row.st),
    who: row.who,
    note: row.note,
    doneAt: row.doneAt ?? null,
  };
}

function mapRoutineRow(row: typeof routines.$inferSelect): Routine {
  return {
    id: row.id,
    time: row.time,
    t: row.t,
    on: row.on,
  };
}

export async function getOrCreateUser(uid: string, email: string) {
  try {
    const result = await db
      .insert(users)
      .values({ uid, email })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function loadDashboardForUser(userId: number): Promise<DashboardState> {
  try {
    const [taskRows, routineRows, metaRows] = await Promise.all([
      db
        .select()
        .from(tasks)
        .where(eq(tasks.userId, userId))
        .orderBy(asc(tasks.createdAt), asc(tasks.id)),
      db
        .select()
        .from(routines)
        .where(eq(routines.userId, userId))
        .orderBy(asc(routines.time), asc(routines.id)),
      db.select().from(userMeta).where(eq(userMeta.userId, userId)),
    ]);

    const meta = metaRows[0];
    return {
      ts: Date.now(),
      notes: meta?.notes ?? '',
      focus: parseFocusMap(meta?.focusJson ?? '{}'),
      tasks: taskRows.map(mapTaskRow),
      routines: routineRows.map(mapRoutineRow),
      applied: [],
      synced: [],
    };
  } catch (error) {
    console.error('Database dashboard load failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function createTaskForUser(userId: number, task: Task): Promise<Task> {
  try {
    const [row] = await db
      .insert(tasks)
      .values({
        id: task.id,
        userId,
        t: task.t,
        cat: task.cat,
        pri: task.pri,
        due: task.due,
        est: task.est,
        st: task.st,
        who: task.who,
        note: task.note,
        doneAt: task.doneAt,
      })
      .returning();
    return mapTaskRow(row);
  } catch (error) {
    console.error('Database task insert failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function updateTaskForUser(
  userId: number,
  id: string,
  updates: Partial<Omit<Task, 'id'>>,
): Promise<Task | null> {
  try {
    const patch: Partial<typeof tasks.$inferInsert> = {};
    if (updates.t !== undefined) patch.t = updates.t;
    if (updates.cat !== undefined) patch.cat = updates.cat;
    if (updates.pri !== undefined) patch.pri = updates.pri;
    if (updates.due !== undefined) patch.due = updates.due;
    if (updates.est !== undefined) patch.est = updates.est;
    if (updates.st !== undefined) patch.st = updates.st;
    if (updates.who !== undefined) patch.who = updates.who;
    if (updates.note !== undefined) patch.note = updates.note;
    if ('doneAt' in updates) patch.doneAt = updates.doneAt ?? null;

    if (Object.keys(patch).length === 0) {
      const [existing] = await db
        .select()
        .from(tasks)
        .where(and(eq(tasks.id, id), eq(tasks.userId, userId)));
      return existing ? mapTaskRow(existing) : null;
    }

    const [row] = await db
      .update(tasks)
      .set(patch)
      .where(and(eq(tasks.id, id), eq(tasks.userId, userId)))
      .returning();
    return row ? mapTaskRow(row) : null;
  } catch (error) {
    console.error('Database task update failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function deleteTaskForUser(userId: number, id: string): Promise<boolean> {
  try {
    const deleted = await db
      .delete(tasks)
      .where(and(eq(tasks.id, id), eq(tasks.userId, userId)))
      .returning({ id: tasks.id });
    return deleted.length > 0;
  } catch (error) {
    console.error('Database task delete failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function clearOldDoneForUser(userId: number, beforeDate: string): Promise<number> {
  try {
    const deleted = await db
      .delete(tasks)
      .where(
        and(eq(tasks.userId, userId), eq(tasks.st, 'done'), lt(tasks.doneAt, beforeDate)),
      )
      .returning({ id: tasks.id });
    return deleted.length;
  } catch (error) {
    console.error('Database clear old done failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function createRoutineForUser(userId: number, routine: Routine): Promise<Routine> {
  try {
    const [row] = await db
      .insert(routines)
      .values({
        id: routine.id,
        userId,
        time: routine.time,
        t: routine.t,
        on: routine.on,
      })
      .returning();
    return mapRoutineRow(row);
  } catch (error) {
    console.error('Database routine insert failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function updateRoutineForUser(
  userId: number,
  id: string,
  on: string,
): Promise<Routine | null> {
  try {
    const [row] = await db
      .update(routines)
      .set({ on })
      .where(and(eq(routines.id, id), eq(routines.userId, userId)))
      .returning();
    return row ? mapRoutineRow(row) : null;
  } catch (error) {
    console.error('Database routine update failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function deleteRoutineForUser(userId: number, id: string): Promise<boolean> {
  try {
    const deleted = await db
      .delete(routines)
      .where(and(eq(routines.id, id), eq(routines.userId, userId)))
      .returning({ id: routines.id });
    return deleted.length > 0;
  } catch (error) {
    console.error('Database routine delete failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function updateNotesForUser(userId: number, notes: string): Promise<void> {
  try {
    await db
      .insert(userMeta)
      .values({ userId, notes, focusJson: '{}' })
      .onConflictDoUpdate({
        target: userMeta.userId,
        set: { notes, updatedAt: new Date() },
      });
  } catch (error) {
    console.error('Database notes update failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function addFocusMinutesForUser(
  userId: number,
  day: string,
  minutes: number,
): Promise<Record<string, number>> {
  try {
    return await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(userMeta)
        .where(eq(userMeta.userId, userId));
      const focus = parseFocusMap(existing?.focusJson ?? '{}');
      focus[day] = (focus[day] || 0) + minutes;
      const focusJson = JSON.stringify(focus);
      await tx
        .insert(userMeta)
        .values({ userId, notes: existing?.notes ?? '', focusJson, updatedAt: new Date() })
        .onConflictDoUpdate({
          target: userMeta.userId,
          set: { focusJson, updatedAt: new Date() },
        });
      return focus;
    });
  } catch (error) {
    console.error('Database focus update failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function restoreDashboardForUser(
  userId: number,
  snapshot: { tasks: Task[]; routines: Routine[]; notes: string; focus: Record<string, number> },
): Promise<DashboardState> {
  try {
    await db.transaction(async (tx) => {
      await tx.delete(tasks).where(eq(tasks.userId, userId));
      await tx.delete(routines).where(eq(routines.userId, userId));

      if (snapshot.tasks.length > 0) {
        await tx.insert(tasks).values(
          snapshot.tasks.map((task) => ({
            id: task.id,
            userId,
            t: task.t,
            cat: task.cat,
            pri: task.pri,
            due: task.due,
            est: task.est,
            st: task.st,
            who: task.who,
            note: task.note,
            doneAt: task.doneAt,
          })),
        );
      }

      if (snapshot.routines.length > 0) {
        await tx.insert(routines).values(
          snapshot.routines.map((rt) => ({
            id: rt.id,
            userId,
            time: rt.time,
            t: rt.t,
            on: rt.on,
          })),
        );
      }

      await tx
        .insert(userMeta)
        .values({
          userId,
          notes: snapshot.notes,
          focusJson: JSON.stringify(snapshot.focus),
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: userMeta.userId,
          set: {
            notes: snapshot.notes,
            focusJson: JSON.stringify(snapshot.focus),
            updatedAt: new Date(),
          },
        });
    });

    return await loadDashboardForUser(userId);
  } catch (error) {
    console.error('Database dashboard restore failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}
