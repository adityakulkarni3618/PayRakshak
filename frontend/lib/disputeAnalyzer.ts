import { parseUpiSms } from "./smsParser";

export type RiskLevel = "LOW" | "MEDIUM" | "HIGH";

export type RiskFactor = {
  code: string;
  label: string;
  severity: "INFO" | "WARNING" | "HIGH";
  detail: string;
};

export type StructuredComplaintDraft = {
  subject: string;
  transactionDetails: string;
  problemDescription: string;
  expectedResolution: string;
  evidenceChecklist: string[];
};

export type DisputeAnalysisResult = {
  complaintCategory: string;
  categoryCode: string;
  transactionAmount: string;
  problemSummary: string;
  informationRequired: string[];
  complaintPriority: RiskLevel;
  priorityReason: string;
  classificationReasoning: string;
  transactionStatus: string;
  riskLevel: RiskLevel;
  riskScore: number;
  riskFactors: RiskFactor[];
  suggestedAction: string;
  complaintDraft: StructuredComplaintDraft;
  generatedComplaint: string;
  nextSteps: string[];
  extracted: {
    amount?: string;
    ref?: string;
    counterparty?: string;
  };
  hybridPipeline: {
    mlClassifier: string;
    consistencyEngine: string;
    generativeReasoner: string;
    resolutionEngine: string;
    humanDecision: string;
  };
  executionMode: "ADVISORY_ONLY";
  engine: "GEMINI_FLASH" | "GROQ_LLAMA" | "RULE_BASED_ADVISORY";
  engineLabel: string;
  advisoryNotice: string;
};

/**
 * Strip accidental UPI PIN / OTP digits before storing or forwarding text.
 */
export function redactSensitiveTokens(text: string): string {
  return text
    .replace(/\b(upi\s*pin|mpin|pin|otp|cvv)\s*[:=-]?\s*\d{4,8}\b/gi, "$1 [REDACTED]")
    .trim();
}

function extractAmountFallback(text: string): string | undefined {
  const m = text.match(/(?:Rs\.?|INR|₹)\s*([\d,]+(?:\.\d{1,2})?)/i);
  return m ? m[1].replace(/,/g, "") : undefined;
}

export function formatComplaintText(d: StructuredComplaintDraft): string {
  return (
    `Subject: ${d.subject}\n\n` +
    `Transaction Details:\n${d.transactionDetails}\n\n` +
    `Problem Description:\n${d.problemDescription}\n\n` +
    `Expected Resolution:\n${d.expectedResolution}\n\n` +
    `Supporting Evidence Checklist:\n` +
    d.evidenceChecklist.map((item) => `- [ ] ${item}`).join("\n")
  );
}

