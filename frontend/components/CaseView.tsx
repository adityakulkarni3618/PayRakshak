"use client";
import { useState } from "react";
import { API, api, fmtDate, money, pretty } from "@/lib/api";
import { Badge, Notice, Skeleton, useLoad } from "./ui";
import { generatePrintDossier } from "./DossierExport";
import { HoldToConfirm } from "./motion/MicroInteractions";
import TatTimelineCalculator from "./TatTimelineCalculator";
import BankDirectoryCard from "./BankDirectoryCard";

export default function CaseView({ caseId, staff, role }: { caseId: string; staff: boolean; role?: string }) {
  const base = staff ? `/api/v1/support/cases/${caseId}` : `/api/v1/disputes/${caseId}`;
  const { data: d, error, loading, reload } = useLoad(() => api(base), [caseId]);
  const tl = useLoad(() => api(`/api/v1/disputes/${caseId}/timeline`), [caseId, d?.status, d?.updated_at]);
  const [text, setText] = useState("");
  const [msg, setMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [brief, setBrief] = useState<any>(null);
  const [briefBusy, setBriefBusy] = useState(false);
  const [providerCheck, setProviderCheck] = useState<any>(null);
  const [providerBusy, setProviderBusy] = useState(false);

  const TRIAGE_MACROS = [
    {
      label: "EN · Request RRN & Mini-Statement",
      text: "Please share your 12-digit UPI RRN screenshot and issuing bank mini-statement PDF showing the debit without reversal credit. Never share your UPI PIN or OTP.",
    },
    {
      label: "HI · RRN व बैंक स्टेटमेंट अनुरोध",
      text: "कृपया 12 अंकों का UPI RRN स्क्रीनशॉट और बैंक मिनी-स्टेटमेंट साझा करें ताकि हम जांच आगे बढ़ा सकें। कृपया कभी भी UPI PIN या OTP साझा न करें।",
    },
    {
      label: "MR · RRN व बँक स्टेटमेंट विनंती",
      text: "कृपया 12 अंकी UPI RRN स्क्रीनशॉट आणि बँक मिनी-स्टेटमेंट पाठवा जेणेकरून तपासणी पुढे नेता येईल. कधीही UPI PIN किंवा OTP शेअर करू नका.",
    },
  ];

  async function runProviderCheck() {
    if (providerBusy) return;
    setProviderBusy(true);
    try {
      const res = await api(`/api/v1/disputes/${caseId}/provider-check`);
      setProviderCheck(res);
    } catch (e: any) {
      setMsg({ kind: "error", text: e.message || "Provider check unavailable." });
    } finally {
      setProviderBusy(false);
    }
  }

  async function generateStaffBrief() {
    if (!d || briefBusy) return;
    setBriefBusy(true);
    try {
      const res = await fetch("/api/staff-brief", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          case_id: d.case_id,
          status: d.status,
          effective_category: d.effective_category,
          description: d.description,
          findings: d.findings || [],
          missing_information: d.recommendation?.missing_information || [],
          recommended_action: d.recommendation?.action || "UNDER_REVIEW",
          evidence_count: (d.evidence || []).length,
        }),
      });
      const data = await res.json();
      if (res.ok) setBrief(data);
    } finally {
      setBriefBusy(false);
    }
  }
  const act = async (path: string, body?: unknown, okText = "Done.") => {
    try { await api(path, { body: body ?? {} }); setMsg({ kind: "ok", text: okText }); setText(""); reload(); } catch (e: any) { setMsg({ kind: "error", text: e.message }); }
  };
  const upload = async (file: File) => { const fd = new FormData(); fd.append("file", file); try { await api(`/api/v1/disputes/${caseId}/evidence`, { form: fd }); setMsg({ kind: "ok", text: "Evidence uploaded." }); reload(); } catch (e: any) { setMsg({ kind: "error", text: e.message }); } };
  if (loading) return <Skeleton />;
  if (error || !d) return <Notice>{error || "Case not found."}</Notice>;
  const a = d.analysis, rec = d.recommendation, x = a?.explanation;
  const closed = ["RESOLVED", "REJECTED", "WITHDRAWN"].includes(d.status);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-mono text-2xl font-bold">{d.case_id}</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Opened {fmtDate(d.created_at)} · {pretty(d.effective_category) || "Type not yet identified"}</p>
        </div>
        <div className="flex items-center gap-3">
          <Badge v={d.status} />
          <button
            type="button"
            onClick={() => generatePrintDossier({ caseData: d, timeline: tl.data })}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-sky-600 hover:bg-sky-500 text-white shadow-sm transition-colors"
            title="Generate printable PDF Dispute Dossier for bank or ombudsman submission"
          >
            <span>📄 Export Dispute Dossier</span>
          </button>
        </div>
      </div>
      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
      {staff && d.customer && <p className="text-sm text-slate-500 dark:text-slate-400">Customer: {d.customer.name} ({d.customer.email})</p>}

      {x && <section className="card space-y-2"><h2 className="font-medium">What we found</h2><p>{x.summary}</p>
        <p className="text-xs text-slate-500 dark:text-slate-400">{x.confidence_note}</p>
        {a.ai_available ? <p className="text-sm">Model prediction: <b>{pretty(a.explanation.predicted_category)}</b>{a.confidence != null && <> · confidence {(a.confidence * 100).toFixed(0)}%</>} <span className="text-slate-500 dark:text-slate-400">({a.model_version})</span>{x.matched_terms?.length > 0 && <span className="text-slate-500 dark:text-slate-400"> · key terms: {x.matched_terms.join(", ")}</span>}</p>
          : <Notice kind="warn">Automated classification was unavailable for this case. A person will review it.</Notice>}</section>}

      {d.transaction && <section className="card text-sm space-y-2"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-medium">Transaction</h2>
        <button type="button" onClick={runProviderCheck} disabled={providerBusy} className="btn-ghost !px-3 !py-1 text-xs">
          {providerBusy ? "Checking switch…" : "🔎 Check Switch Status (SYNTHETIC)"}
        </button></div>
        <p>{d.transaction.counterparty} · {money(d.transaction.amount)} · {fmtDate(d.transaction.occurred_at)}</p>
        <p className="mt-1 flex flex-wrap items-center gap-2"><Badge v={d.transaction.status} /><Badge v={d.transaction.data_source} /><span className="font-mono text-xs">{d.transaction.external_ref}</span><span className="text-slate-500 dark:text-slate-400">Reversal: {pretty(d.transaction.reversal_status)}</span></p>
        {providerCheck && (
          <div className="mt-2 rounded-lg border border-sky-200 dark:border-sky-800 bg-sky-50/70 dark:bg-sky-950/30 p-3 text-xs space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2 font-semibold text-sky-900 dark:text-sky-200">
              <span>Adapter Switch Probe: {providerCheck.verification?.npci_txn_id || providerCheck.case_id}</span>
              <span className="font-mono text-[10px]">{providerCheck.provenance} · {providerCheck.execution_mode}</span>
            </div>
            <p className="text-slate-700 dark:text-slate-300">
              Status: <b>{providerCheck.verification?.provider_status}</b> · Reversal:{" "}
              <b>{providerCheck.reversal?.reversal_status || "UNKNOWN"}</b> ({providerCheck.reversal?.npci_reversal_ref || "N/A"}) — mock adapter only, verify with live issuing bank.
            </p>
          </div>
        )}</section>}

      <section className="card"><h2 className="mb-2 font-medium">Your description</h2><p className="whitespace-pre-wrap text-sm">{d.description}</p></section>

      {d.findings.length > 0 && <section className="card"><h2 className="mb-2 font-medium">Checks on the records</h2>
        <ul className="space-y-3">{d.findings.map((f: any) => <li key={f.rule_id + f.explanation} className="text-sm"><span className="mr-2"><Badge v={f.severity} /></span><span className="mr-2 text-xs text-slate-500 dark:text-slate-400">{pretty(f.kind)}</span>{f.explanation}
          <p className="text-slate-500 dark:text-slate-400">Next: {f.next_step}</p>{staff && <p className="font-mono text-xs text-slate-500 dark:text-slate-400">{f.rule_id} · refs {f.source_ids.join(", ")}</p>}</li>)}</ul></section>}

      {rec && <section className="card space-y-2"><h2 className="font-medium">Recommended next step</h2><p className="text-sm"><b>{pretty(rec.action)}.</b> {rec.explanation}</p>
        {rec.missing_information.length > 0 && <p className="text-sm">Still needed: {rec.missing_information.join("; ")}</p>}
        <p className="text-xs text-slate-500 dark:text-slate-400">Advisory only. Nothing is refunded or closed automatically. {rec.requires_human_review ? "A person must review this case." : "Eligible for the simpler workflow, still subject to staff approval."} ({rec.rule_version})</p>
        {staff && rec.review_reasons.length > 0 && <p className="text-xs">Review reasons: {rec.review_reasons.join(", ")}</p>}</section>}

      <section className="card"><h2 className="mb-2 font-medium">Evidence</h2>
        {d.evidence.length === 0 && <p className="text-sm text-slate-500 dark:text-slate-400">No files uploaded.</p>}
        {d.evidence.map((e: any) => <div key={e.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 dark:border-slate-800 py-2 text-sm first:border-0">
          <span><a className="underline" href={`${API}/api/v1/disputes/${caseId}/evidence/${e.id}`} target="_blank" rel="noreferrer">{e.name}</a> <span className="text-slate-500 dark:text-slate-400">{(e.size / 1024).toFixed(0)} KB</span> {e.review_outcome && <Badge v={e.review_outcome} />}</span>
          {staff && !closed && <span className="flex gap-1">{["ACCEPTED", "NEEDS_BETTER_COPY", "REJECTED"].map((o) => <button key={o} className="btn-ghost !px-2 !py-1 text-xs" onClick={() => act(`/api/v1/support/cases/${caseId}/evidence/${e.id}/review`, { outcome: o }, "Evidence reviewed.")}>{pretty(o)}</button>)}</span>}</div>)}
        {!closed && <div className="mt-2"><label className="label" htmlFor="up">Add evidence (PNG, JPG or PDF, up to 5 MB)</label><input id="up" type="file" accept=".png,.jpg,.jpeg,.pdf" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} /></div>}</section>

      {d.comments.length > 0 && <section className="card"><h2 className="mb-2 font-medium">Messages</h2>{d.comments.map((c: any) => <p key={c.id} className="border-t border-slate-200 dark:border-slate-800 py-2 text-sm first:border-0"><span className="text-xs text-slate-500 dark:text-slate-400">{pretty(c.kind)}{staff && !c.visible_to_customer ? " (internal)" : ""} · {fmtDate(c.created_at)}</span><br />{c.body}</p>)}</section>}

      {!staff && !closed && <section className="card space-y-2"><label className="label" htmlFor="r">{d.status === "AWAITING_INFORMATION" ? "We need more information. Reply here:" : "Add information to your case"}</label>
        <textarea id="r" className="input h-24" value={text} onChange={(e) => setText(e.target.value)} />
        <div className="flex flex-wrap items-center gap-2"><button className="btn-primary" disabled={text.trim().length < 3} onClick={() => act(`/api/v1/disputes/${caseId}/additional-information`, { message: text }, "Sent.")}>Send</button>
          <HoldToConfirm label="Hold to withdraw case" confirmingLabel="Keep holding to withdraw…" doneLabel="Withdrawing" onConfirm={() => act(`/api/v1/disputes/${caseId}/withdraw`, {}, "Case withdrawn.")} /></div></section>}
      {!staff && ["RESOLVED", "REJECTED"].includes(d.status) && <section className="card"><p className="mb-2 text-sm">Outcome: {d.resolution_summary}</p><label className="label" htmlFor="ro">Have new information? Reopen the case:</label><textarea id="ro" className="input h-20" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn-ghost mt-2" disabled={text.trim().length < 3} onClick={() => act(`/api/v1/disputes/${caseId}/additional-information`, { message: text }, "Case reopened.")}>Reopen with this information</button></section>}

      {staff && <section className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-medium">Reviewer actions</h2>
          <button
            type="button"
            disabled={briefBusy}
            onClick={generateStaffBrief}
            className="btn-ghost !px-3 !py-1.5 text-xs"
          >
            {briefBusy ? "Generating AI Brief…" : "✨ Generate AI Reviewer Brief"}
          </button>
        </div>

        {brief && (
          <div className="rounded-xl border border-sky-200 dark:border-sky-900/60 bg-sky-50/70 dark:bg-sky-950/25 p-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold uppercase tracking-wider text-sky-800 dark:text-sky-300">
                AI Reviewer Brief ({brief.executionMode})
              </span>
              <span className="font-mono text-[10px] text-sky-700 dark:text-sky-400">
                {brief.engineLabel}
              </span>
            </div>
            <p className="text-slate-800 dark:text-slate-200 leading-relaxed">{brief.executiveSummary}</p>
            <p className="text-slate-700 dark:text-slate-300">
              <b>Recommended Human Step:</b> {brief.recommendedHumanStep}
            </p>
            <div className="pt-1 flex flex-wrap items-center justify-between gap-2 border-t border-sky-200/70 dark:border-sky-800/50">
              <span className="text-slate-600 dark:text-slate-400 truncate max-w-md">
                Suggested info request: &ldquo;{brief.suggestedCustomerRequest}&rdquo;
              </span>
              <button
                type="button"
                onClick={() => setText(brief.suggestedCustomerRequest)}
                className="px-2.5 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white font-semibold"
              >
                Use Draft in Box ↓
              </button>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mr-1">Quick Reply Macros:</span>
          {TRIAGE_MACROS.map((m) => (
            <button
              key={m.label}
              type="button"
              onClick={() => setText(m.text)}
              className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-[11px] font-medium hover:border-sky-400"
            >
              {m.label}
            </button>
          ))}
        </div>

        <textarea className="input h-24" aria-label="Note or message" placeholder="Note, message to customer, or decision reason" value={text} onChange={(e) => setText(e.target.value)} />
        <div className="flex flex-wrap gap-2">
          <button className="btn-ghost" onClick={() => act(`/api/v1/support/cases/${caseId}/assign`, {}, "Assigned to you.")}>Assign to me</button>
          <button className="btn-ghost" disabled={text.trim().length < 1} onClick={() => act(`/api/v1/support/cases/${caseId}/note`, { body: text }, "Note saved (internal).")}>Save internal note</button>
          <button className="btn-ghost" disabled={text.trim().length < 3 || closed} onClick={() => act(`/api/v1/support/cases/${caseId}/request-information`, { message: text }, "Customer asked for information.")}>Request information</button>
          <button className="btn-ghost" disabled={text.trim().length < 1 || closed} onClick={() => act(`/api/v1/support/cases/${caseId}/escalate`, { body: text }, "Escalated.")}>Escalate</button></div>
        <div className="flex flex-wrap gap-2 border-t border-slate-200 dark:border-slate-800 pt-3">
          {([["APPROVE_RECOMMENDATION", "Approve recommendation", "btn-primary"], ["RESOLVE", "Mark resolved", "btn-ghost"], ["REJECT", "Reject case", "btn-danger"]] as const).map(([dec, label, cls]) =>
            <button key={dec} className={cls} disabled={text.trim().length < 3} onClick={() => confirm(`${label}? The customer will be notified.`) && act(`/api/v1/support/cases/${caseId}/review`, { decision: dec, note: text }, "Decision recorded.")}>{label}</button>)}</div>
        <p className="text-xs text-slate-500 dark:text-slate-400">The system never moves money. Resolving only records your decision; any refund goes through the bank or payment provider.</p></section>}

      <section className="card"><h2 className="mb-2 font-medium">Timeline</h2>{tl.data?.map((e: any, i: number) => <p key={i} className="border-t border-slate-200 dark:border-slate-800 py-1.5 text-sm first:border-0"><span className="text-xs text-slate-500 dark:text-slate-400">{fmtDate(e.created_at)}</span> {pretty(e.action)}{e.detail?.to && <> → <Badge v={e.detail.to} /></>}{staff && e.detail?.note && <span className="text-slate-500 dark:text-slate-400"> · {e.detail.note}</span>}</p>)}</section>

      <TatTimelineCalculator
        defaultCategory={d.effective_category || "FAILED_TRANSACTION"}
        defaultDate={d.transaction?.occurred_at || d.created_at}
      />

      {!staff && <BankDirectoryCard />}
    </div>
  );
}
