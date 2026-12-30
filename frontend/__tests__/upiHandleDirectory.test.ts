import { describe, it, expect } from "vitest";
import { decodeUpiHandle, listKnownHandlesCount } from "../lib/upiHandleDirectory";

describe("UPI VPA Handle Directory", () => {
  it("decodes NPCI UPI VPA handles, sponsor banks, and impersonation flags safely", () => {
    expect(listKnownHandlesCount()).toBeGreaterThanOrEqual(25);

    const gpay = decodeUpiHandle("upi://pay?pa=quickstore@okaxis&pn=QuickStore&am=500");
    expect(gpay?.vpa).toBe("quickstore@okaxis");
    expect(gpay?.pspApp).toBe("Google Pay");
    expect(gpay?.sponsorBank).toBe("Axis Bank");
    expect(gpay?.executionMode).toBe("ADVISORY_ONLY");
    expect(gpay?.impersonationFlags.length).toBe(0);

    const phish = decodeUpiHandle("Send to refund.kyc99@ybl now");
    expect(phish?.pspApp).toBe("PhonePe");
    expect(phish?.sponsorBank).toBe("Yes Bank");
    expect(phish?.impersonationFlags.length).toBeGreaterThan(0);

    expect(decodeUpiHandle("hello@gmail.com")).toBeNull();
  });
});
