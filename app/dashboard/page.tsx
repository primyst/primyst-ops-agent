import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "../../lib/auth";
import AgentConsole from "./agent-console";
import Approvals from "./approvals";

export default async function DashboardPage() {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) {
    redirect("/sign-in");
  }

  return (
    <main style={{ maxWidth: 900, margin: "40px auto", padding: 24 }}>
      <header>
        <p>Primyst Wholesale</p>
        <h1>Operations Control Centre</h1>
        <p>Signed in as {session.user.email}</p>
      </header>

      <AgentConsole />
      <Approvals />
    </main>
  );
}