export function analyzeDisputeLocally(
  rawText: string,
  overrides?: { amount?: string; counterparty?: string; ref?: string }
): DisputeAnalysisResult {
  const cleanText = redactSensitiveTokens(rawText);
  const lower = cleanText.toLowerCase();
  const smsParsed = parseUpiSms(cleanText);

  const amount = overrides?.amount || smsParsed?.amount || extractAmountFallback(cleanText);
  const ref = overrides?.ref || smsParsed?.ref;
  const counterparty = overrides?.counterparty || smsParsed?.counterparty;

  const amountNum = amount ? Number(amount) : 0;
  const transactionAmount = amount
    ? `₹${Number(amount).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`
    : "Not specified";
  const amountDisplay = amount ? transactionAmount : "the disputed amount";

  let categoryCode = "FAILED_TRANSACTION";
  let complaintCategory = "Failed Transaction";
  let problemSummary = "Amount debited, receiver not credited";
  let informationRequired = [
    ...(ref ? [] : ["UPI reference number (12-digit RRN/UTR)"]),
    "Transaction date & time",
    "PSP app status screenshot (Google Pay / PhonePe / Paytm)",
  ];
  let transactionStatus = "Requires verification";
  let riskLevel: RiskLevel = "MEDIUM";
  let complaintPriority: RiskLevel = "MEDIUM";
  let priorityReason = "Based on available transaction details & missing RRN verification";
  let classificationReasoning =
    "The complaint indicates funds were debited from the sender account while the receiver/merchant did not receive credit, matching standard UPI failed-debit reversal patterns.";
  let riskScore = 48;
  let suggestedAction = "Verify transaction status with the payment provider";
  let expectedResolution =
    "Verify NPCI/switch settlement status and initiate automatic bank reversal or credit confirmation within RBI T+1 / 48-hour guidelines.";
  let evidenceChecklist = [
    "UPI transaction screenshot showing debited status & timestamp",
    "12-digit UPI Reference Number (RRN / UTR)",
    "Bank account SMS debit alert or passbook statement line",
  ];
  let nextSteps: string[] = [];
  const riskFactors: RiskFactor[] = [];

  if (/unauthori[sz]ed|fraud|scam|phish|unknown|didn't make|did not make|hacked|collect request|stolen/i.test(lower)) {
    categoryCode = "UNAUTHORIZED_TRANSACTION";
    complaintCategory = "Unauthorized Transaction";
    problemSummary = "Unrecognized or unauthorized UPI debit reported";
    informationRequired = [
      ...(ref ? [] : ["UPI reference number (RRN/UTR)"]),
      "Exact time of unauthorized debit",
      "Beneficiary VPA shown in bank SMS",
    ];
    transactionStatus = "Requires immediate verification & freeze review";
    riskLevel = "HIGH";
    complaintPriority = "HIGH";
    priorityReason = "High priority: customer alleges an unauthorized debit requiring urgent human review";
    classificationReasoning =
      "Keywords indicate the account holder did not authorize the transfer. Treated as an unverified allegation requiring immediate human escalation.";
    riskScore = 88;
    suggestedAction = "Report unauthorized debit to your bank immediately and escalate for human fraud review";
    expectedResolution =
      "Immediate dispute logging under unauthorized electronic transaction guidelines, VPA investigation, and provisional assessment by bank security team.";
    evidenceChecklist = [
      "Bank SMS / email alert with RRN and beneficiary VPA",
      "Bank statement PDF highlighting the disputed debit",
      "Cybercrime portal acknowledgement (1930 / cybercrime.gov.in) if applicable",
    ];
    riskFactors.push({
      code: "UNAUTHORIZED_CLAIM",
      label: "Unauthorized Debit Allegation",
      severity: "HIGH",
      detail: "Customer states payment was not authorized; requires urgent human investigator review.",
    });
    nextSteps = [
      "Contact your issuing bank's 24x7 UPI fraud helpline and block compromised UPI IDs or cards if needed.",
      "Do not share any OTP, UPI PIN, or remote-access links with anyone claiming to issue a refund.",
      "Preserve the transaction RRN/UTR and bank SMS screenshot, then file on NPCI UPI Dispute & Cybercrime helpline (1930).",
      "Submit the structured complaint draft to your bank's grievance desk for human verification.",
    ];
  } else if (/twice|duplicate|double|two times|2 times|charged again/i.test(lower)) {
    categoryCode = "DUPLICATE_PAYMENT";
    complaintCategory = "Duplicate Payment";
    problemSummary = "Single purchase debited twice via UPI";
    informationRequired = [
      ...(ref ? [] : ["Both UPI reference numbers (RRN 1 & RRN 2)"]),
      "Transaction date & timestamps",
      "Merchant receipt / invoice showing single payment due",
    ];
    transactionStatus = "Requires settlement & duplicate RRN check";
    riskLevel = "MEDIUM";
    complaintPriority = amountNum >= 5000 ? "HIGH" : "MEDIUM";
    priorityReason = "Multiple debits reported for one order; RRN comparison needed";
    classificationReasoning =
      "Description explicitly references repeated/duplicate debit for a single intended transaction.";
    riskScore = 62;
    suggestedAction = "Compare external RRN references and verify merchant settlement logs with the bank";
    expectedResolution =
      "Reconcile both RRN entries against merchant settlement and refund the duplicate debit amount to the source bank account.";
    evidenceChecklist = [
      "Bank statement showing two debits of the same amount",
      "Both 12-digit UPI Reference Numbers (RRN 1 and RRN 2)",
      "Merchant bill / invoice confirming only one purchase",
    ];
    riskFactors.push({
      code: "DUPLICATE_DEBIT_PATTERN",
      label: "Potential Duplicate Debit",
      severity: "WARNING",
      detail: "Multiple debits reported for a single purchase; compare RRN timestamps and settlement IDs.",
    });
    nextSteps = [
      "Check your bank statement for two distinct UPI Reference (RRN) numbers with the same amount and merchant.",
      "Confirm with the merchant whether both settlements were captured or if one failed at the switch.",
      "Submit both RRNs to your bank's UPI dispute portal requesting duplicate charge reversal verification.",
      "Escalate to RBI Banking Ombudsman if unresolved beyond T+5 working days.",
    ];
  } else if (/refund|return|cancelled|canceled|reversed.*not|not.*refund/i.test(lower)) {
    categoryCode = "REFUND_DELAY";
    complaintCategory = "Refund Delay";
    problemSummary = "Cancelled order or promised refund not yet credited";
    informationRequired = [
      "Merchant refund reference / credit note ID",
      ...(ref ? [] : ["Original UPI transaction RRN"]),
      "Order cancellation confirmation date",
    ];
    transactionStatus = "Requires refund settlement tracking";
    riskLevel = "LOW";
    complaintPriority = amountNum >= 5000 ? "MEDIUM" : "LOW";
    priorityReason = "Standard inter-bank refund clearing window verification";
    classificationReasoning =
      "Complaint describes a delayed credit following cancellation or merchant refund initiation.";
    riskScore = 34;
    suggestedAction = "Verify merchant refund reference number and track bank settlement cycle";
    expectedResolution =
      "Confirm refund ARN/RRN settlement status and post the pending credit to the source account.";
    evidenceChecklist = [
      "Merchant cancellation / refund initiation confirmation email or screenshot",
      "Original UPI RRN and payment receipt",
      "Recent bank statement showing refund not yet credited",
    ];
    riskFactors.push({
      code: "REFUND_WINDOW_PENDING",
      label: "Settlement Window Pending",
      severity: "INFO",
      detail: "Merchant refunds typically settle within 3–5 working days depending on switch clearing.",
    });
    nextSteps = [
      "Obtain the merchant's refund initiation ID or credit adjustment reference.",
      "Allow standard T+3 to T+5 banking business days for inter-bank settlement.",
      "Share the refund reference with your PSP app / bank if the credit has not posted after T+5 days.",
    ];
  } else if (/not delivered|non-delivery|never received|item not|order.*not|merchant.*not/i.test(lower) && !/receiver.*not.*receive|hasn't received|has not received|didn't receive|did not receive|money.*not received|amount.*not received/i.test(lower)) {
    categoryCode = "MERCHANT_NON_DELIVERY";
    complaintCategory = "Merchant Non-Delivery";
    problemSummary = "UPI payment completed, goods or services not delivered";
    informationRequired = [
      "Merchant Order ID / Invoice",
      ...(ref ? [] : ["UPI reference number (RRN)"]),
      "Communication with merchant support",
    ];
    transactionStatus = "Requires merchant fulfillment proof";
    riskLevel = "MEDIUM";
    complaintPriority = "MEDIUM";
    priorityReason = "Merchant fulfillment proof required prior to dispute escalation";
    classificationReasoning =
      "Payment appears settled to merchant, but goods or service fulfillment is disputed.";
    riskScore = 55;
    suggestedAction = "Request delivery or cancellation proof from merchant before escalating chargeback";
    expectedResolution =
      "Obtain verified delivery/service fulfillment or process full merchant refund back to source UPI account.";
    evidenceChecklist = [
      "Order confirmation & invoice screenshot",
      "Chat/email records with merchant support",
      "UPI transaction receipt with 12-digit RRN",
    ];
    riskFactors.push({
      code: "FULFILLMENT_DISPUTE",
      label: "Merchant Fulfillment Unverified",
      severity: "WARNING",
      detail: "Payment completed at UPI layer, but merchant goods or service delivery is disputed.",
    });
    nextSteps = [
      "Collect order ID, invoice screenshot, and merchant support ticket or cancellation confirmation.",
      "Raise a merchant dispute within your UPI app using the transaction RRN.",
      "Export the official Dispute Dossier if the merchant fails to respond within 48 hours.",
    ];
  } else if (/wrong amount|incorrect amount|overcharged|extra amount/i.test(lower)) {
    categoryCode = "INCORRECT_AMOUNT";
    complaintCategory = "Incorrect Amount";
    problemSummary = "Debited UPI amount differs from expected invoice";
    informationRequired = [
      "Merchant bill/invoice showing expected amount",
      ...(ref ? [] : ["UPI reference number (RRN)"]),
    ];
    transactionStatus = "Requires invoice vs debit reconciliation";
    riskLevel = "MEDIUM";
    complaintPriority = "MEDIUM";
    priorityReason = "Amount mismatch requires invoice comparison";
    classificationReasoning = "Complaint indicates a discrepancy between billed amount and debited UPI amount.";
    riskScore = 52;
    suggestedAction = "Compare merchant invoice total against bank ledger debit entry";
    expectedResolution = "Reconcile invoice vs debited total and refund any verified excess charge.";
    evidenceChecklist = [
      "Original merchant bill/receipt",
      "UPI debit screenshot showing debited amount & RRN",
    ];
    riskFactors.push({
      code: "AMOUNT_MISMATCH",
      label: "Amount Reconciliation Needed",
      severity: "WARNING",
      detail: "Claimed payable amount differs from debited UPI ledger amount.",
    });
    nextSteps = [
      "Attach the original merchant bill/receipt showing the agreed amount.",
      "Request partial adjustment or clarification from the merchant and acquiring bank.",
    ];
  } else if (/pending|processing|stuck/i.test(lower) && !/deducted|debited/i.test(lower)) {
    categoryCode = "PENDING_TRANSACTION";
    complaintCategory = "Pending Transaction";
    problemSummary = "UPI transfer stuck in pending state awaiting switch update";
    informationRequired = [
      ...(ref ? [] : ["UPI reference number (RRN)"]),
      "Transaction initiation timestamp",
    ];
    transactionStatus = "Requires NPCI switch status check";
    riskLevel = "LOW";
    complaintPriority = "LOW";
    priorityReason = "Awaiting switch timeout confirmation before initiating retry";
    classificationReasoning = "Transaction is reported as pending without confirmed terminal failure or debit settlement.";
    riskScore = 28;
    suggestedAction = "Wait for switch timeout and verify final status before retrying payment";
    expectedResolution = "Confirm terminal NPCI switch status (Success or Failed/Reversed) without duplicate payment.";
    evidenceChecklist = [
      "Screenshot of Pending status in UPI app",
      "Bank mini-statement check after 30-60 minutes",
    ];
    riskFactors.push({
      code: "SWITCH_PENDING",
      label: "Pending Switch Confirmation",
      severity: "INFO",
      detail: "Avoid initiating a duplicate transfer until the pending UPI request reaches a terminal status.",
    });
    nextSteps = [
      "Do not immediately repeat the transfer while status shows Pending.",
      "Wait 30-60 minutes and refresh your bank passbook and UPI app status.",
      "If debited without receiver credit, raise an NPCI T+1 failed transaction check.",
    ];
  } else {
    // Default: Failed Transaction (matches the ₹5,000 Google Pay / UPI example)
    categoryCode = "FAILED_TRANSACTION";
    complaintCategory = "Failed Transaction";
    problemSummary = "Amount debited, receiver not credited";
    informationRequired = [
      ...(ref ? [] : ["UPI reference number (RRN)"]),
      "Transaction date & time",
      "Beneficiary confirmation / PSP screenshot",
    ];
    transactionStatus = "Requires verification";
    riskLevel = amountNum >= 5000 ? "MEDIUM" : "LOW";
    complaintPriority = amountNum >= 10000 ? "HIGH" : amountNum >= 5000 ? "MEDIUM" : "LOW";
    priorityReason = ref
      ? `Based on ${amountDisplay} value & provided RRN reference`
      : `Based on ${amountDisplay} value & missing RRN evidence`;
    classificationReasoning =
      "Customer reports that the account was debited while the receiver did not receive funds—characteristic of a failed/timed-out UPI switch leg requiring T+1 reversal check.";
    riskScore = amountNum >= 5000 ? 54 : 36;
    suggestedAction = "Verify transaction status with the payment provider";
    expectedResolution =
      "Confirm NPCI switch status; if the transaction failed at the beneficiary bank, credit an automatic reversal within RBI T+1 / 48-hour guidelines.";
    evidenceChecklist = [
      "Screenshot of Google Pay / PhonePe / Paytm transaction status",
      "12-digit UPI Reference Number (RRN / UTR)",
      "Bank SMS debit alert or mini-statement line",
    ];
    riskFactors.push({
      code: "DEBIT_WITHOUT_CREDIT",
      label: "Debit Without Receiver Credit",
      severity: "WARNING",
      detail: "Sender account debited while beneficiary did not receive confirmation; requires switch check.",
    });
    nextSteps = [
      "Verify the final NPCI/UPI switch status in your payment app (avoid repeating the transfer until confirmed).",
      "Wait for the standard NPCI T+1 / 48-hour auto-reversal window if the switch logged the transaction as failed.",
      "If not reversed after T+1 business day, submit the generated complaint with your RRN to your bank's UPI grievance desk.",
      "Escalate to the RBI Integrated Ombudsman (cms.rbi.org.in) if unresolved beyond T+5 days.",
    ];
  }

  if (amountNum >= 5000) {
    riskScore = Math.min(96, riskScore + 12);
    riskFactors.push({
      code: "HIGH_VALUE_TRANSFER",
      label: `High-Value Transfer (${amountDisplay})`,
      severity: amountNum >= 25000 ? "HIGH" : "WARNING",
      detail: "Higher-value UPI transfers warrant priority ledger verification and RRN tracking.",
    });
  }

  if (!ref) {
    riskFactors.push({
      code: "MISSING_RRN_REF",
      label: "RRN / UTR Reference Not Provided",
      severity: "INFO",
      detail: "Adding the 12-digit UPI Reference Number (RRN) speeds up bank switch reconciliation.",
    });
  }

  const refClause = ref ? `UPI Ref/RRN: ${ref}` : "UPI Ref/RRN: [Insert 12-digit RRN]";
  const cpClause = counterparty ? `Beneficiary / VPA: ${counterparty}` : "Beneficiary / VPA: [Insert receiver UPI ID]";

  const complaintDraft: StructuredComplaintDraft = {
    subject: `Dispute Resolution Request – ${complaintCategory} (${amountDisplay})`,
    transactionDetails: `Amount: ${amountDisplay} | ${refClause} | ${cpClause} | Status: ${transactionStatus}`,
    problemDescription:
      `I am reporting a ${complaintCategory.toLowerCase()} involving ${amountDisplay}. ` +
      `Statement of issue: "${cleanText}". ` +
      `Preliminary advisory triage indicates: ${problemSummary}.`,
    expectedResolution,
    evidenceChecklist,
  };

  const generatedComplaint = formatComplaintText(complaintDraft);

  return {
    complaintCategory,
    categoryCode,
    transactionAmount,
    problemSummary,
    informationRequired,
    complaintPriority,
    priorityReason,
    classificationReasoning,
    transactionStatus,
    riskLevel,
    riskScore,
    riskFactors,
    suggestedAction,
    complaintDraft,
    generatedComplaint,
    nextSteps,
    extracted: { amount, ref, counterparty },
    hybridPipeline: {
      mlClassifier: "TF-IDF + Logistic Regression (7 UPI Categories + Abstention)",
      consistencyEngine: "Deterministic Rules (R001–R015)",
      generativeReasoner: "Server-Side Advisory Reasoner",
      resolutionEngine: "NPCI / RBI Advisory Matrix",
      humanDecision: "ADVISORY_ONLY (Human review required)",
    },
    executionMode: "ADVISORY_ONLY",
    engine: "RULE_BASED_ADVISORY",
    engineLabel: "Deterministic Advisory Engine (Local Fallback)",
    advisoryNotice:
      "Advisory only: AI assists with categorization, explanation, and complaint drafting. It never executes refunds or alters transaction status.",
  };
}

