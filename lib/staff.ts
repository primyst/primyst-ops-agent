import { headers } from "next/headers";

// Server actions check this themselves, not only through proxy.ts
export async function requireStaff() {
  const password = process.env.APP_PASSWORD;
  const header = (await headers()).get("authorization");

  if (!password || header !== `Basic ${btoa(`staff:${password}`)}`) {
    throw new Error("Not authorised.");
  }
}