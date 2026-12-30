import { describe, it, expect } from "vitest";
import { buildOmbudsmanPacketFiles, buildZipArchive, crc32 } from "../lib/zipExport";
import { analyzeDisputeLocally } from "../lib/disputeAnalyzer";

describe("Ombudsman ZIP Packet Builder", () => {
  it("computes standard CRC32 and produces a valid STORE ZIP archive", () => {
    const helloCrc = crc32(new TextEncoder().encode("hello"));
    expect(helloCrc).toBe(0x3610a686);

    const analysis = analyzeDisputeLocally("Transferred ₹5,000 via UPI, debited but not credited.");
    const files = buildOmbudsmanPacketFiles({
      draft: analysis.complaintDraft,
      checked: { 0: true },
      rawPrompt: "Issue PIN 123456 OTP 654321",
      userProfile: {
        fullName: "Aditya K",
        upiVpa: "aditya@okicici",
        primaryBank: "HDFC Bank",
        preferredPsp: "Google Pay",
        phoneLast4: "4321",
        preferredLanguage: "en",
        twoFactorEnabled: false,
      },
      txnDate: "2026-12-20",
      categoryCode: "FAILED_TRANSACTION",
    });

    expect(files.map((f) => f.name)).toEqual([
      "01_Formal_Complaint_Letter.txt",
      "02_Evidence_Checklist.txt",
      "03_RBI_TAT_Compensation_Estimate.json",
      "04_Complainant_Safe_Profile.json",
    ]);

    // Sensitive tokens must be redacted before packaging
    const tatJson = String(files[2].content);
    expect(tatJson).not.toContain("123456");
    expect(tatJson).not.toContain("654321");

    const zip = buildZipArchive(files);
    // Local file header magic PK\x03\x04 at offset 0
    expect(zip[0]).toBe(0x50);
    expect(zip[1]).toBe(0x4b);
    expect(zip[2]).toBe(0x03);
    expect(zip[3]).toBe(0x04);

    // End of central directory magic PK\x05\x06 at zip.length - 22
    const eocdOffset = zip.length - 22;
    expect(zip[eocdOffset]).toBe(0x50);
    expect(zip[eocdOffset + 1]).toBe(0x4b);
    expect(zip[eocdOffset + 2]).toBe(0x05);
    expect(zip[eocdOffset + 3]).toBe(0x06);
  });
});
