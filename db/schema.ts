import { uniqueIndex, index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';
export const players = sqliteTable('players', {
  id: text('id').primaryKey(), tokenHash: text('token_hash').notNull().unique(),
  displayName: text('display_name').notNull(), country: text('country').notNull(), language: text('language').notNull(),
  codeDigest: text('code_digest').unique(), surname: text('surname').notNull().default(''),
  loginKey: text('login_key'), passwordHash: text('password_hash'),
  bannedAt: integer('banned_at'), banReason: text('ban_reason'),
  playMs: integer('play_ms').notNull().default(0), activityAt: integer('activity_at'),
  activityPlaying: integer('activity_playing').notNull().default(0), trackingSince: integer('tracking_since'),
  // Preserve migration 0002's historical default; profile creation explicitly uses INITIAL_RATING (100).
  rating: integer('rating').notNull().default(1200), games: integer('games').notNull().default(0),
  wins: integer('wins').notNull().default(0), draws: integer('draws').notNull().default(0), losses: integer('losses').notNull().default(0),
  ratingVersion: integer('rating_version').notNull().default(0), createdAt: integer('created_at').notNull(),
}, table => [index('players_leaderboard_idx').on(table.rating,table.games),uniqueIndex('players_identity_country_unique').on(table.loginKey,table.country)]);
export const playerSessions = sqliteTable('player_sessions', {
  tokenHash: text('token_hash').primaryKey(), playerId: text('player_id').notNull().references(()=>players.id),
  expiresAt: integer('expires_at').notNull(),
}, table => [index('player_sessions_player_idx').on(table.playerId)]);
export const authLimits = sqliteTable('auth_limits', {
  key: text('key').primaryKey(), attempts: integer('attempts').notNull(), resetsAt: integer('resets_at').notNull(),
});
export const rooms = sqliteTable('rooms', {
  code: text('code').primaryKey(), whiteToken: text('white_token').notNull(), blackToken: text('black_token'),
  whiteName: text('white_name').notNull(), blackName: text('black_name'),
  moves: text('moves').notNull().default('[]'), status: text('status').notNull().default('waiting'), result: text('result'),
  whiteMs: integer('white_ms').notNull(), blackMs: integer('black_ms').notNull(), increment: integer('increment').notNull().default(0),
  updatedAt: integer('updated_at').notNull(), expiresAt: integer('expires_at').notNull(), version: integer('version').notNull().default(0), drawOffer: text('draw_offer'),
  whiteHintCount: integer('white_hint_count').notNull().default(0), blackHintCount: integer('black_hint_count').notNull().default(0),
  whiteHintAt: integer('white_hint_at').notNull().default(0), blackHintAt: integer('black_hint_at').notNull().default(0),
  takebackOffer: text('takeback_offer'),
  whiteQueenJumps: integer('white_queen_jumps').notNull().default(0), blackQueenJumps: integer('black_queen_jumps').notNull().default(0),
  whitePlayerId: text('white_player_id').references(()=>players.id), blackPlayerId: text('black_player_id').references(()=>players.id),
  rated: integer('rated').notNull().default(0),
});
export const ratingResults = sqliteTable('rating_results', {
  roomCode: text('room_code').primaryKey().references(()=>rooms.code), settlementId: text('settlement_id').notNull(),
  whiteId: text('white_id').notNull().references(()=>players.id), blackId: text('black_id').notNull().references(()=>players.id),
  whiteBefore: integer('white_before').notNull(), blackBefore: integer('black_before').notNull(),
  whiteAfter: integer('white_after').notNull(), blackAfter: integer('black_after').notNull(),
  score: integer('score').notNull(), createdAt: integer('created_at').notNull(),
});

// No foreign keys: retain a minimal moderation record after either account is deleted.
export const adminActions = sqliteTable('admin_actions', {
  id: text('id').primaryKey(), actorId: text('actor_id').notNull(),
  targetId: text('target_id').notNull(), action: text('action').notNull(),
  createdAt: integer('created_at').notNull(),
});
