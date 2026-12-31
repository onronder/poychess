CREATE TABLE `players` (
	`id` text PRIMARY KEY NOT NULL,
	`token_hash` text NOT NULL,
	`display_name` text NOT NULL,
	`country` text NOT NULL,
	`language` text NOT NULL,
	`rating` integer DEFAULT 1200 NOT NULL,
	`games` integer DEFAULT 0 NOT NULL,
	`wins` integer DEFAULT 0 NOT NULL,
	`draws` integer DEFAULT 0 NOT NULL,
	`losses` integer DEFAULT 0 NOT NULL,
	`rating_version` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `players_token_hash_unique` ON `players` (`token_hash`);--> statement-breakpoint
CREATE INDEX `players_leaderboard_idx` ON `players` (`rating`,`games`);--> statement-breakpoint
CREATE TABLE `rating_results` (
	`room_code` text PRIMARY KEY NOT NULL,
	`settlement_id` text NOT NULL,
	`white_id` text NOT NULL,
	`black_id` text NOT NULL,
	`white_before` integer NOT NULL,
	`black_before` integer NOT NULL,
	`white_after` integer NOT NULL,
	`black_after` integer NOT NULL,
	`score` integer NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`room_code`) REFERENCES `rooms`(`code`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`white_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`black_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
ALTER TABLE `rooms` ADD `white_player_id` text REFERENCES players(id);--> statement-breakpoint
ALTER TABLE `rooms` ADD `black_player_id` text REFERENCES players(id);--> statement-breakpoint
ALTER TABLE `rooms` ADD `rated` integer DEFAULT 0 NOT NULL;