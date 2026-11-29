import { relations } from 'drizzle-orm';
import { integer, pgTable, serial, text, timestamp, jsonb } from 'drizzle-orm/pg-core';

// Define the 'users' table
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(), // Firebase Auth UID
  email: text('email').notNull(),
  displayName: text('display_name'),
  photoUrl: text('photo_url'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// Define chat sessions table
export const chatSessions = pgTable('chat_sessions', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.uid),
  title: text('title').notNull(),
  model: text('model').notNull(),
  messages: jsonb('messages').notNull(), // array of messages
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// Define user tasks table
export const userTasks = pgTable('user_tasks', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.uid),
  title: text('title').notNull(),
  completed: integer('completed').default(0).notNull(), // 0 or 1
  category: text('category').default('general'),
  dueDate: text('due_date'),
  createdAt: timestamp('created_at').defaultNow(),
});

// Define user profiles table
export const userProfiles = pgTable('user_profiles', {
  id: serial('id').primaryKey(),
  userId: text('user_id').notNull().unique().references(() => users.uid),
  bio: text('bio'),
  status: text('status').default('online'), // 'online' | 'focused' | 'away' | 'offline'
  customStatus: text('custom_status'),
  tags: jsonb('tags'), // string[] e.g. ["Research", "Design"]
  updatedAt: timestamp('updated_at').defaultNow(),
});

// Define friendships table
export const friendships = pgTable('friendships', {
  id: serial('id').primaryKey(),
  requesterId: text('requester_id').notNull().references(() => users.uid),
  addresseeId: text('addressee_id').notNull().references(() => users.uid),
  status: text('status').notNull().default('pending'), // 'pending' | 'accepted' | 'declined'
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// Define user follows table
export const userFollows = pgTable('user_follows', {
  id: serial('id').primaryKey(),
  followerId: text('follower_id').notNull().references(() => users.uid),
  followingId: text('following_id').notNull().references(() => users.uid),
  createdAt: timestamp('created_at').defaultNow(),
});

export const usersRelations = relations(users, ({ one, many }) => ({
  sessions: many(chatSessions),
  tasks: many(userTasks),
  profile: one(userProfiles, {
    fields: [users.uid],
    references: [userProfiles.userId],
  }),
  sentFriendRequests: many(friendships, { relationName: 'sentFriendRequests' }),
  receivedFriendRequests: many(friendships, { relationName: 'receivedFriendRequests' }),
  following: many(userFollows, { relationName: 'following' }),
  followers: many(userFollows, { relationName: 'followers' }),
}));

export const userProfilesRelations = relations(userProfiles, ({ one }) => ({
  user: one(users, {
    fields: [userProfiles.userId],
    references: [users.uid],
  }),
}));

export const friendshipsRelations = relations(friendships, ({ one }) => ({
  requester: one(users, {
    fields: [friendships.requesterId],
    references: [users.uid],
    relationName: 'sentFriendRequests',
  }),
  addressee: one(users, {
    fields: [friendships.addresseeId],
    references: [users.uid],
    relationName: 'receivedFriendRequests',
  }),
}));

export const userFollowsRelations = relations(userFollows, ({ one }) => ({
  follower: one(users, {
    fields: [userFollows.followerId],
    references: [users.uid],
    relationName: 'following',
  }),
  following: one(users, {
    fields: [userFollows.followingId],
    references: [users.uid],
    relationName: 'followers',
  }),
}));

export const chatSessionsRelations = relations(chatSessions, ({ one }) => ({
  user: one(users, {
    fields: [chatSessions.userId],
    references: [users.uid],
  }),
}));

export const userTasksRelations = relations(userTasks, ({ one }) => ({
  user: one(users, {
    fields: [userTasks.userId],
    references: [users.uid],
  }),
}));
