import { db } from "@/db";
import { user } from "@/db/schema/auth";
import { sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import SetupForm from "./setup-form";

export const dynamic = "force-dynamic";

export default async function SetupPage() {
  const [{ count }] = await db.select({ count: sql<number>`count(*)` }).from(user);

  if (Number(count) > 0) {
    redirect("/sign-in");
  }

  return (
    <main>
      <h1>Initial staff setup</h1>
      <p>Create the first authorized staff account.</p>
      <SetupForm />
    </main>
  );
}
