export type BankGrievanceEntry = {
  id: string;
  name: string;
  shortName: string;
  officialDomain: string;
  grievancePortal: string;
  upiChannelTip: string;
};

export type PspChannelEntry = {
  name: string;
  inAppPath: string;
  officialHelpUrl: string;
};

export const NATIONAL_ESCALATION_CHANNELS = [
  {
    name: "RBI Integrated Ombudsman (CMS)",
    detail: "Escalate if your bank does not resolve within 30 days or gives an unsatisfactory reply.",
    url: "https://cms.rbi.org.in",
    helpline: "14448 (Toll-Free)",
  },
  {
    name: "NPCI UPI Dispute Portal",
    detail: "Official NPCI BHIM / UPI transaction complaint & status grievance guidance.",
    url: "https://www.npci.org.in/what-we-do/upi/dispute-redressal-mechanism",
    helpline: "Use 12-digit RRN",
  },
  {
    name: "National Cyber Crime Helpline",
    detail: "Report unauthorized or fraudulent UPI debits immediately.",
    url: "https://cybercrime.gov.in",
    helpline: "1930 (24x7)",
  },
];

export const BANK_GRIEVANCE_DIRECTORY: BankGrievanceEntry[] = [
  {
    id: "sbi",
    name: "State Bank of India (SBI)",
    shortName: "SBI",
    officialDomain: "sbi.co.in",
    grievancePortal: "https://crcf.sbi.co.in",
    upiChannelTip: "Log under Digital Payments -> UPI -> Debit without credit using your 12-digit RRN.",
  },
  {
    id: "hdfc",
    name: "HDFC Bank",
    shortName: "HDFC",
    officialDomain: "hdfcbank.com",
    grievancePortal: "https://www.hdfcbank.com/personal/need-help/grievance-redressal",
    upiChannelTip: "Use HDFC NetBanking / Eva Grievance -> UPI Dispute with RRN & transaction date.",
  },
  {
    id: "icici",
    name: "ICICI Bank",
    shortName: "ICICI",
    officialDomain: "icicibank.com",
    grievancePortal: "https://www.icicibank.com/complaints/complaints",
    upiChannelTip: "Raise an SR in iMobile Pay -> Track Service Requests or via official complaints portal.",
  },
  {
    id: "axis",
    name: "Axis Bank",
    shortName: "Axis",
    officialDomain: "axisbank.com",
    grievancePortal: "https://www.axisbank.com/support",
    upiChannelTip: "Submit under UPI Transaction Failure / Nodal Officer escalation with RRN.",
  },
  {
    id: "kotak",
    name: "Kotak Mahindra Bank",
    shortName: "Kotak",
    officialDomain: "kotak.com",
    grievancePortal: "https://www.kotak.com/en/customer-service/grievance-redressal.html",
    upiChannelTip: "File inside Kotak Mobile Banking Help -> UPI Disputes before escalating to Nodal desk.",
  },
  {
    id: "pnb",
    name: "Punjab National Bank",
    shortName: "PNB",
    officialDomain: "pnbindia.in",
    grievancePortal: "https://www.pnbindia.in/grievance-redressal.html",
    upiChannelTip: "Use PNB CGMS portal under UPI / BHIM transaction grievance with UTR/RRN.",
  },
  {
    id: "bob",
    name: "Bank of Baroda",
    shortName: "BoB",
    officialDomain: "bankofbaroda.in",
    grievancePortal: "https://www.bankofbaroda.in/grievance-redressal",
    upiChannelTip: "Raise via bob World -> Dispute Management or official grievance portal.",
  },
  {
    id: "union",
    name: "Union Bank of India",
    shortName: "Union Bank",
    officialDomain: "unionbankofindia.co.in",
    grievancePortal: "https://www.unionbankofindia.co.in/english/grievance-redressal.aspx",
    upiChannelTip: "Select UPI / Digital Transaction grievance and attach statement screenshot.",
  },
  {
    id: "canara",
    name: "Canara Bank",
    shortName: "Canara",
    officialDomain: "canarabank.com",
    grievancePortal: "https://canarabank.com/grievance-redressal",
    upiChannelTip: "Log via Canara ai1 -> Raise Complaint or official CPGRAMS/Bank portal.",
  },
  {
    id: "indusind",
    name: "IndusInd Bank",
    shortName: "IndusInd",
    officialDomain: "indusind.com",
    grievancePortal: "https://www.indusind.com/in/en/personal/grievance-redressal.html",
    upiChannelTip: "File via IndusMobile Help & Support -> UPI Dispute with 12-digit RRN.",
  },
  {
    id: "yes",
    name: "Yes Bank",
    shortName: "Yes Bank",
    officialDomain: "yesbank.in",
    grievancePortal: "https://www.yesbank.in/customer-care/grievance-redressal",
    upiChannelTip: "Raise via IRIS by Yes Bank -> Transaction History -> Report Issue.",
  },
];

export const PSP_CHANNELS: PspChannelEntry[] = [
  {
    name: "Google Pay",
    inAppPath: "Transaction History -> Select Payment -> Having issues? -> Dispute / Payment issue",
    officialHelpUrl: "https://support.google.com/pay/india",
  },
  {
    name: "PhonePe",
    inAppPath: "History -> Select Transaction -> Contact PhonePe Support",
    officialHelpUrl: "https://www.phonepe.com/contact-us/",
  },
  {
    name: "Paytm",
    inAppPath: "Balance & History -> Select Payment -> Need Help? -> Raise Ticket",
    officialHelpUrl: "https://paytm.com/care/ticket",
  },
  {
    name: "BHIM UPI",
    inAppPath: "Transactions -> Select UPI ID -> Raise Complaint (NPCI direct)",
    officialHelpUrl: "https://www.bhimupi.org.in",
  },
  {
    name: "Amazon Pay",
    inAppPath: "Amazon Pay -> Transactions -> Select Order/UPI -> Customer Service",
    officialHelpUrl: "https://www.amazon.in/gp/help/customer/display.html",
  },
];

export function findBankDirectoryEntry(bankName?: string): BankGrievanceEntry | null {
  if (!bankName || !bankName.trim()) return null;
  const q = bankName.trim().toLowerCase();
  return (
    BANK_GRIEVANCE_DIRECTORY.find(
      (b) =>
        b.name.toLowerCase() === q ||
        b.shortName.toLowerCase() === q ||
        b.name.toLowerCase().includes(q) ||
        q.includes(b.shortName.toLowerCase())
    ) || null
  );
}

export function findPspChannel(pspName?: string): PspChannelEntry | null {
  if (!pspName || !pspName.trim()) return null;
  const q = pspName.trim().toLowerCase();
  return PSP_CHANNELS.find((p) => p.name.toLowerCase() === q || p.name.toLowerCase().includes(q)) || null;
}
