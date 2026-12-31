ALTER TABLE `players` ADD `banned_at` integer;--> statement-breakpoint
ALTER TABLE `players` ADD `ban_reason` text;--> statement-breakpoint
ALTER TABLE `players` ADD `play_ms` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `players` ADD `activity_at` integer;--> statement-breakpoint
ALTER TABLE `players` ADD `activity_playing` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `players` ADD `tracking_since` integer;