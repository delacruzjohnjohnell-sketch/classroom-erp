"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, Briefcase, CheckCircle2, CalendarCheck, CircleDashed, ChevronRight, LogOut, Loader2, ClipboardCheck, Trash2, RotateCcw, MessageSquare } from "lucide-react";
import { KpiCard, Panel, Empty, ConfirmDialog } from "@/components/ui";
import PracticeCheckModal from "@/components/PracticeChecker";
import MfgPracticeCheckModal from "@/components/MfgPracticeChecker";
import { useSession } from "@/lib/session";
import { supabase } from "@/lib/supabase";
import { toast } from "@/lib/toast";
import { money, type Account } from "@/lib/types";
import { useUnreadMessages } from "@/lib/useUnreadMessages";
import { computeMetrics, type EntryWithLines } from "@/lib/metrics";
import { runMfgPracticeChecks, summarizeMfg, type MfgPracticeSet, type MfgSnapshot } from "@/lib/mfgPracticeCheck";

const TEAL = "#107E3E", GOLD = "#A35F00", RED = "#D23B45", INK = "#334155";

type MfgProgress = { setName: string; passed: number; total: number; closed: number };

// Deleting a company is permanent, so it asks once before going ahead.
function DeleteCompanyModal({ tenant, onClose, onDeleted }: { tenant: { id: string; name: string }; onClose: () => void; onDeleted: () => void }) {
  const [busy, setBusy] = useState(false);

  const doDelete = async () => {
    if (busy) return;
    setBusy(true);
    // Remove the company's uploaded files first (best effort); the database function removes everything else.
    const { data: files } = await supabase.from("attachments").select("file_path").eq("tenant_id", tenant.id);
    const paths = (files ?? []).map((f: any) => f.file_path).filter(Boolean);
    if (paths.length > 0) await supabase.storage.from("attachments").remove(paths);

    const { data, error } = await supabase.rpc("delete_company", { target_tenant: tenant.id });
    setBusy(false);
    if (error) { toast.error(error.message || "Could not delete the company."); return; }
    const released = (data as any)?.students_released ?? 0;
    toast.success(`Deleted "${tenant.name}". ${released} student${released === 1 ? "" : "s"} will be asked to join or start a company.`);
    onDeleted();
  };

  return (
    <ConfirmDialog
      title="Delete this company?"
      danger
      busy={busy}
      confirmLabel="Yes, delete it"
      message={<>Are you sure you want to delete <strong>{tenant.name}</strong>? Everything in it — invoices, bills, journal entries, inventory, employees and payroll — will be permanently removed and can&apos;t be recovered.</>}
      onConfirm={doDelete}
      onCancel={onClose}
    />
  );
}

// Resetting a student's Manufacturing company is also permanent: the student keeps the same name and settings but starts again with nothing in it.
function ResetCompanyModal({ tenant, onClose, onDone }: { tenant: { id: string; name: string }; onClose: () => void; onDone: () => void }) {
  const [busy, setBusy] = useState(false);

  const doReset = async () => {
    if (busy) return;
    setBusy(true);
    const { data: files } = await supabase.from("attachments").select("file_path").eq("tenant_id", tenant.id);
    const paths = (files ?? []).map((f: any) => f.file_path).filter(Boolean);
    if (paths.length > 0) await supabase.storage.from("attachments").remove(paths);
    const { error } = await supabase.rpc("mfg_reset_company", { p_tenant: tenant.id });
    setBusy(false);
    if (error) { toast.error(error.message || "Could not reset the company."); return; }
    toast.success(`"${tenant.name}" was reset: the student now has a fresh, empty company with the same name and settings.`);
    onDone();
  };

  return (
    <ConfirmDialog
      title="Reset this Manufacturing company?"
      danger
      busy={busy}
      confirmLabel="Yes, reset it"
      message={<>Everything in <strong>{tenant.name}</strong> (items, bills of materials, purchase orders, production, sales, vouchers and the ledger) will be permanently erased. The student keeps the same company name, fiscal year and costing method, and starts again with an empty company, ready for the next activity. This can&apos;t be undone.</>}
      onConfirm={doReset}
      onCancel={onClose}
    />
  );
}

