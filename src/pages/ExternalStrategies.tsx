import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  Globe, Zap, RefreshCw, Plus, Trash2, ChevronDown, ChevronRight,
  CheckCircle2, XCircle, Loader2, Import, AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";

// ── Types ─────────────────────────────────────────────────────────────────────

interface QQTemplate {
  id: string;
  name: string;
  description: string;
  source: "quiverquant";
  data_type: string;
  requires_symbol: boolean;
  us_only: boolean;
}

interface QCProject {
  projectId: number;
  name: string;
  language: string;
  created: string;
  modified: string;
}

interface QCBacktest {
  backtestId: string;
  name: string;
  created: string;
  completed: boolean;
  progress: number;
  result?: {
    Statistics?: Record<string, string>;
  };
}

interface ExternalStrategy {
  id: string;
  source: "quiverquant" | "quantconnect";
  strategy_type: string;
  name: string;
  symbol?: string;
  config: Record<string, unknown>;
  is_active: boolean;
  last_signal?: Record<string, unknown>;
  last_signal_at?: string;
  last_checked_at?: string;
  created_at: string;
}

// ── Tabs ──────────────────────────────────────────────────────────────────────

type Tab = "quiverquant" | "quantconnect" | "saved";

// ── Status dot ────────────────────────────────────────────────────────────────

function ConnStatus({ status }: { status: "idle" | "checking" | "ok" | "error" }) {
  if (status === "checking") return <Loader2 size={14} className="animate-spin text-text-muted" />;
  if (status === "ok")       return <CheckCircle2 size={14} className="text-bull" />;
  if (status === "error")    return <XCircle size={14} className="text-bear" />;
  return null;
}

// ── QuiverQuant panel ─────────────────────────────────────────────────────────

