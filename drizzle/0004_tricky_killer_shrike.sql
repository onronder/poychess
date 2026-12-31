DROP INDEX `players_login_key_unique`;--> statement-breakpoint
CREATE UNIQUE INDEX `players_identity_country_unique` ON `players` (`login_key`,`country`);