const CAT_LABELS_HI: Record<string, string> = {
  FAILED_TRANSACTION: "विफल UPI लेन-देन",
  DUPLICATE_PAYMENT: "दोहरा UPI भुगतान",
  UNAUTHORIZED_TRANSACTION: "अनधिकृत / संदिग्ध लेन-देन",
  INCORRECT_AMOUNT: "गलत राशि डेबिट",
  MERCHANT_NON_DELIVERY: "मर्चेंट द्वारा डिलीवरी न होना",
  REFUND_DELAY: "रिफंड में देरी",
  PENDING_TRANSACTION: "लंबित UPI लेन-देन",
};

const CAT_LABELS_MR: Record<string, string> = {
  FAILED_TRANSACTION: "अयशस्वी UPI व्यवहार",
  DUPLICATE_PAYMENT: "दुहेरी UPI पेमेंट कपात",
  UNAUTHORIZED_TRANSACTION: "अनधिकृत / संशयास्पद व्यवहार",
  INCORRECT_AMOUNT: "चुकीची रक्कम वजा",
  MERCHANT_NON_DELIVERY: "विक्रेत्याकडून वस्तू/सेवा न मिळणे",
  REFUND_DELAY: "परतावा (रिफंड) विलंब",
  PENDING_TRANSACTION: "प्रलंबित UPI व्यवहार",
};

