import { blob, index, integer, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

const id = () => text("id").primaryKey().$defaultFn(() => crypto.randomUUID());
const createdAt = () => integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date());
const updatedAt = () => integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date());

export const users = sqliteTable("users", {
  id: id(), email: text("email").notNull(), passwordHash: text("password_hash").notNull(),
  createdAt: createdAt(), updatedAt: updatedAt(),
}, (table) => [uniqueIndex("users_email_unique").on(table.email)]);

export const profileImages = sqliteTable("profile_images", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  contentType: text("content_type").notNull(),
  data: blob("data", { mode: "buffer" }).notNull(),
  createdAt: createdAt(),
}, (table) => [uniqueIndex("profile_images_user_unique").on(table.userId)]);

export const profiles = sqliteTable("profiles", {
  id: id(), userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  username: text("username").notNull(), age: integer("age"), gender: text("gender"), bio: text("bio"),
  location: text("location"), profileImage: text("profile_image"), createdAt: createdAt(), updatedAt: updatedAt(),
}, (table) => [uniqueIndex("profiles_user_unique").on(table.userId), index("profiles_username_idx").on(table.username)]);

export const interests = sqliteTable("interests", {
  id: id(), name: text("name").notNull(), category: text("category").notNull().default("general"),
}, (table) => [uniqueIndex("interests_name_unique").on(table.name)]);

export const userInterests = sqliteTable("user_interests", {
  id: id(), userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  interestId: text("interest_id").notNull().references(() => interests.id, { onDelete: "cascade" }),
}, (table) => [uniqueIndex("user_interests_pair_unique").on(table.userId, table.interestId), index("user_interests_interest_idx").on(table.interestId)]);

export const matches = sqliteTable("matches", {
  id: id(), userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  matchedUserId: text("matched_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  matchScore: integer("match_score").notNull().default(0), status: text("status").notNull().default("pending"), createdAt: createdAt(),
}, (table) => [uniqueIndex("matches_pair_unique").on(table.userId, table.matchedUserId), index("matches_user_status_idx").on(table.userId, table.status), index("matches_reverse_idx").on(table.matchedUserId)]);

export const messages = sqliteTable("messages", {
  id: id(), matchId: text("match_id").notNull().references(() => matches.id, { onDelete: "cascade" }),
  senderId: text("sender_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  message: text("message").notNull(), isRead: integer("is_read", { mode: "boolean" }).notNull().default(false), createdAt: createdAt(),
}, (table) => [index("messages_match_created_idx").on(table.matchId, table.createdAt), index("messages_unread_idx").on(table.matchId, table.isRead)]);

export const matchHistory = sqliteTable("match_history", {
  id: id(), userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  matchedUserId: text("matched_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  action: text("action").notNull(), createdAt: createdAt(),
}, (table) => [index("match_history_user_date_idx").on(table.userId, table.createdAt)]);

export const sessions = sqliteTable("sessions", {
  id: text("id").primaryKey(), userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(), createdAt: createdAt(),
}, (table) => [index("sessions_user_idx").on(table.userId), index("sessions_expiry_idx").on(table.expiresAt)]);

export const userSettings = sqliteTable("user_settings", {
  userId: text("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  nearbyVisible: integer("nearby_visible", { mode: "boolean" }).notNull().default(false),
  showAge: integer("show_age", { mode: "boolean" }).notNull().default(true), updatedAt: updatedAt(),
});

export const userLocations = sqliteTable("user_locations", {
  userId: text("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  latitude: real("latitude").notNull(), longitude: real("longitude").notNull(), updatedAt: updatedAt(),
}, (table) => [index("user_locations_updated_idx").on(table.updatedAt)]);
