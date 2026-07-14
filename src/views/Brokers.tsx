"use client";
import { useEffect, useState } from "react";
import { api, type SupportedBroker, type BrokerConnection } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { Link2, Check, Trash2, ShieldAlert, Loader2, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

function ConnectForm({ broker, onDone }: { broker: SupportedBroker; onDone: () => void }) {
  const [key, setKey]       = useState("");
  const [secret, setSecret] = useState("");
  const [busy, setBusy]     = useState(false);

  async function submit() {
    if (!key.trim() || !secret.trim()) return toast.error("Both key and secret are required");
    setBusy(true);
    try {
      // The backend proves the key works against the exchange before storing it, so a
      // success here means the connection is genuinely live — not just saved.
      const res = await api.connectBroker(broker.id, { api_key: key.trim(), api_secret: secret.trim() });
      const held = Object.entries(res.balances ?? {});
      toast.success(
        `${broker.name} connected`,
        { description: held.length ? `Balances: ${held.map(([c, v]) => `${v} ${c}`).join(" · ")}` : "No balance yet" },
      );
      setKey(""); setSecret("");
      onDone();
    } catch (e: any) {
      toast.error(e.message ?? "Could not connect");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-2.5 mt-3">
      <input
        value={key}
        onChange={(e) => setKey(e.target.value)}
        placeholder="API key"
        autoComplete="off"
        className="h-9 px-3 rounded-md bg-surface-2 border border-border text-[13px] font-mono text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent/60"
      />
      <input
        value={secret}
        onChange={(e) => setSecret(e.target.value)}
        placeholder="API secret"
        type="password"
        autoComplete="new-password"
        className="h-9 px-3 rounded-md bg-surface-2 border border-border text-[13px] font-mono text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent/60"
      />
      <Button size="sm" onClick={submit} disabled={busy}>
        {busy ? <><Loader2 size={13} className="animate-spin" /> Verifying with {broker.name}…</> : <><Link2 size={13} /> Connect</>}
      </Button>
    </div>
  );
}

export default function BrokersPage() {
  const [supported, setSupported] = useState<SupportedBroker[]>([]);
  const [mine, setMine]           = useState<BrokerConnection[]>([]);
  const [loading, setLoading]     = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  async function load() {
    // Settled, not Promise.all: if the connections call fails (e.g. the table isn't migrated
    // yet) we still render the broker cards rather than showing a blank page.
    const [s, m] = await Promise.allSettled([api.supportedBrokers(), api.myBrokers()]);
    if (s.status === "fulfilled") setSupported(s.value);
    if (m.status === "fulfilled") setMine(m.value);
    else setLoadError((m.reason as Error)?.message ?? "Could not load your connections");
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  async function disconnect(broker: string, name: string) {
    if (!confirm(`Disconnect ${name}? Your API key will be deleted.`)) return;
    try {
      await api.disconnectBroker(broker);
      toast.success(`${name} disconnected`);
      load();
    } catch (e: any) {
      toast.error(e.message ?? "Failed to disconnect");
    }
  }

  const connected = (id: string) => mine.find((m) => m.broker === id);

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6" style={{ background: "var(--bg-base)" }}>
      {/* Safety notice — this is the one screen where a mistake costs real money. */}
      <div className="flex items-start gap-3 rounded-lg border border-warning/40 bg-warning-soft" style={{ padding: 14 }}>
        <ShieldAlert size={17} style={{ color: "var(--warning)" }} className="flex-shrink-0 mt-0.5" />
        <div className="text-[12.5px] text-text-secondary leading-relaxed">
          <span className="font-semibold text-text-primary">Create keys with trading enabled and withdrawals DISABLED.</span>{" "}
          Your keys are encrypted before storage and are never shown again — not even to you. Connecting a
          broker does not start live trading on its own.
        </div>
      </div>

      {loadError && (
        <div className="flex items-start gap-3 rounded-lg border border-bear-border bg-bear-soft" style={{ padding: 12 }}>
          <AlertTriangle size={16} className="text-bear flex-shrink-0 mt-0.5" />
          <div className="text-[12.5px] text-text-secondary">{loadError}</div>
        </div>
      )}

      <div className="grid gap-4 grid-cols-1 lg:grid-cols-2">
        {loading ? (
          [1, 2].map((i) => <div key={i} className="h-48 rounded-lg bg-surface border border-border animate-pulse" />)
        ) : (
          supported.map((b) => {
            const conn = connected(b.id);
            return (
              <div key={b.id} className="bg-surface border border-border rounded-lg" style={{ padding: 18 }}>
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[15px] font-bold text-text-primary">{b.name}</span>
                      {conn && (
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 text-[9.5px] font-bold rounded-pill px-2 py-0.5",
                            conn.status === "connected"
                              ? "bg-bull-soft text-bull"
                              : "bg-bear-soft text-bear",
                          )}
                        >
                          {conn.status === "connected" ? <><Check size={10} /> CONNECTED</> : <><AlertTriangle size={10} /> ERROR</>}
                        </span>
                      )}
                    </div>
                    <div className="text-[11.5px] text-text-muted mt-1">{b.region}</div>
                  </div>
                  {conn && (
                    <button
                      onClick={() => disconnect(b.id, b.name)}
                      title="Disconnect"
                      className="text-text-muted hover:text-bear transition-colors"
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>

                <p className="text-[12.5px] text-text-secondary mt-3 leading-relaxed">{b.help}</p>

                {conn?.last_error && (
                  <div className="mt-3 text-[11.5px] text-bear bg-bear-soft border border-bear-border rounded-md px-2.5 py-2">
                    {conn.last_error}
                  </div>
                )}

                {conn ? (
                  <div className="mt-3 text-[12px] text-text-muted">
                    Connected {new Date(conn.connected_at).toLocaleDateString("en-IN")} · keys stored encrypted
                  </div>
                ) : (
                  <ConnectForm broker={b} onDone={load} />
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