function QuiverQuantPanel({ onSaved }: { onSaved: () => void }) {
  const [connStatus, setConnStatus] = useState<"idle" | "checking" | "ok" | "error">("idle");
  const [templates, setTemplates] = useState<QQTemplate[]>([]);
  const [expanding, setExpanding] = useState<string | null>(null);
  const [symbolInputs, setSymbolInputs] = useState<Record<string, string>>({});
  const [signals, setSignals] = useState<Record<string, any>>({});
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    api.qqTemplates().then(setTemplates).catch(() => {});
  }, []);

  async function testConnection() {
    setConnStatus("checking");
    try {
      const r = await api.qqTest();
      setConnStatus(r.connected ? "ok" : "error");
    } catch {
      setConnStatus("error");
    }
  }

  async function fetchSignal(templateId: string) {
    const sym = symbolInputs[templateId] || "";
    try {
      const result = await api.qqSignal(templateId, sym);
      setSignals((p) => ({ ...p, [templateId]: result }));
    } catch (e: any) {
      toast.error(e.message || "Failed to fetch signal");
    }
  }

  async function saveStrategy(tpl: QQTemplate) {
    const sym = symbolInputs[tpl.id] || "";
    if (tpl.requires_symbol && !sym) {
      toast.error("Enter a ticker symbol first");
      return;
    }
    setSaving(tpl.id);
    try {
      await api.createExternalStrategy({
        source: "quiverquant",
        strategy_type: tpl.id,
        name: `${tpl.name}${sym ? ` — ${sym.toUpperCase()}` : ""}`,
        symbol: sym.toUpperCase() || undefined,
        config: {},
      });
      toast.success("Strategy saved");
      onSaved();
    } catch (e: any) {
      toast.error(e.message || "Save failed");
    } finally {
      setSaving(null);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Connection test */}
      <Card>
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[13.5px] font-semibold text-text-primary">QuiverQuant API</div>
            <div className="text-[12px] text-text-muted mt-0.5">
              Set <code className="font-mono bg-surface-2 px-1 rounded">QUIVERQUANT_AUTH_TOKEN</code> (your authorization code) in <code className="font-mono bg-surface-2 px-1 rounded">.env</code>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <ConnStatus status={connStatus} />
            {connStatus === "ok" && <span className="text-[12px] text-bull">Connected</span>}
            {connStatus === "error" && <span className="text-[12px] text-bear">Failed</span>}
            <Button size="sm" variant="secondary" onClick={testConnection}>
              Test Connection
            </Button>
          </div>
        </div>
      </Card>

      {/* Note about US data */}
      <div className="flex gap-2 p-3 rounded-md bg-amber-50 border border-amber-200 text-[12px] text-amber-800">
        <AlertTriangle size={14} className="flex-shrink-0 mt-0.5" />
        <span>QuiverQuant covers US-listed stocks. Enter US tickers (e.g. AAPL, MSFT, TSLA). For Indian ADRs, use their US ticker (INFY, WIT, HDB).</span>
      </div>

      {/* Strategy cards */}
      <div className="flex flex-col gap-3">
        {templates.map((tpl) => {
          const isOpen = expanding === tpl.id;
          const sig = signals[tpl.id];
          return (
            <Card key={tpl.id} padding="none">
              <div
                className="flex items-start gap-3 p-4 cursor-pointer hover:bg-surface-2/40 transition-colors"
                onClick={() => setExpanding(isOpen ? null : tpl.id)}
              >
                <div className="w-9 h-9 rounded-md bg-indigo-50 border border-indigo-200 flex items-center justify-center flex-shrink-0">
                  <Globe size={17} className="text-indigo-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[13.5px] font-semibold text-text-primary">{tpl.name}</span>
                    <Badge tone="neutral">QuiverQuant</Badge>
                  </div>
                  <div className="text-[12px] text-text-muted mt-0.5">{tpl.description}</div>
                </div>
                {isOpen ? <ChevronDown size={16} className="text-text-muted flex-shrink-0 mt-1" /> : <ChevronRight size={16} className="text-text-muted flex-shrink-0 mt-1" />}
              </div>

              {isOpen && (
                <div className="border-t border-border px-4 pb-4 pt-3 flex flex-col gap-3">
                  {tpl.requires_symbol && (
                    <div className="flex gap-2 items-center">
                      <input
                        type="text"
                        placeholder="US ticker (e.g. AAPL)"
                        value={symbolInputs[tpl.id] || ""}
                        onChange={(e) =>
                          setSymbolInputs((p) => ({ ...p, [tpl.id]: e.target.value.toUpperCase() }))
                        }
                        className="flex-1 h-8 px-3 text-[13px] font-mono border border-border rounded-sm bg-bg-base text-text-primary focus:outline-none focus:ring-1 focus:ring-accent"
                      />
                      <Button size="sm" variant="secondary" onClick={() => fetchSignal(tpl.id)}>
                        <RefreshCw size={13} /> Fetch Signal
                      </Button>
                    </div>
                  )}

                  {!tpl.requires_symbol && (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Filter ticker (optional)"
                        value={symbolInputs[tpl.id] || ""}
                        onChange={(e) =>
                          setSymbolInputs((p) => ({ ...p, [tpl.id]: e.target.value.toUpperCase() }))
                        }
                        className="flex-1 h-8 px-3 text-[13px] font-mono border border-border rounded-sm bg-bg-base text-text-primary focus:outline-none focus:ring-1 focus:ring-accent"
                      />
                      <Button size="sm" variant="secondary" onClick={() => fetchSignal(tpl.id)}>
                        <RefreshCw size={13} /> Fetch Signal
                      </Button>
                    </div>
                  )}

                  {/* Signal result */}
                  {sig && (
                    <div className="rounded-md border border-border bg-surface-2 p-3">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-[12px] font-semibold text-text-secondary">Signal</span>
                        {sig.action ? (
                          <Badge tone={sig.action === "BUY" ? "buy" : "sell"}>{sig.action}</Badge>
                        ) : (
                          <Badge tone="neutral">No Signal</Badge>
                        )}
                      </div>
                      <pre className="text-[11px] font-mono text-text-muted overflow-auto max-h-32">
                        {JSON.stringify(sig.snapshot, null, 2)}
                      </pre>
                    </div>
                  )}

                  <div className="flex justify-end">
                    <Button
                      size="sm"
                      onClick={() => saveStrategy(tpl)}
                      disabled={saving === tpl.id}
                    >
                      {saving === tpl.id ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
                      Save Strategy
                    </Button>
                  </div>
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}

// ── QuantConnect panel ────────────────────────────────────────────────────────

function QuantConnectPanel({ onSaved }: { onSaved: () => void }) {
  const [connStatus, setConnStatus] = useState<"idle" | "checking" | "ok" | "error">("idle");
  const [projects, setProjects] = useState<QCProject[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(false);
  const [expandedProject, setExpandedProject] = useState<number | null>(null);
  const [backtests, setBacktests] = useState<Record<number, QCBacktest[]>>({});
  const [loadingBT, setLoadingBT] = useState<number | null>(null);
  const [previewBT, setPreviewBT] = useState<{ projectId: number; btId: string } | null>(null);
  const [previewData, setPreviewData] = useState<any>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [importing, setImporting] = useState(false);

  async function testConnection() {
    setConnStatus("checking");
    try {
      const r = await api.qcTest();
      setConnStatus(r.connected ? "ok" : "error");
      if (r.connected) loadProjects();
    } catch {
      setConnStatus("error");
    }
  }

  async function loadProjects() {
    setLoadingProjects(true);
    try {
      const list = await api.qcProjects();
      setProjects(list);
    } catch (e: any) {
      toast.error(e.message || "Failed to load projects");
    } finally {
      setLoadingProjects(false);
    }
  }

  async function loadBacktests(projectId: number) {
    setLoadingBT(projectId);
    try {
      const list = await api.qcBacktests(projectId);
      setBacktests((p) => ({ ...p, [projectId]: list }));
    } catch (e: any) {
      toast.error(e.message || "Failed to load backtests");
    } finally {
      setLoadingBT(null);
    }
  }

  async function previewSignals(projectId: number, btId: string) {
    setPreviewBT({ projectId, btId });
    setLoadingPreview(true);
    try {
      const data = await api.qcBacktestSignals(projectId, btId);
      setPreviewData(data);
    } catch (e: any) {
      toast.error(e.message || "Failed to preview");
    } finally {
      setLoadingPreview(false);
    }
  }

  async function importSignals() {
    if (!previewBT) return;
    setImporting(true);
    try {
      const r = await api.qcImportSignals(previewBT.projectId, previewBT.btId);
      toast.success(`Imported ${r.imported} signals from "${r.backtest_name}"`);
      setPreviewData(null);
      setPreviewBT(null);
      onSaved();
    } catch (e: any) {
      toast.error(e.message || "Import failed");
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Connection */}
      <Card>
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[13.5px] font-semibold text-text-primary">QuantConnect API</div>
            <div className="text-[12px] text-text-muted mt-0.5">
              Set <code className="font-mono bg-surface-2 px-1 rounded">QUANTCONNECT_USER_ID</code> and{" "}
              <code className="font-mono bg-surface-2 px-1 rounded">QUANTCONNECT_API_TOKEN</code> in <code className="font-mono bg-surface-2 px-1 rounded">.env</code>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <ConnStatus status={connStatus} />
            {connStatus === "ok" && <span className="text-[12px] text-bull">Connected</span>}
            {connStatus === "error" && <span className="text-[12px] text-bear">Failed</span>}
            <Button size="sm" variant="secondary" onClick={testConnection}>
              Test &amp; Load Projects
            </Button>
          </div>
        </div>
      </Card>

      {/* Projects list */}
      {loadingProjects && (
        <div className="flex items-center gap-2 text-[13px] text-text-muted">
          <Loader2 size={14} className="animate-spin" /> Loading projects…
        </div>
      )}

      {projects.length > 0 && (
        <div className="flex flex-col gap-2">
          {projects.map((p) => {
            const isOpen = expandedProject === p.projectId;
            const bts = backtests[p.projectId] || [];
            return (
              <Card key={p.projectId} padding="none">
                <div
                  className="flex items-center gap-3 p-3 cursor-pointer hover:bg-surface-2/40 transition-colors"
                  onClick={() => {
                    setExpandedProject(isOpen ? null : p.projectId);
                    if (!isOpen && !backtests[p.projectId]) loadBacktests(p.projectId);
                  }}
                >
                  <div className="w-8 h-8 rounded-md bg-emerald-50 border border-emerald-200 flex items-center justify-center flex-shrink-0">
                    <Zap size={15} className="text-emerald-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-[13px] font-semibold text-text-primary">{p.name}</div>
                    <div className="text-[11px] text-text-muted font-mono">{p.language} · ID {p.projectId}</div>
                  </div>
                  {loadingBT === p.projectId
                    ? <Loader2 size={14} className="animate-spin text-text-muted" />
                    : isOpen ? <ChevronDown size={14} className="text-text-muted" /> : <ChevronRight size={14} className="text-text-muted" />
                  }
                </div>

                {isOpen && (
                  <div className="border-t border-border px-3 pb-3">
                    {bts.length === 0 && loadingBT !== p.projectId && (
                      <div className="text-[12px] text-text-muted py-3 text-center">No completed backtests found</div>
                    )}
                    {bts.filter((b) => b.completed).map((bt) => (
                      <div
                        key={bt.backtestId}
                        className="flex items-center gap-3 py-2 border-b border-border-faint last:border-0"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="text-[12.5px] font-medium text-text-primary">{bt.name}</div>
                          <div className="text-[11px] text-text-muted font-mono">{bt.backtestId.slice(0, 12)}…</div>
                        </div>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => previewSignals(p.projectId, bt.backtestId)}
                        >
                          Preview Signals
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Preview modal / inline */}
      {previewBT && (
        <Card>
          <div className="flex items-center justify-between mb-3">
            <div className="text-[13.5px] font-semibold text-text-primary">Signal Preview</div>
            <button onClick={() => { setPreviewBT(null); setPreviewData(null); }} className="text-text-muted hover:text-text-primary text-[12px]">
              ✕ Close
            </button>
          </div>

          {loadingPreview && (
            <div className="flex items-center gap-2 text-[13px] text-text-muted py-4">
              <Loader2 size={14} className="animate-spin" /> Fetching orders from QuantConnect…
            </div>
          )}

          {previewData && !loadingPreview && (
            <div className="flex flex-col gap-3">
              {/* Stats */}
              {previewData.stats && (
                <div className="grid grid-cols-3 gap-2">
                  {Object.entries(previewData.stats as Record<string, string>)
                    .filter(([, v]) => v)
                    .slice(0, 6)
                    .map(([k, v]) => (
                      <div key={k} className="rounded-md bg-surface-2 p-2">
                        <div className="text-[10px] text-text-muted uppercase">{k.replace(/_/g, " ")}</div>
                        <div className="text-[13px] font-semibold text-text-primary">{String(v)}</div>
                      </div>
                    ))}
                </div>
              )}

              <div className="text-[12px] text-text-muted">
                <span className="font-semibold text-text-primary">{previewData.signals?.length ?? 0}</span> signals found in{" "}
                <span className="font-semibold">{previewData.backtest_name}</span>
              </div>

              {/* Sample signals */}
              {previewData.signals?.slice(0, 5).map((s: any, i: number) => (
                <div key={i} className="flex items-center gap-2 text-[12px]">
                  <Badge tone={s.side === "BUY" ? "buy" : "sell"}>{s.side}</Badge>
                  <span className="font-mono text-text-primary">{s.symbol}</span>
                  <span className="text-text-muted">@ {s.snapshot?.price ?? "—"}</span>
                  <span className="text-text-muted ml-auto">{s.ts?.slice(0, 10)}</span>
                </div>
              ))}
              {(previewData.signals?.length ?? 0) > 5 && (
                <div className="text-[11px] text-text-muted">…and {previewData.signals.length - 5} more</div>
              )}

              <div className="flex justify-end">
                <Button onClick={importSignals} disabled={importing}>
                  {importing ? <Loader2 size={13} className="animate-spin" /> : <Import size={13} />}
                  Import to Signals
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}

// ── Saved strategies panel ────────────────────────────────────────────────────

function SavedPanel({ refresh }: { refresh: number }) {
  const [strategies, setStrategies] = useState<ExternalStrategy[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState<string | null>(null);

  useEffect(() => {
    api.listExternalStrategies()
      .then(setStrategies)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [refresh]);

  async function toggle(s: ExternalStrategy) {
    try {
      const updated = await api.updateExternalStrategy(s.id, { is_active: !s.is_active });
      setStrategies((p) => p.map((x) => (x.id === s.id ? updated : x)));
    } catch {
      toast.error("Update failed");
    }
  }

  async function refreshSignal(s: ExternalStrategy) {
    setRefreshing(s.id);
    try {
      const r = await api.refreshExternalStrategy(s.id);
      toast.success(`Signal: ${r.action ?? "No signal"}`);
      setStrategies((p) =>
        p.map((x) =>
          x.id === s.id ? { ...x, last_signal: r.snapshot, last_checked_at: new Date().toISOString() } : x
        )
      );
    } catch (e: any) {
      toast.error(e.message || "Refresh failed");
    } finally {
      setRefreshing(null);
    }
  }

  async function del(id: string) {
    if (!confirm("Delete this external strategy?")) return;
    try {
      await api.deleteExternalStrategy(id);
      setStrategies((p) => p.filter((x) => x.id !== id));
      toast.success("Deleted");
    } catch {
      toast.error("Delete failed");
    }
  }

  if (loading) {
    return (
      <div className="flex flex-col gap-2">
        {[1, 2].map((i) => (
          <div key={i} className="h-14 bg-surface border border-border rounded-md animate-pulse" />
        ))}
      </div>
    );
  }

  if (!strategies.length) {
    return (
      <Card>
        <div className="flex flex-col items-center py-12 text-center">
          <Globe size={28} className="text-text-muted mb-3" />
          <div className="text-[14px] font-semibold text-text-primary">No external strategies saved</div>
          <div className="text-[12px] text-text-muted mt-1">
            Browse QuiverQuant or QuantConnect to add strategies.
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card padding="none">
      {strategies.map((s, i) => (
        <div
          key={s.id}
          className="flex items-center gap-3 px-4 py-3"
          style={{ borderTop: i === 0 ? "none" : "1px solid var(--border-faint)" }}
        >
          <div
            className={`w-8 h-8 rounded-md flex items-center justify-center flex-shrink-0 ${
              s.source === "quiverquant"
                ? "bg-indigo-50 border border-indigo-200"
                : "bg-emerald-50 border border-emerald-200"
            }`}
          >
            {s.source === "quiverquant"
              ? <Globe size={14} className="text-indigo-600" />
              : <Zap size={14} className="text-emerald-600" />
            }
          </div>

          <div className="flex-1 min-w-0">
            <div className="text-[13px] font-semibold text-text-primary">{s.name}</div>
            <div className="text-[11px] text-text-muted">
              {s.source} · {s.strategy_type}
              {s.symbol ? ` · ${s.symbol}` : ""}
              {s.last_checked_at
                ? ` · checked ${new Date(s.last_checked_at).toLocaleTimeString()}`
                : ""}
            </div>
          </div>

          {s.last_signal && (
            <div className="text-[11px] font-mono text-text-muted max-w-[140px] truncate hidden md:block">
              {JSON.stringify(s.last_signal).slice(0, 50)}…
            </div>
          )}

          {/* Active toggle */}
          <button
            onClick={() => toggle(s)}
            className="relative flex-shrink-0"
            style={{
              width: 32, height: 17, borderRadius: 999,
              background: s.is_active ? "var(--bull)" : "var(--border-strong)",
            }}
          >
            <span
              className="absolute top-[2px] rounded-full bg-white transition-transform duration-150"
              style={{ width: 13, height: 13, left: 2, transform: s.is_active ? "translateX(15px)" : "translateX(0)" }}
            />
          </button>

          {s.source === "quiverquant" && (
            <button
              onClick={() => refreshSignal(s)}
              title="Refresh signal"
              className="w-7 h-7 flex items-center justify-center border border-border rounded-xs hover:bg-surface-2 transition-colors"
            >
              {refreshing === s.id
                ? <Loader2 size={13} className="animate-spin text-text-muted" />
                : <RefreshCw size={13} className="text-text-secondary" />
              }
            </button>
          )}

          <button
            onClick={() => del(s.id)}
            className="w-7 h-7 flex items-center justify-center border border-bear-border rounded-xs hover:bg-bear-soft transition-colors"
          >
            <Trash2 size={13} className="text-bear" />
          </button>
        </div>
      ))}
    </Card>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function ExternalStrategiesPage() {
  const [tab, setTab] = useState<Tab>("quiverquant");
  const [savedRefresh, setSavedRefresh] = useState(0);

  const bump = () => setSavedRefresh((n) => n + 1);

  const tabs: { id: Tab; label: string }[] = [
    { id: "quiverquant",  label: "QuiverQuant" },
    { id: "quantconnect", label: "QuantConnect" },
    { id: "saved",        label: "Saved" },
  ];

  return (
    <div className="p-5 min-h-full" style={{ background: "var(--bg-base)" }}>
      <div className="mb-5">
        <h1 className="text-[24px] font-bold tracking-tight text-text-primary">External Strategies</h1>
        <p className="text-[13px] text-text-muted mt-1">
          Import and sync strategies from QuiverQuant alternative data and QuantConnect algorithms.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-5 border-b border-border">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className="px-4 py-2 text-[13.5px] font-medium transition-colors"
            style={{
              color:       tab === t.id ? "var(--accent)"      : "var(--text-secondary)",
              borderBottom: tab === t.id ? "2px solid var(--accent)" : "2px solid transparent",
              marginBottom: -1,
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "quiverquant"  && <QuiverQuantPanel  onSaved={bump} />}
      {tab === "quantconnect" && <QuantConnectPanel onSaved={bump} />}
      {tab === "saved"        && <SavedPanel        refresh={savedRefresh} />}
    </div>
  );
}
