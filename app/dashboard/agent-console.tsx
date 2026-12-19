"use client";

import { FormEvent, useState } from "react";
import { authClient } from "../../lib/auth-client";

export default function AgentConsole() {
  const [prompt, setPrompt] = useState("");
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function ask(event: FormEvent) {
    event.preventDefault();
    setError("");
    setAnswer("");
    setLoading(true);

    try {
      const response = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Request failed.");
      } else {
        setAnswer(data.answer);
      }
    } catch {
      setError("Could not reach the operations agent.");
    } finally {
      setLoading(false);
    }
  }

  async function signOut() {
    await authClient.signOut();
    window.location.href = "/sign-in";
  }

  return (
    <section style={{ marginTop: 40 }}>
      <form onSubmit={ask}>
        <textarea
          rows={5}
          maxLength={2000}
          placeholder="Ask about customers, orders, inventory, invoices or approvals..."
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          style={{ width: "100%", resize: "vertical" }}
          required
        />
        <button type="submit" disabled={loading} style={{ marginTop: 12 }}>
          {loading ? "Checking..." : "Ask operations agent"}
        </button>
      </form>

      {error && <p role="alert">{error}</p>}
      {answer && (
        <article style={{ whiteSpace: "pre-wrap", marginTop: 24 }}>
          {answer}
        </article>
      )}

      <button onClick={signOut} style={{ marginTop: 32 }}>
        Sign out
      </button>
    </section>
  );
}
