CREATE TABLE "platform"."ui_translations" (
	"lang" text NOT NULL,
	"source" text NOT NULL,
	"text" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "ui_translations_lang_source_pk" PRIMARY KEY("lang","source")
);
