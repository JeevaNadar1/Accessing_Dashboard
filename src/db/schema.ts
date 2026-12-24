import { relations } from 'drizzle-orm';
import { integer, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const tasks = pgTable('tasks', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  t: text('t').notNull(),
  cat: text('cat').notNull().default('general'),
  pri: integer('pri').notNull().default(2),
  due: text('due').notNull().default(''),
  est: integer('est').notNull().default(30),
  st: text('st').notNull().default('todo'),
  who: text('who').notNull().default(''),
  note: text('note').notNull().default(''),
  doneAt: text('done_at'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const routines = pgTable('routines', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  time: text('time').notNull().default('09:00'),
  t: text('t').notNull(),
  on: text('on').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow(),
});

export const userMeta = pgTable('user_meta', {
  userId: integer('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  notes: text('notes').notNull().default(''),
  focusJson: text('focus_json').notNull().default('{}'),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const usersRelations = relations(users, ({ many, one }) => ({
  tasks: many(tasks),
  routines: many(routines),
  meta: one(userMeta, {
    fields: [users.id],
    references: [userMeta.userId],
  }),
}));

export const tasksRelations = relations(tasks, ({ one }) => ({
  owner: one(users, {
    fields: [tasks.userId],
    references: [users.id],
  }),
}));

export const routinesRelations = relations(routines, ({ one }) => ({
  owner: one(users, {
    fields: [routines.userId],
    references: [users.id],
  }),
}));

export const userMetaRelations = relations(userMeta, ({ one }) => ({
  owner: one(users, {
    fields: [userMeta.userId],
    references: [users.id],
  }),
}));
