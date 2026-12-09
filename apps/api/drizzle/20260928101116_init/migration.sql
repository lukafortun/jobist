CREATE TYPE "key_wrap_type" AS ENUM('password', 'recovery');--> statement-breakpoint
CREATE TABLE "applications" (
	"id" uuid PRIMARY KEY,
	"user_id" uuid NOT NULL,
	"key_version" integer NOT NULL,
	"ciphertext" bytea NOT NULL,
	"iv" bytea NOT NULL,
	"url_index" bytea,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "applications_iv_size" CHECK (octet_length("iv") = 12),
	CONSTRAINT "applications_url_index_size" CHECK ("url_index" IS NULL OR octet_length("url_index") = 32)
);
--> statement-breakpoint
CREATE TABLE "device_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"token_hash" bytea NOT NULL UNIQUE,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_used_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	CONSTRAINT "device_tokens_token_hash_size" CHECK (octet_length("token_hash") = 32)
);
--> statement-breakpoint
CREATE TABLE "key_wraps" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" uuid NOT NULL,
	"type" "key_wrap_type" NOT NULL,
	"dek_version" integer NOT NULL,
	"wrapped_key" bytea NOT NULL,
	"iv" bytea NOT NULL,
	"kdf_salt" bytea,
	"kdf_params" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "key_wraps_user_type_version" UNIQUE("user_id","type","dek_version"),
	CONSTRAINT "key_wraps_wrapped_key_size" CHECK (octet_length("wrapped_key") = 48),
	CONSTRAINT "key_wraps_iv_size" CHECK (octet_length("iv") = 12),
	CONSTRAINT "key_wraps_kdf_salt_size" CHECK ("kdf_salt" IS NULL OR octet_length("kdf_salt") >= 16),
	CONSTRAINT "key_wraps_kdf_by_type" CHECK (
    ("type" = 'recovery' AND "kdf_salt" IS NULL AND "kdf_params" IS NULL)
    OR ("type" <> 'recovery' AND "kdf_salt" IS NOT NULL AND "kdf_params" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "recovery_tokens" (
	"token_hash" bytea PRIMARY KEY,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "recovery_tokens_token_hash_size" CHECK (octet_length("token_hash") = 32)
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"token_hash" bytea PRIMARY KEY,
	"user_id" uuid NOT NULL,
	"user_agent" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "sessions_token_hash_size" CHECK (octet_length("token_hash") = 32)
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY,
	"email" text NOT NULL UNIQUE,
	"auth_hash" text NOT NULL,
	"recovery_auth_hash" text NOT NULL,
	"is_admin" boolean DEFAULT false NOT NULL,
	"dek_version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "applications_user_idx" ON "applications" ("user_id","updated_at");--> statement-breakpoint
CREATE UNIQUE INDEX "applications_url_idx" ON "applications" ("user_id","url_index") WHERE "url_index" IS NOT NULL AND "deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX "device_tokens_user_idx" ON "device_tokens" ("user_id");--> statement-breakpoint
CREATE INDEX "recovery_tokens_user_idx" ON "recovery_tokens" ("user_id");--> statement-breakpoint
CREATE INDEX "sessions_user_idx" ON "sessions" ("user_id");--> statement-breakpoint
CREATE INDEX "sessions_expires_idx" ON "sessions" ("expires_at");--> statement-breakpoint
ALTER TABLE "applications" ADD CONSTRAINT "applications_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "device_tokens" ADD CONSTRAINT "device_tokens_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "key_wraps" ADD CONSTRAINT "key_wraps_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "recovery_tokens" ADD CONSTRAINT "recovery_tokens_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;