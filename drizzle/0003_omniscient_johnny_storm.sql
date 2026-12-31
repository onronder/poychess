CREATE TABLE `auth_limits` (
	`key` text PRIMARY KEY NOT NULL,
	`attempts` integer NOT NULL,
	`resets_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `player_sessions` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`player_id` text NOT NULL,
	`expires_at` integer NOT NULL,
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `player_sessions_player_idx` ON `player_sessions` (`player_id`);--> statement-breakpoint
ALTER TABLE `players` ADD `code_digest` text;--> statement-breakpoint
ALTER TABLE `players` ADD `surname` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `players` ADD `login_key` text;--> statement-breakpoint
ALTER TABLE `players` ADD `password_hash` text;--> statement-breakpoint
CREATE UNIQUE INDEX `players_code_digest_unique` ON `players` (`code_digest`);--> statement-breakpoint
CREATE UNIQUE INDEX `players_login_key_unique` ON `players` (`login_key`);