CREATE TABLE "pending_registrations" (
	"token_hash" bytea PRIMARY KEY,
	"user_id" uuid NOT NULL,
	"email" text NOT NULL UNIQUE,
	"auth_hash" text NOT NULL,
	"recovery_auth_hash" text NOT NULL,
	"wraps" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "pending_registrations_token_hash_size" CHECK (octet_length("token_hash") = 32)
);
--> statement-breakpoint
CREATE INDEX "pending_registrations_expires_idx" ON "pending_registrations" ("expires_at");