export type UpiHandleMeta = {
  handle: string;
  pspApp: string;
  sponsorBank: string;
  channelType: "TPAP_PSP" | "BANK_DIRECT" | "NPCI_BHIM";
  grievanceHint: string;
};

export type DecodedVpaInfo = {
  vpa: string;
  localPart: string;
  handle: string;
  pspApp: string;
  sponsorBank: string;
  channelType: UpiHandleMeta["channelType"] | "UNMAPPED_HANDLE";
  knownHandle: boolean;
  impersonationFlags: string[];
  grievanceHint: string;
  executionMode: "ADVISORY_ONLY";
};

const HANDLE_DIRECTORY: Record<string, Omit<UpiHandleMeta, "handle">> = {
  okaxis: { pspApp: "Google Pay", sponsorBank: "Axis Bank", channelType: "TPAP_PSP", grievanceHint: "Report inside Google Pay -> Payment -> Payment issue; escalate to Axis Bank if unresolved." },
  okicici: { pspApp: "Google Pay", sponsorBank: "ICICI Bank", channelType: "TPAP_PSP", grievanceHint: "Report inside Google Pay -> Payment -> Payment issue; escalate to ICICI iMobile SR." },
  okhdfcbank: { pspApp: "Google Pay", sponsorBank: "HDFC Bank", channelType: "TPAP_PSP", grievanceHint: "Report inside Google Pay -> Payment -> Payment issue; escalate to HDFC Grievance portal." },
  oksbi: { pspApp: "Google Pay", sponsorBank: "State Bank of India (SBI)", channelType: "TPAP_PSP", grievanceHint: "Report inside Google Pay -> Payment -> Payment issue; log on SBI CRCF portal with RRN." },

  ybl: { pspApp: "PhonePe", sponsorBank: "Yes Bank", channelType: "TPAP_PSP", grievanceHint: "Raise ticket under PhonePe History -> Contact Support; Yes Bank is sponsor PSP." },
  ibl: { pspApp: "PhonePe", sponsorBank: "ICICI Bank", channelType: "TPAP_PSP", grievanceHint: "Raise ticket under PhonePe History -> Contact Support; ICICI Bank is sponsor PSP." },
  axl: { pspApp: "PhonePe", sponsorBank: "Axis Bank", channelType: "TPAP_PSP", grievanceHint: "Raise ticket under PhonePe History -> Contact Support; Axis Bank is sponsor PSP." },

  ptsbi: { pspApp: "Paytm", sponsorBank: "State Bank of India (SBI)", channelType: "TPAP_PSP", grievanceHint: "Open Paytm Balance & History -> Need Help; SBI handles settlement as sponsor bank." },
  pthdfc: { pspApp: "Paytm", sponsorBank: "HDFC Bank", channelType: "TPAP_PSP", grievanceHint: "Open Paytm Balance & History -> Need Help; HDFC Bank acts as sponsor PSP." },
  ptaxis: { pspApp: "Paytm", sponsorBank: "Axis Bank", channelType: "TPAP_PSP", grievanceHint: "Open Paytm Balance & History -> Need Help; Axis Bank acts as sponsor PSP." },
  ptyes: { pspApp: "Paytm", sponsorBank: "Yes Bank", channelType: "TPAP_PSP", grievanceHint: "Open Paytm Balance & History -> Need Help; Yes Bank acts as sponsor PSP." },
  paytm: { pspApp: "Paytm (Legacy Handle)", sponsorBank: "Paytm Payments Bank / Partner PSP", channelType: "TPAP_PSP", grievanceHint: "Verify active migrated handle in Paytm app before transferring." },

  upi: { pspApp: "BHIM (NPCI Direct)", sponsorBank: "Multi-Bank NPCI Switch", channelType: "NPCI_BHIM", grievanceHint: "Use BHIM Transactions -> Raise Complaint or NPCI UDIR portal directly." },

  apl: { pspApp: "Amazon Pay", sponsorBank: "Axis Bank", channelType: "TPAP_PSP", grievanceHint: "Raise under Amazon Pay Transactions -> Customer Service." },
  yapl: { pspApp: "Amazon Pay", sponsorBank: "Yes Bank", channelType: "TPAP_PSP", grievanceHint: "Raise under Amazon Pay Transactions -> Customer Service." },
  rapl: { pspApp: "Amazon Pay", sponsorBank: "RBL Bank", channelType: "TPAP_PSP", grievanceHint: "Raise under Amazon Pay Transactions -> Customer Service." },

  axisb: { pspApp: "CRED UPI", sponsorBank: "Axis Bank", channelType: "TPAP_PSP", grievanceHint: "Contact CRED Pay Support -> Report Dispute with 12-digit RRN." },

  waaxis: { pspApp: "WhatsApp Pay", sponsorBank: "Axis Bank", channelType: "TPAP_PSP", grievanceHint: "Open WhatsApp Payments -> Transaction Details -> Help / Contact Bank." },
  waicici: { pspApp: "WhatsApp Pay", sponsorBank: "ICICI Bank", channelType: "TPAP_PSP", grievanceHint: "Open WhatsApp Payments -> Transaction Details -> Help / Contact Bank." },
  wahdfcbank: { pspApp: "WhatsApp Pay", sponsorBank: "HDFC Bank", channelType: "TPAP_PSP", grievanceHint: "Open WhatsApp Payments -> Transaction Details -> Help / Contact Bank." },
  wasbi: { pspApp: "WhatsApp Pay", sponsorBank: "State Bank of India (SBI)", channelType: "TPAP_PSP", grievanceHint: "Open WhatsApp Payments -> Transaction Details -> Help / Contact Bank." },

  sbi: { pspApp: "YONO SBI / BHIM SBI Pay", sponsorBank: "State Bank of India (SBI)", channelType: "BANK_DIRECT", grievanceHint: "Raise via SBI CRCF portal or YONO UPI Dispute with RRN." },
  hdfcbank: { pspApp: "HDFC MobileBanking / PayZapp", sponsorBank: "HDFC Bank", channelType: "BANK_DIRECT", grievanceHint: "File via HDFC NetBanking / Eva Grievance with RRN." },
  pz: { pspApp: "HDFC PayZapp", sponsorBank: "HDFC Bank", channelType: "BANK_DIRECT", grievanceHint: "Report inside PayZapp Passbook -> Raise Query." },
  icici: { pspApp: "iMobile Pay", sponsorBank: "ICICI Bank", channelType: "BANK_DIRECT", grievanceHint: "Raise Service Request inside ICICI iMobile Pay -> Track SR." },
  axisbank: { pspApp: "Axis Mobile (open)", sponsorBank: "Axis Bank", channelType: "BANK_DIRECT", grievanceHint: "Submit under Axis Bank UPI Dispute / Nodal escalation." },
  kotak: { pspApp: "Kotak 811 / Mobile Banking", sponsorBank: "Kotak Mahindra Bank", channelType: "BANK_DIRECT", grievanceHint: "File via Kotak Mobile Banking Help -> UPI Disputes." },
  indus: { pspApp: "IndusMobile", sponsorBank: "IndusInd Bank", channelType: "BANK_DIRECT", grievanceHint: "Report via IndusMobile Help -> UPI Dispute." },
  pnb: { pspApp: "PNB One", sponsorBank: "Punjab National Bank", channelType: "BANK_DIRECT", grievanceHint: "Raise on PNB CGMS portal with RRN." },
  barodampay: { pspApp: "bob World", sponsorBank: "Bank of Baroda", channelType: "BANK_DIRECT", grievanceHint: "Log inside bob World -> Dispute Management." },
  cnrb: { pspApp: "Canara ai1", sponsorBank: "Canara Bank", channelType: "BANK_DIRECT", grievanceHint: "Raise via Canara ai1 -> Raise Complaint." },
  idfcbank: { pspApp: "IDFC FIRST Mobile", sponsorBank: "IDFC FIRST Bank", channelType: "BANK_DIRECT", grievanceHint: "Raise via IDFC FIRST app Help -> UPI Payment Issue." },
  federal: { pspApp: "FedMobile", sponsorBank: "Federal Bank", channelType: "BANK_DIRECT", grievanceHint: "Report via Federal Bank UPI grievance support." },
  airtel: { pspApp: "Airtel Thanks", sponsorBank: "Airtel Payments Bank", channelType: "BANK_DIRECT", grievanceHint: "Raise in Airtel Thanks -> Banking -> Transaction Help." },
  jio: { pspApp: "JioPay", sponsorBank: "Jio Payments Bank", channelType: "BANK_DIRECT", grievanceHint: "Report inside JioPay -> Transaction History -> Help." },
};

