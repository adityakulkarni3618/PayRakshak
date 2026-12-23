"use client";

import { useEffect, useState } from "react";
import {
  BANK_GRIEVANCE_DIRECTORY,
  findBankDirectoryEntry,
  findPspChannel,
  NATIONAL_ESCALATION_CHANNELS,
  PSP_CHANNELS,
} from "@/lib/bankGrievanceDirectory";
import type { UserProfileData } from "@/lib/userProfile";

export default function BankDirectoryCard({
  userProfile,
}: {
  userProfile?: UserProfileData;
}) {
  const [selectedBankId, setSelectedBankId] = useState<string>("sbi");
  const [selectedPsp, setSelectedPsp] = useState<string>("Google Pay");

  useEffect(() => {
    const matchedBank = findBankDirectoryEntry(userProfile?.primaryBank);
    if (matchedBank) setSelectedBankId(matchedBank.id);

    const matchedPsp = findPspChannel(userProfile?.preferredPsp);
    if (matchedPsp) setSelectedPsp(matchedPsp.name);
  }, [userProfile?.primaryBank, userProfile?.preferredPsp]);

  const bank =
    BANK_GRIEVANCE_DIRECTORY.find((b) => b.id === selectedBankId) ||
    BANK_GRIEVANCE_DIRECTORY[0];
  const psp = findPspChannel(selectedPsp) || PSP_CHANNELS[0];

  return (
    <div className="card-3d p-5 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-400">
            Official Bank &amp; NPCI Grievance Directory
          </div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
            Where to Submit Your Complaint (Verified Official Channels)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {userProfile?.primaryBank
              ? `Auto-selected from your User Profile (${userProfile.primaryBank}). Always verify URLs end with the bank's official domain.`
              : "Choose your issuing bank & UPI app below (or save them in User Profile for automatic selection)."}
          </p>
        </div>
      </div>

      {/* Bank + PSP Selectors */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="dir-bank">
            Issuing Bank
          </label>
          <select
            id="dir-bank"
            value={selectedBankId}
            onChange={(e) => setSelectedBankId(e.target.value)}
            className="input-3d text-xs"
          >
            {BANK_GRIEVANCE_DIRECTORY.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="label" htmlFor="dir-psp">
            UPI App (PSP)
          </label>
          <select
            id="dir-psp"
            value={selectedPsp}
            onChange={(e) => setSelectedPsp(e.target.value)}
            className="input-3d text-xs"
          >
            {PSP_CHANNELS.map((p) => (
              <option key={p.name} value={p.name}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Selected Bank + PSP Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-slate-900 dark:text-white">{bank.name}</span>
            <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-sky-500/10 text-sky-700 dark:text-sky-300">
              {bank.officialDomain}
            </span>
          </div>
          <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
            {bank.upiChannelTip}
          </p>
          <a
            href={bank.grievancePortal}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-sky-600 dark:text-sky-400 hover:underline"
          >
            Open {bank.shortName} Grievance Portal ↗
          </a>
        </div>

        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-2">
          <div className="font-bold text-slate-900 dark:text-white">{psp.name} In-App Path</div>
          <p className="text-slate-600 dark:text-slate-400 leading-relaxed">{psp.inAppPath}</p>
          <a
            href={psp.officialHelpUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-sky-600 dark:text-sky-400 hover:underline"
          >
            Official {psp.name} Support ↗
          </a>
        </div>
      </div>

      {/* National Regulators (RBI / NPCI / 1930) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-1 border-t border-slate-200 dark:border-slate-800">
        {NATIONAL_ESCALATION_CHANNELS.map((ch) => (
          <div
            key={ch.name}
            className="p-3 rounded-lg bg-white dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 space-y-1"
          >
            <div className="font-bold text-slate-900 dark:text-white">{ch.name}</div>
            <div className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold">
              {ch.helpline}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{ch.detail}</p>
            <a
              href={ch.url}
              target="_blank"
              rel="noreferrer"
              className="inline-block text-[11px] font-semibold text-sky-600 dark:text-sky-400 hover:underline pt-0.5"
            >
              Visit Portal ↗
            </a>
          </div>
        ))}
      </div>
    </div>
  );
}
