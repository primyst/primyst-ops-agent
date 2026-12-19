"use client";

import { useEffect, useState } from "react";

type Approval = {
  id: string;
  type: string;
  status: "pending" | "approved";
  reason: string;
  requestedBy: string;
  createdAt: string;
  orderNumber: string | null;
  customerName: string | null;
};

export default function Approvals() {
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    setError("");

    try {
      const response = await fetch("/api/approvals", { cache: "no-store" });
      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Could not load approvals.");
        return;
      }

      setApprovals(data.approvals);
    } catch {
      setError("Could not reach the approvals service.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function execute(approvalId: string) {
    setError("");
    const response = await fetch("/api/approvals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ approvalId, action: "execute" }),
    });

    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      setError(body.error || "Could not execute approval.");
      return;
    }

    setApprovals((current) => current.filter((item) => item.id !== approvalId));
  }

  async function decide(approvalId: string, decision: "approved" | "rejected") {
    setError("");

    try {
      const response = await fetch("/api/approvals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ approvalId, decision }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Could not update approval.");
        return;
      }

      if (decision === "approved") {
        setApprovals((current) =>
          current.map((approval) =>
            approval.id === approvalId
              ? { ...approval, status: "approved" }
              : approval,
          ),
        );
      } else {
        setApprovals((current) =>
          current.filter((approval) => approval.id !== approvalId),
        );
      }
    } catch {
      setError("Could not reach the approvals service.");
    }
  }

  return (
    <section style={{ marginTop: 48 }}>
      <h2>Pending approvals</h2>

      {loading && <p>Loading approvals...</p>}
      {error && <p role="alert">{error}</p>}
      {!loading && !approvals.length && <p>No pending approvals.</p>}

      {approvals.map((approval) => (
        <article
          key={approval.id}
          style={{
            border: "1px solid #ddd",
            borderRadius: 8,
            padding: 16,
            marginTop: 12,
          }}
        >
          <strong>{approval.type.replaceAll("_", " ")}</strong>
          <p>
            {approval.customerName || "Unknown customer"}
            {approval.orderNumber ? ` · ${approval.orderNumber}` : ""}
          </p>
          <p>{approval.reason}</p>
          <small>
            Requested by {approval.requestedBy} ·{" "}
            {new Date(approval.createdAt).toLocaleString()}
          </small>

          <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
            {approval.status === "pending" ? (
              <>
                <button onClick={() => decide(approval.id, "approved")}>
                  Approve
                </button>
                <button onClick={() => decide(approval.id, "rejected")}>
                  Reject
                </button>
              </>
            ) : (
              <button onClick={() => execute(approval.id)}>Execute</button>
            )}
          </div>
        </article>
      ))}
    </section>
  );
}
