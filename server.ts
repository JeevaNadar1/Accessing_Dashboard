import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  addFocusMinutesForUser,
  clearOldDoneForUser,
  createRoutineForUser,
  createTaskForUser,
  deleteRoutineForUser,
  deleteTaskForUser,
  getOrCreateUser,
  loadDashboardForUser,
  restoreDashboardForUser,
  updateNotesForUser,
  updateRoutineForUser,
  updateTaskForUser,
} from './src/db/dashboard.ts';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import type { CategoryKey, Priority, Routine, StatusKey, Task } from './src/types/dashboard.ts';

dotenv.config();

const VALID_CATS = new Set<CategoryKey>(['general', 'fluid', 'indoeuro', 'alps']);
const VALID_STATUSES = new Set<StatusKey>(['todo', 'doing', 'wait', 'done']);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}$/;

function isCleanId(id: unknown): id is string {
  return typeof id === 'string' && id.trim().length > 0 && id.length <= 120;
}

function asTrimmedString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function asDateOrEmpty(value: unknown): string {
  if (typeof value !== 'string') return '';
  return DATE_RE.test(value) ? value : '';
}

function asTimeOrDefault(value: unknown): string {
  if (typeof value !== 'string') return '09:00';
  return TIME_RE.test(value) ? value : '09:00';
}

const NY_DAY = '2027-01-01';
const NY_NEXT_DAY = '2027-01-02';
const PRIORITY_MAP: Record<string, Priority> = {
  '1': 1,
  '2': 2,
  '3': 3,
  urgent: 1,
  high: 1,
  med: 2,
  medium: 2,
  normal: 2,
  low: 3,
};

function asPriority(value: unknown): Priority | null {
  if (value === 1 || value === 2 || value === 3) return value;
  const key = String(value ?? '').trim().toLowerCase().replace(/^p/, '');
  return PRIORITY_MAP[key] ?? null;
}

function asEstimate(value: unknown): number {
  if (value === '' || value === null || value === undefined) return 30;
  const n = Number(value);
  if (!Number.isFinite(n)) return 30;
  return Math.max(0, Math.min(1440, Math.round(n)));
}

function parseTaskPayload(body: Record<string, unknown>, idOverride?: string): Task | null {
  const id = idOverride ?? body.id;
  const title = asTrimmedString(body.t, 300);
  if (!isCleanId(id) || !title) return null;
  const cat = VALID_CATS.has(body.cat as CategoryKey) ? (body.cat as CategoryKey) : 'general';
  const st = VALID_STATUSES.has(body.st as StatusKey) ? (body.st as StatusKey) : 'todo';
  const pri: Priority = asPriority(body.pri) ?? 2;
  const rawDue = asDateOrEmpty(body.due);
  const due = rawDue === NY_DAY && st !== 'done' ? NY_NEXT_DAY : rawDue;
  const doneAt =
    typeof body.doneAt === 'string' && DATE_RE.test(body.doneAt) ? body.doneAt : null;
  return {
    id,
    t: title,
    cat,
    pri,
    due,
    est: asEstimate(body.est),
    st,
    who: asTrimmedString(body.who, 120),
    note: asTrimmedString(body.note, 4000),
    doneAt,
  };
}

function parseRoutinePayload(body: Record<string, unknown>, idOverride?: string): Routine | null {
  const id = idOverride ?? body.id;
  const title = asTrimmedString(body.t, 300);
  if (!isCleanId(id) || !title) return null;
  return {
    id,
    time: asTimeOrDefault(body.time),
    t: title,
    on: asDateOrEmpty(body.on),
  };
}

function parseFocusMap(value: unknown): Record<string, number> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    const n = Number(v);
    if (DATE_RE.test(k) && Number.isFinite(n) && n >= 0 && n <= 1440 * 7) {
      out[k] = Math.round(n);
    }
  }
  return out;
}

function sendServerError(res: Response, label: string, error: unknown): void {
  console.error(label, error);
  const message =
    error instanceof Error ? error.message : 'Something went wrong. Please try again.';
  res.status(500).json({ error: message });
}