export function localizeDisputeResult(
  res: DisputeAnalysisResult,
  lang?: string
): DisputeAnalysisResult {
  if (lang === "hi") {
    return {
      ...res,
      complaintCategory: CAT_LABELS_HI[res.categoryCode] || res.complaintCategory,
      transactionStatus: "सत्यापन आवश्यक (बैंक/NPCI जांच)",
      suggestedAction: "भुगतान प्रदाता / बैंक के साथ लेन-देन स्थिति की जांच करें",
      problemSummary:
        res.categoryCode === "DUPLICATE_PAYMENT"
          ? "एक ही भुगतान के लिए दो बार राशि कटी"
          : res.categoryCode === "UNAUTHORIZED_TRANSACTION"
          ? "अनधिकृत UPI डेबिट की रिपोर्ट"
          : "खाते से राशि कटी, प्राप्तकर्ता को क्रेडिट नहीं मिली",
      classificationReasoning:
        "आपकी समस्या के विवरण से संकेत मिलता है कि खाते से पैसे कटे हैं लेकिन अंतिम क्रेडिट या निपटान की पुष्टि नहीं हुई है — इसके लिए RRN और NPCI स्विच सत्यापन आवश्यक है।",
      nextSteps: [
        "अपने UPI ऐप में अंतिम स्थिति जांचें (पुष्टि होने तक दोबारा भुगतान न करें)।",
        "यदि स्विच विफल हुआ है तो RBI के T+1 (24–48 घंटे) ऑटो-रिवर्सल समय की प्रतीक्षा करें।",
        "T+1 कार्य दिवस के बाद भी पैसे वापस न आएं तो 12-अंकीय RRN के साथ बैंक शिकायत दर्ज करें।",
        "T+5 दिनों से अधिक विलंब पर RBI लोकपाल (cms.rbi.org.in) में शिकायत बढ़ाएं।",
      ],
      advisoryNotice:
        "केवल सलाह के लिए: AI वर्गीकरण, व्याख्या और शिकायत प्रारूप में मदद करता है। यह स्वतः रिफंड नहीं करता।",
    };
  }
  if (lang === "mr") {
    return {
      ...res,
      complaintCategory: CAT_LABELS_MR[res.categoryCode] || res.complaintCategory,
      transactionStatus: "पडताळणी आवश्यक (बँक/NPCI तपासणी)",
      suggestedAction: "पेमेंट प्रदात्याकडे / बँकेकडे व्यवहाराची स्थिती तपासा",
      problemSummary:
        res.categoryCode === "DUPLICATE_PAYMENT"
          ? "एकाच व्यवहारासाठी दोनदा रक्कम वजा झाली"
          : res.categoryCode === "UNAUTHORIZED_TRANSACTION"
          ? "अनधिकृत UPI डेबिटची तक्रार"
          : "खात्यातून रक्कम वजा झाली, पण समोरच्याला मिळाली नाही",
      classificationReasoning:
        "तुमच्या वर्णनावरून असे दिसते की खात्यातून रक्कम वजा झाली आहे, परंतु अंतिम क्रेडिटची पुष्टी झालेली नाही — यासाठी 12-अंकी RRN आणि NPCI स्विच तपासणी आवश्यक आहे.",
      nextSteps: [
        "तुमच्या UPI अॅपमध्ये अंतिम स्थिती तपासा (पुष्टी होईपर्यंत पुन्हा पेमेंट करू नका).",
        "जर स्विच अयशस्वी झाला असेल तर RBI च्या T+1 (24–48 तास) ऑटो-रिव्हर्सल कालावधीची प्रतीक्षा करा.",
        "T+1 दिवसांनंतरही पैसे परत न आल्यास 12-अंकी RRN सह बँकेत तक्रार नोंदवा.",
        "T+5 दिवसांपेक्षा जास्त विलंब झाल्यास RBI लोकपाल (cms.rbi.org.in) कडे तक्रार करा.",
      ],
      advisoryNotice:
        "फक्त सल्ल्यासाठी: AI वर्गीकरण, स्पष्टीकरण आणि तक्रार मसुद्यात मदत करते. ते स्वतःहून पैसे परत करत नाही.",
    };
  }
  return res;
}
