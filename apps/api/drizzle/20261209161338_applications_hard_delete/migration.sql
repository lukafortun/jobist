DROP INDEX "applications_url_idx";--> statement-breakpoint
ALTER TABLE "applications" DROP COLUMN "deleted_at";--> statement-breakpoint
CREATE INDEX "applications_url_idx" ON "applications" ("user_id","url_index") WHERE "url_index" IS NOT NULL;