async function resolveUser(req: AuthRequest) {
  const uid = req.user!.uid;
  const email = req.user!.email ?? '';
  return await getOrCreateUser(uid, email);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/dashboard', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const user = await resolveUser(req);
      const dashboard = await loadDashboardForUser(user.id);
      res.json(dashboard);
    } catch (error) {
      sendServerError(res, 'Failed to load dashboard:', error);
    }
  });

  app.post('/api/tasks', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const parsed = parseTaskPayload((req.body ?? {}) as Record<string, unknown>);
      if (!parsed) {
        res.status(400).json({ error: 'Invalid task payload.' });
        return;
      }
      const user = await resolveUser(req);
      const task = await createTaskForUser(user.id, parsed);
      res.status(201).json({ task });
    } catch (error) {
      sendServerError(res, 'Failed to create task:', error);
    }
  });

  app.patch('/api/tasks/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const id = req.params.id;
      if (!isCleanId(id)) {
        res.status(400).json({ error: 'Invalid task id.' });
        return;
      }
      const body = (req.body ?? {}) as Record<string, unknown>;
      const updates: Partial<Omit<Task, 'id'>> = {};
      if ('t' in body) {
        const title = asTrimmedString(body.t, 300);
        if (!title) {
          res.status(400).json({ error: 'Task title cannot be empty.' });
          return;
        }
        updates.t = title;
      }
      if ('cat' in body && VALID_CATS.has(body.cat as CategoryKey)) {
        updates.cat = body.cat as CategoryKey;
      }
      if ('pri' in body) {
        const pri = asPriority(body.pri);
        if (pri !== null) updates.pri = pri;
      }
      if ('due' in body) updates.due = asDateOrEmpty(body.due);
      if ('est' in body) updates.est = asEstimate(body.est);
      if ('st' in body && VALID_STATUSES.has(body.st as StatusKey)) {
        updates.st = body.st as StatusKey;
      }
      if ('who' in body) updates.who = asTrimmedString(body.who, 120);
      if ('note' in body) updates.note = asTrimmedString(body.note, 4000);
      if ('doneAt' in body) {
        updates.doneAt =
          typeof body.doneAt === 'string' && DATE_RE.test(body.doneAt) ? body.doneAt : null;
      }

      const user = await resolveUser(req);
      const task = await updateTaskForUser(user.id, id, updates);
      if (!task) {
        res.status(404).json({ error: 'Task not found.' });
        return;
      }
      res.json({ task });
    } catch (error) {
      sendServerError(res, 'Failed to update task:', error);
    }
  });

  app.delete('/api/tasks/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const id = req.params.id;
      if (!isCleanId(id)) {
        res.status(400).json({ error: 'Invalid task id.' });
        return;
      }
      const user = await resolveUser(req);
      const removed = await deleteTaskForUser(user.id, id);
      if (!removed) {
        res.status(404).json({ error: 'Task not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (error) {
      sendServerError(res, 'Failed to delete task:', error);
    }
  });

  app.post('/api/tasks/clear-old-done', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const beforeDate = (req.body as Record<string, unknown> | undefined)?.beforeDate;
      if (typeof beforeDate !== 'string' || !DATE_RE.test(beforeDate)) {
        res.status(400).json({ error: 'Invalid date.' });
        return;
      }
      const user = await resolveUser(req);
      const cleared = await clearOldDoneForUser(user.id, beforeDate);
      res.json({ cleared });
    } catch (error) {
      sendServerError(res, 'Failed to clear completed tasks:', error);
    }
  });

  app.post('/api/routines', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const parsed = parseRoutinePayload((req.body ?? {}) as Record<string, unknown>);
      if (!parsed) {
        res.status(400).json({ error: 'Invalid routine payload.' });
        return;
      }
      const user = await resolveUser(req);
      const routine = await createRoutineForUser(user.id, parsed);
      res.status(201).json({ routine });
    } catch (error) {
      sendServerError(res, 'Failed to create routine:', error);
    }
  });

  app.patch('/api/routines/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const id = req.params.id;
      if (!isCleanId(id)) {
        res.status(400).json({ error: 'Invalid routine id.' });
        return;
      }
      const on = asDateOrEmpty((req.body as Record<string, unknown> | undefined)?.on);
      const user = await resolveUser(req);
      const routine = await updateRoutineForUser(user.id, id, on);
      if (!routine) {
        res.status(404).json({ error: 'Routine not found.' });
        return;
      }
      res.json({ routine });
    } catch (error) {
      sendServerError(res, 'Failed to update routine:', error);
    }
  });

  app.delete('/api/routines/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const id = req.params.id;
      if (!isCleanId(id)) {
        res.status(400).json({ error: 'Invalid routine id.' });
        return;
      }
      const user = await resolveUser(req);
      const removed = await deleteRoutineForUser(user.id, id);
      if (!removed) {
        res.status(404).json({ error: 'Routine not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (error) {
      sendServerError(res, 'Failed to delete routine:', error);
    }
  });

  app.put('/api/notes', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const raw = (req.body as Record<string, unknown> | undefined)?.notes;
      const notes = typeof raw === 'string' ? raw.slice(0, 20000) : '';
      const user = await resolveUser(req);
      await updateNotesForUser(user.id, notes);
      res.json({ ok: true });
    } catch (error) {
      sendServerError(res, 'Failed to save notes:', error);
    }
  });

  app.post('/api/focus', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const day = body.day;
      const minutes = Number(body.minutes);
      if (
        typeof day !== 'string' ||
        !DATE_RE.test(day) ||
        !Number.isFinite(minutes) ||
        minutes <= 0 ||
        minutes > 480
      ) {
        res.status(400).json({ error: 'Invalid focus session payload.' });
        return;
      }
      const user = await resolveUser(req);
      const focus = await addFocusMinutesForUser(user.id, day, Math.round(minutes));
      res.json({ focus });
    } catch (error) {
      sendServerError(res, 'Failed to record focus session:', error);
    }
  });

  app.put('/api/dashboard/restore', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const rawTasks = Array.isArray(body.tasks) ? body.tasks : [];
      const rawRoutines = Array.isArray(body.routines) ? body.routines : [];
      const parsedTasks: Task[] = [];
      for (const item of rawTasks.slice(0, 1000)) {
        const t = parseTaskPayload((item ?? {}) as Record<string, unknown>);
        if (t) parsedTasks.push(t);
      }
      const parsedRoutines: Routine[] = [];
      for (const item of rawRoutines.slice(0, 200)) {
        const r = parseRoutinePayload((item ?? {}) as Record<string, unknown>);
        if (r) parsedRoutines.push(r);
      }
      const notes = typeof body.notes === 'string' ? body.notes.slice(0, 20000) : '';
      const focus = parseFocusMap(body.focus);

      const user = await resolveUser(req);
      const dashboard = await restoreDashboardForUser(user.id, {
        tasks: parsedTasks,
        routines: parsedRoutines,
        notes,
        focus,
      });
      res.json(dashboard);
    } catch (error) {
      sendServerError(res, 'Failed to restore dashboard:', error);
    }
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.use((_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