const IMPERSONATION_PATTERNS: Array<{ re: RegExp; label: string }> = [
  { re: /(refund|cashback|reward|prize|lottery|claim|bonus|gift)/i, label: "Reward / refund lure keyword in handle" },
  { re: /(kyc|verif|suspend|block|expire|update)/i, label: "KYC / account-urgency bait keyword in handle" },
  { re: /(support|helpline|customercare|care|desk|official|admin|npci|rbi)/i, label: "Potential customer-care or regulator impersonation keyword" },
];

export function listKnownHandlesCount(): number {
  return Object.keys(HANDLE_DIRECTORY).length;
}

/**
 * Extracts and decodes the first valid UPI VPA handle from a raw VPA string,
 * natural-language message, or `upi://pay?pa=...` URI.
 */
export function decodeUpiHandle(input: string): DecodedVpaInfo | null {
  const clean = (input || "").trim();
  if (!clean) return null;

  let candidate = "";
  const paMatch = clean.match(/[?&]pa=([^&\s]+)/i);
  if (paMatch?.[1]) {
    try {
      candidate = decodeURIComponent(paMatch[1]).trim();
    } catch {
      candidate = paMatch[1].trim();
    }
  } else {
    const vpaMatch = clean.match(/\b([a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9.-]{2,32})\b/);
    if (vpaMatch?.[1]) {
      candidate = vpaMatch[1].trim();
    }
  }

  if (!candidate || !candidate.includes("@")) return null;

  const atIdx = candidate.indexOf("@");
  const localPart = candidate.slice(0, atIdx).toLowerCase();
  const handle = candidate.slice(atIdx + 1).toLowerCase();
  if (!localPart || !handle || handle.includes(".")) {
    // Reject regular email addresses like user@gmail.com
    return null;
  }

  const meta = HANDLE_DIRECTORY[handle];
  const impersonationFlags = IMPERSONATION_PATTERNS.filter((p) => p.re.test(localPart)).map(
    (p) => p.label
  );

  return {
    vpa: `${localPart}@${handle}`,
    localPart,
    handle,
    pspApp: meta ? meta.pspApp : "Other NPCI-Registered PSP",
    sponsorBank: meta ? meta.sponsorBank : `Handle @${handle} (check in PSP app before paying)`,
    channelType: meta ? meta.channelType : "UNMAPPED_HANDLE",
    knownHandle: Boolean(meta),
    impersonationFlags,
    grievanceHint: meta
      ? meta.grievanceHint
      : `Confirm the payee legal name inside your UPI app before authorizing payment; report disputes via your issuing PSP with the 12-digit RRN.`,
    executionMode: "ADVISORY_ONLY",
  };
}
