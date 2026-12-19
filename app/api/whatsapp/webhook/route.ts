import { createHmac, timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "../../../../db";
import { whatsappMessages } from "../../../../db/schema";
import { askPrimystWholesale } from "../../../../agent";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const GRAPH_API_VERSION = process.env.WHATSAPP_API_VERSION || "v27.0";

function requiredEnv(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required.`);
  return value;
}

function verifySignature(rawBody: string, signature: string | null, appSecret: string) {
  if (!signature?.startsWith("sha256=")) return false;

  const expected = createHmac("sha256", appSecret)
    .update(rawBody)
    .digest("hex");

  const received = signature.slice("sha256=".length);

  if (expected.length !== received.length) return false;

  return timingSafeEqual(
    Buffer.from(expected, "utf8"),
    Buffer.from(received, "utf8"),
  );
}

async function sendWhatsAppText(to: string, body: string) {
  const token = requiredEnv("WHATSAPP_ACCESS_TOKEN");
  const phoneNumberId = requiredEnv("WHATSAPP_PHONE_NUMBER_ID");

  const response = await fetch(
    `https://graph.facebook.com/${GRAPH_API_VERSION}/${phoneNumberId}/messages`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to,
        type: "text",
        text: {
          preview_url: false,
          body,
        },
      }),
    },
  );

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`WhatsApp send failed: ${error}`);
  }
}

function getTextMessage(payload: any) {
  const change = payload?.entry?.[0]?.changes?.[0];
  const value = change?.value;
  const message = value?.messages?.[0];

  if (message?.type !== "text") return null;

  return {
    id: String(message.id),
    from: String(message.from),
    text: String(message.text?.body || "").trim(),
  };
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");

  if (
    mode === "subscribe" &&
    token &&
    token === process.env.WHATSAPP_VERIFY_TOKEN &&
    challenge
  ) {
    return new Response(challenge, { status: 200 });
  }

  return new Response("Forbidden", { status: 403 });
}

export async function POST(request: Request) {
  const rawBody = await request.text();

  try {
    const appSecret = requiredEnv("WHATSAPP_APP_SECRET");

    if (!verifySignature(
      rawBody,
      request.headers.get("x-hub-signature-256"),
      appSecret,
    )) {
      return new Response("Invalid signature", { status: 401 });
    }

    const payload = JSON.parse(rawBody);

    if (payload?.object !== "whatsapp_business_account") {
      return Response.json({ received: true });
    }

    const message = getTextMessage(payload);

    if (!message) {
      return Response.json({ received: true });
    }

    const adminPhone = requiredEnv("WHATSAPP_ADMIN_PHONE").replace(/\D/g, "");

    if (message.from !== adminPhone) {
      await sendWhatsAppText(
        message.from,
        "This WhatsApp number is not authorized to access the Primyst Wholesale operations assistant.",
      );
      return Response.json({ received: true });
    }

    const inserted = await db
      .insert(whatsappMessages)
      .values({
        messageId: message.id,
        phoneNumber: message.from,
        message: message.text,
        status: "received",
      })
      .onConflictDoNothing({ target: whatsappMessages.messageId })
      .returning({ messageId: whatsappMessages.messageId });

    if (inserted.length === 0) {
      return Response.json({ received: true, duplicate: true });
    }

    if (!message.text) {
      await sendWhatsAppText(message.from, "Send a question or request.");
      return Response.json({ received: true });
    }

    const result = await askPrimystWholesale(message.text);

    await sendWhatsAppText(
      message.from,
      result.text || "I could not produce an answer for that request.",
    );

    await db
      .update(whatsappMessages)
      .set({ status: "processed" })
      .where(eq(whatsappMessages.messageId, message.id));

    return Response.json({ received: true });
  } catch (error) {
    console.error("whatsapp webhook failed", error);
    return Response.json({ received: true }, { status: 200 });
  }
}
