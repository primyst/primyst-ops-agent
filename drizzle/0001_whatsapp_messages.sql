CREATE TABLE "whatsapp_messages" (
  "message_id" varchar(160) PRIMARY KEY,
  "phone_number" varchar(40) NOT NULL,
  "message" text NOT NULL,
  "status" varchar(20) NOT NULL DEFAULT 'received',
  "received_at" timestamptz NOT NULL DEFAULT now()
);