export default function TeacherPage() {
  const { loading, userId, profile, tenants, viewTenantId, setViewTenantId, refresh, signOut } = useSession();
  const unreadMessages = useUnreadMessages(userId);
  const router = useRouter();
  // Per-company numbers arrive one company at a time, so the page shows at once and rows fill in as they load.
  const [stats, setStats] = useState<Record<string, { metrics: any; entryCount: number; lastEntry: string | null }>>({});
  const [editionsLoaded, setEditionsLoaded] = useState(false);
  const requested = useRef<Set<string>>(new Set());
  const setsRef = useRef<Promise<MfgPracticeSet[]> | null>(null);
  const [checking, setChecking] = useState<{ id: string; name: string } | null>(null);
  // Which ERP's companies to show: all, Standard, or Manufacturing. A company with no edition row is Standard.
  const [editionFilter, setEditionFilter] = useState<"ALL" | "STANDARD" | "MANUFACTURING">("ALL");
  const [editions, setEditions] = useState<Record<string, string>>({});
  const [deleting, setDeleting] = useState<{ id: string; name: string } | null>(null);
  const [resetting, setResetting] = useState<{ id: string; name: string } | null>(null);
  // Manufacturing companies: the best-matching practice set and how many of its checks pass (read in the background, only a few companies)
  const [mfgProgress, setMfgProgress] = useState<Record<string, MfgProgress | null>>({});
  // A Manufacturing company the teacher has marked checked (migration 0086) is archived: it leaves the active list and waits in the Archived group.
  const [checkedAt, setCheckedAt] = useState<Record<string, string>>({});
  const [showArchived, setShowArchived] = useState(false);
  const [unarchiving, setUnarchiving] = useState<string | null>(null);

  const loadChecked = async () => {
    const { data, error } = await supabase.from("mfg_company_settings").select("tenant_id, checked_at").not("checked_at", "is", null);
    if (error) return;   // before migration 0086 there is no checked_at: nothing is archived
    setCheckedAt(Object.fromEntries(((data as { tenant_id: string; checked_at: string }[]) ?? []).map((r) => [r.tenant_id, r.checked_at])));
  };
  const unarchive = async (id: string) => {
    setUnarchiving(id);
    const r = await supabase.rpc("mfg_company_set_checked", { p_tenant: id, p_checked: false, p_activity: null });
    setUnarchiving(null);
    if (r.error) { toast.error(r.error.message || "Could not move the company back."); return; }
    toast.success("Moved back to the active list and unlocked. The student(s) can edit the company again.");
    loadChecked();
  };

  useEffect(() => {
    if (loading || !profile || profile.role !== "teacher") return;
    loadChecked();
  }, [loading, profile, tenants]);   // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (loading) return;
    if (!userId) { router.replace("/login"); return; }
    if (profile && profile.role !== "teacher") { router.replace("/dashboard"); return; }
  }, [loading, userId, profile, router]);

  useEffect(() => {
    // arriving from the ERP chooser with ?edition=STANDARD|MANUFACTURING
    const wanted = new URLSearchParams(window.location.search).get("edition");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (wanted === "STANDARD" || wanted === "MANUFACTURING") setEditionFilter(wanted);
  }, []);

  // Editions are read once per company list (not every time the session reloads `tenants`), so three duplicate reads no longer queue behind each other.
  const editionsKey = tenants.map((t) => t.id).join(",");
  const editionsFetchedFor = useRef<string | null>(null);
  useEffect(() => {
    if (loading || !profile || profile.role !== "teacher") return;
    if (editionsFetchedFor.current === editionsKey) return;
    editionsFetchedFor.current = editionsKey;
    (async () => {
      const { data, error } = await supabase.from("tenant_editions").select("tenant_id, edition");
      if (error) { editionsFetchedFor.current = null; return; }
      setEditions(Object.fromEntries(((data as { tenant_id: string; edition: string }[]) ?? []).map((r) => [r.tenant_id, r.edition])));
      setEditionsLoaded(true);
    })();
  }, [loading, profile, editionsKey]);

  // Load each company's numbers a few at a time, only for the companies in the tab being viewed.
  useEffect(() => {
    if (loading || !profile || profile.role !== "teacher" || !editionsLoaded) return;
    const want = tenants.filter((t) => !requested.current.has(t.id) && (editionFilter === "ALL" || (editions[t.id] ?? "STANDARD") === editionFilter));
    if (want.length === 0) return;
    want.forEach((t) => requested.current.add(t.id));

    const loadSets = async (): Promise<MfgPracticeSet[]> => {
      const list = await supabase.rpc("mfg_practice_set_list");
      const got = await Promise.all(((list.data as { id: string }[]) ?? []).map((row) => supabase.rpc("mfg_practice_set_get", { p_id: row.id })));
      return got.filter((r) => !r.error && r.data).map((r) => r.data as MfgPracticeSet);
    };

    const loadOne = async (t: any) => {
      try {
        const [acc, ent, items, emp] = await Promise.all([
          supabase.from("accounts").select("*").eq("tenant_id", t.id),
          supabase.from("journal_entries").select("id, entry_date, memo, journal_lines(*)").eq("tenant_id", t.id),
          supabase.from("items").select("qty_on_hand, unit_cost").eq("tenant_id", t.id),
          supabase.from("employees").select("id").eq("tenant_id", t.id),
        ]);
        if (acc.error || ent.error) throw new Error("load failed");
        const accounts = (acc.data as Account[]) ?? [];
        const entries = (ent.data as any as EntryWithLines[]) ?? [];
        const inventoryValue = (items.data ?? []).reduce((s: number, i: any) => s + i.qty_on_hand * i.unit_cost, 0);
        const metrics = computeMetrics(accounts, entries, inventoryValue, emp.data?.length ?? 0);
        const dates = entries.map((e) => e.entry_date).filter(Boolean).sort();
        setStats((prev) => ({ ...prev, [t.id]: { metrics, entryCount: entries.length, lastEntry: dates.length ? dates[dates.length - 1] : null } }));

        if (editions[t.id] === "MANUFACTURING" && entries.length > 0) {
          const sets = await (setsRef.current ??= loadSets());
          let r = await supabase.rpc("mfg_practice_snapshot_a2", { p_tenant: t.id });
          if (r.error) r = await supabase.rpc("mfg_practice_snapshot", { p_tenant: t.id });
          let best: MfgProgress | null = null;
          if (!r.error && r.data) {
            const snap = r.data as MfgSnapshot;
            for (const set of sets) {
              const sum = summarizeMfg(runMfgPracticeChecks(snap, set));
              if (!best || sum.passed / sum.total > best.passed / best.total) best = { setName: set.name.split(" — ")[0], passed: sum.passed, total: sum.total, closed: snap.periods.filter((p) => p.status === "CLOSED").length };
            }
          }
          setMfgProgress((prev) => ({ ...prev, [t.id]: best }));
        }
      } catch {
        requested.current.delete(t.id);   // try again the next time this effect runs
      }
    };

    (async () => {
      let i = 0;
      await Promise.all(Array.from({ length: Math.min(4, want.length) }, async () => {
        while (i < want.length) { const t = want[i++]; await loadOne(t); }
      }));
    })();
  }, [loading, profile, tenants, editions, editionsLoaded, editionFilter]);

  // After a reset or delete, forget what we loaded so the numbers are read again.
  const forgetLoaded = () => { requested.current.clear(); setStats({}); setMfgProgress({}); };

  if (loading || !profile) {
    return <div className="min-h-screen flex items-center justify-center"><Loader2 className="animate-spin" size={20} color={TEAL} /></div>;
  }

  const summaries = tenants.map((t) => {
    const st = stats[t.id];
    return { tenant: t, metrics: st?.metrics ?? null, entryCount: st ? st.entryCount : -1, lastEntry: st?.lastEntry ?? null, loaded: !!st };
  });
  const editionOf = (tenantId: string) => editions[tenantId] ?? "STANDARD";
  const visible = summaries.filter((x) => editionFilter === "ALL" || editionOf(x.tenant.id) === editionFilter);
  const countFor = (e: "STANDARD" | "MANUFACTURING") => summaries.filter((x) => editionOf(x.tenant.id) === e).length;

  const classHeadcount = visible.reduce((s, x) => s + (x.metrics?.headcount || 0), 0);
  const notStarted = visible.filter((x) => x.loaded && x.entryCount === 0).length;
  const loadedCount = visible.filter((x) => x.loaded).length;
  const mfgVisible = visible.filter((x) => editionOf(x.tenant.id) === "MANUFACTURING");
  const stdVisible = visible.filter((x) => editionOf(x.tenant.id) === "STANDARD");   // AIS companies have their own screen (/ais/teams)
  const mfgComplete = mfgVisible.filter((x) => { const p = mfgProgress[x.tenant.id]; return !!p && p.passed === p.total; }).length;
  const monthsClosed = mfgVisible.reduce((n, x) => n + (mfgProgress[x.tenant.id]?.closed ?? 0), 0);
  const pct = (p: MfgProgress | null | undefined) => (p && p.total ? p.passed / p.total : -1);
  const mfgSorted = [...mfgVisible].sort((a, b) => pct(mfgProgress[b.tenant.id]) - pct(mfgProgress[a.tenant.id]) || a.tenant.name.localeCompare(b.tenant.name));
  const mfgArchived = mfgSorted.filter((x) => !!checkedAt[x.tenant.id]);
  const mfgActive = mfgSorted.filter((x) => !checkedAt[x.tenant.id]);
  const stdSorted =[...stdVisible].sort((a, b) => a.tenant.name.localeCompare(b.tenant.name));
  const open = (id: string) => { setViewTenantId(id); router.push("/dashboard"); };

  return (
    <div className="min-h-screen flex flex-col">
      <div className="flex items-center justify-between px-6 py-4 bg-panel border-b border-hairline">
        <div>
          <div className="font-serif text-lg font-bold">Class overview</div>
          <div className="text-xs text-[#475E75]">Teacher · {profile.full_name}</div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => router.push("/choose")} className="flex items-center gap-1.5 border border-hairline rounded-md px-3 py-1.5 text-xs font-semibold" style={{ color: "#0057D2" }}>
            Select system
          </button>
          <button onClick={() => router.push("/teacher/scores")} className="flex items-center gap-1.5 border border-hairline rounded-md px-3 py-1.5 text-xs font-semibold" style={{ color: "#0057D2" }}>
            <ClipboardCheck size={15} /> Class scores (Excel)
          </button>
          <button onClick={() => router.push("/teacher/approvals")} className="flex items-center gap-1.5 border border-hairline rounded-md px-3 py-1.5 text-xs font-semibold" style={{ color: "#0057D2" }}>
            Sign-up approvals
          </button>
          <button onClick={() => router.push("/teacher/messages")} className="flex items-center gap-1.5 border border-hairline rounded-md px-3 py-1.5 text-xs font-semibold" style={{ color: "#0057D2" }}>
            <MessageSquare size={15} /> Messages
            {unreadMessages > 0 && <span className="min-w-[18px] h-[18px] px-1 rounded-full text-white text-[10.5px] font-bold flex items-center justify-center" style={{ background: RED }}>{unreadMessages}</span>}
          </button>
          <button onClick={() => signOut()} className="flex items-center gap-1.5 border border-hairline rounded-md px-3 py-1.5 text-xs text-[#354A5F]">
            <LogOut size={15} /> Sign out
          </button>
        </div>
      </div>

      <div className="max-w-[1000px] w-full mx-auto px-5 py-5 flex flex-col gap-4">
        {!editionsLoaded ? (
          <div className="py-16 flex justify-center"><Loader2 className="animate-spin" size={20} color={TEAL} /></div>
        ) : (
          <>
            {loadedCount < visible.length && (
              <div role="status" className="flex items-center gap-2 text-[12px] text-[#475E75]"><Loader2 className="animate-spin" size={14} color={TEAL} /> Loading company numbers… {loadedCount} of {visible.length}</div>
            )}
            <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))" }}>
              <KpiCard icon={<Building2 size={16} />} label="Companies" value={visible.length} />
              <KpiCard icon={<CheckCircle2 size={16} />} label="Mfg at 100%" value={`${mfgComplete} of ${mfgVisible.length}`} accent={TEAL} />
              <KpiCard icon={<CalendarCheck size={16} />} label="Mfg months closed" value={monthsClosed} />
              <KpiCard icon={<CircleDashed size={16} />} label="Not started" value={notStarted} accent={notStarted > 0 ? GOLD : undefined} />
              <KpiCard icon={<Briefcase size={16} />} label="Total employees" value={classHeadcount} />
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {([["ALL", "All", summaries.length], ["STANDARD", "Standard ERP", countFor("STANDARD")], ["MANUFACTURING", "Manufacturing ERP", countFor("MANUFACTURING")]] as const).map(([key, label, n]) => (
                <button key={key} onClick={() => setEditionFilter(key)}
                  className="font-mono text-[11.5px] uppercase tracking-[0.08em] rounded-md px-3 py-1.5 border transition-colors"
                  style={{ color: editionFilter === key ? (key === "MANUFACTURING" ? "#A35F00" : "#107E3E") : "#475E75",
                    borderColor: editionFilter === key ? (key === "MANUFACTURING" ? "rgba(242,177,60,0.6)" : "rgba(34,211,197,0.6)") : "#243140",
                    background: editionFilter === key ? (key === "MANUFACTURING" ? "rgba(242,177,60,0.1)" : "rgba(34,211,197,0.1)") : "transparent" }}>
                  {label} · {n}
                </button>
              ))}
              <span className="ml-auto flex items-center gap-4">
                <button onClick={() => router.push("/mfg/teams")} className="text-[12px] font-semibold text-teal">Team companies →</button>
                <button onClick={() => router.push("/choose")} className="text-[12px] font-semibold text-teal">Open or close the Manufacturing ERP →</button>
              </span>
            </div>

            {tenants.length === 0 && <Panel title="Companies"><Empty>No student companies yet. They&rsquo;ll appear here once students sign in and create one.</Empty></Panel>}

            {editionFilter !== "STANDARD" && mfgSorted.length > 0 && (
              <Panel title={`Manufacturing ERP · ${mfgActive.length}`}>
                <div className="grid items-center gap-2 px-3.5 pb-1.5 text-[10.5px] font-bold uppercase tracking-wide text-[#475E75]" style={{ gridTemplateColumns: "minmax(0,1.5fr) minmax(0,1.5fr) 80px 110px 100px 130px" }}>
                  <div>Company</div><div>Practice set check</div><div>Months closed</div><div>Net income</div><div>Last entry</div><div />
                </div>
                <div className="flex flex-col gap-1.5">
                  {mfgActive.length === 0 && <Empty>Every Manufacturing company has been checked and archived.</Empty>}
                  {mfgActive.map(({ tenant, metrics, entryCount, lastEntry, loaded }) => {
                    const pr = mfgProgress[tenant.id];
                    const ratio = pr && pr.total ? pr.passed / pr.total : 0;
                    return (
                      <div key={tenant.id} className="grid items-center gap-2 px-3.5 py-2.5 rounded-md border border-hairline bg-paper text-[12.5px]" style={{ gridTemplateColumns: "minmax(0,1.5fr) minmax(0,1.5fr) 80px 110px 100px 130px" }}>
                        <button onClick={() => open(tenant.id)} className="flex items-center gap-1 min-w-0 text-left font-bold text-[13.5px]"><span className="truncate">{tenant.name}</span><ChevronRight size={14} color={INK} /></button>
                        <div className="min-w-0">
                          {loaded && entryCount === 0 ? <span className="text-[#475E75]">Not started</span>
                            : pr === undefined ? <span className="text-[#475E75]">checking…</span>
                            : pr === null ? <span className="text-[#475E75]">no check</span>
                            : (<>
                              <div className="flex items-center gap-2"><div className="h-1.5 flex-1 rounded-full bg-[#D9DEE3] overflow-hidden"><div className="h-full rounded-full" style={{ width: `${Math.round(ratio * 100)}%`, background: ratio === 1 ? TEAL : GOLD }} /></div><b style={{ color: ratio === 1 ? TEAL : INK }}>{pr.passed}/{pr.total}</b></div>
                              <div className="text-[11px] text-[#475E75] truncate">{pr.setName}</div>
                            </>)}
                        </div>
                        <div className="font-semibold">{pr ? pr.closed : "—"}</div>
                        <div className="font-semibold" style={{ color: (metrics?.netIncome || 0) >= 0 ? TEAL : RED }}>{loaded ? money(metrics?.netIncome || 0) : "…"}</div>
                        <div className="text-[#475E75]">{lastEntry ?? "—"}</div>
                        <div className="flex gap-1.5 justify-end">
                          <button onClick={() => setChecking({ id: tenant.id, name: tenant.name })} title="Check practice set" className="flex items-center gap-1 border border-hairline rounded-md px-2 py-1.5 text-[11.5px] font-semibold text-teal bg-panel"><ClipboardCheck size={13} /> Check</button>
                          <button onClick={() => setResetting({ id: tenant.id, name: tenant.name })} title="Reset to an empty Manufacturing company" className="border border-hairline rounded-md px-2 py-1.5 bg-panel" style={{ color: GOLD }}><RotateCcw size={13} /></button>
                          <button onClick={() => setDeleting({ id: tenant.id, name: tenant.name })} title="Delete company" className="border border-hairline rounded-md px-2 py-1.5 bg-panel" style={{ color: RED }}><Trash2 size={13} /></button>
                        </div>
                      </div>
                    );
                  })}
                </div>
                {mfgArchived.length > 0 && (
                  <div className="mt-3 border-t border-hairline pt-3">
                    <button onClick={() => setShowArchived((v) => !v)} aria-expanded={showArchived} className="flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wide text-[#475E75]">
                      <ChevronRight size={14} style={{ transform: showArchived ? "rotate(90deg)" : undefined }} /> Archived (checked) · {mfgArchived.length}
                    </button>
                    {showArchived && (
                      <div className="mt-2 flex flex-col gap-1.5">
                        {mfgArchived.map(({ tenant }) => {
                          const pr = mfgProgress[tenant.id];
                          return (
                            <div key={tenant.id} className="flex flex-wrap items-center gap-3 px-3.5 py-2 rounded-md border border-hairline bg-paper text-[12.5px]">
                              <button onClick={() => open(tenant.id)} className="flex items-center gap-1 min-w-0 text-left font-semibold text-[13px]"><span className="truncate">{tenant.name}</span><ChevronRight size={14} color={INK} /></button>
                              <span className="text-[#475E75]">{pr ? `${pr.passed}/${pr.total} · ${pr.setName}` : ""}</span>
                              <span className="ml-auto text-[#475E75]">Checked {new Date(checkedAt[tenant.id]).toLocaleDateString("en-PH", { dateStyle: "medium" })}</span>
                              <button disabled={unarchiving === tenant.id} onClick={() => unarchive(tenant.id)} title="Mark unchecked: unlocks the company and moves it back to the active list" className="border border-hairline rounded-md px-2 py-1.5 text-[11.5px] font-semibold bg-panel disabled:opacity-50" style={{ color: GOLD }}>Move back (unlock)</button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </Panel>
            )}

            {editionFilter !== "MANUFACTURING" && stdSorted.length > 0 && (
              <Panel title={`Standard ERP · ${stdSorted.length}`}>
                <div className="grid items-center gap-2 px-3.5 pb-1.5 text-[10.5px] font-bold uppercase tracking-wide text-[#475E75]" style={{ gridTemplateColumns: "minmax(0,1.5fr) 110px 110px 70px 100px 100px" }}>
                  <div>Company</div><div>Revenue</div><div>Net income</div><div>Entries</div><div>Last entry</div><div />
                </div>
                <div className="flex flex-col gap-1.5">
                  {stdSorted.map(({ tenant, metrics, entryCount, lastEntry, loaded }) => (
                    <div key={tenant.id} className="grid items-center gap-2 px-3.5 py-2.5 rounded-md border border-hairline bg-paper text-[12.5px]" style={{ gridTemplateColumns: "minmax(0,1.5fr) 110px 110px 70px 100px 100px" }}>
                      <button onClick={() => open(tenant.id)} className="flex items-center gap-1 min-w-0 text-left font-bold text-[13.5px]"><span className="truncate">{tenant.name}</span><ChevronRight size={14} color={INK} /></button>
                      <div className="font-semibold" style={{ color: TEAL }}>{loaded ? money(metrics?.revenue || 0) : "…"}</div>
                      <div className="font-semibold" style={{ color: (metrics?.netIncome || 0) >= 0 ? TEAL : RED }}>{loaded ? money(metrics?.netIncome || 0) : "…"}</div>
                      <div>{!loaded ? "…" : entryCount === 0 ? <span className="text-[#475E75]">none</span> : entryCount}</div>
                      <div className="text-[#475E75]">{lastEntry ?? "—"}</div>
                      <div className="flex gap-1.5 justify-end">
                        <button onClick={() => setChecking({ id: tenant.id, name: tenant.name })} title="Check practice set" className="flex items-center gap-1 border border-hairline rounded-md px-2 py-1.5 text-[11.5px] font-semibold text-teal bg-panel"><ClipboardCheck size={13} /> Check</button>
                        <button onClick={() => setDeleting({ id: tenant.id, name: tenant.name })} title="Delete company" className="border border-hairline rounded-md px-2 py-1.5 bg-panel" style={{ color: RED }}><Trash2 size={13} /></button>
                      </div>
                    </div>
                  ))}
                </div>
              </Panel>
            )}
          </>
        )}
      </div>

      {checking && (editionOf(checking.id) === "MANUFACTURING"
        ? <MfgPracticeCheckModal tenant={checking} onClose={() => { setChecking(null); loadChecked(); }} />
        : <PracticeCheckModal tenant={checking} onClose={() => setChecking(null)} />)}
      {resetting && (
        <ResetCompanyModal tenant={resetting} onClose={() => setResetting(null)}
          onDone={async () => { setResetting(null); forgetLoaded(); await refresh(); }} />
      )}
      {deleting && (
        <DeleteCompanyModal tenant={deleting} onClose={() => setDeleting(null)}
          onDeleted={async () => {
            if (viewTenantId === deleting.id) setViewTenantId(null);
            setDeleting(null);
            forgetLoaded();
            await refresh();
          }} />
      )}
    </div>
  );
}
