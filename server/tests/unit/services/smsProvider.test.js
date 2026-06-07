import { afterEach, describe, expect, it, vi } from "vitest";

const originalEnv = { ...process.env };
const originalFetch = global.fetch;

async function loadSmsProvider(env) {
  Object.assign(process.env, env);
  vi.resetModules();
  return await import("../../../services/sms/smsProvider.js");
}

describe("smsProvider", () => {
  afterEach(() => {
    for (const key of Object.keys(process.env)) {
      if (!(key in originalEnv)) {
        delete process.env[key];
      }
    }
    Object.assign(process.env, originalEnv);
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("returns dev mock when Twilio is not configured", async () => {
    const { sendSmsOtp } = await loadSmsProvider({
      NODE_ENV: "development",
      TWILIO_ACCOUNT_SID: "",
      TWILIO_AUTH_TOKEN: "",
      TWILIO_PHONE_NUMBER: "",
    });

    const result = await sendSmsOtp({ to: "+15551234567", otp: "123456" });

    expect(result.success).toBe(true);
    expect(result.sid).toMatch(/^dev_mock_/);
  });

  it("throws in production when Twilio is missing", async () => {
    const { sendSmsOtp } = await loadSmsProvider({
      NODE_ENV: "production",
      TWILIO_ACCOUNT_SID: "",
      TWILIO_AUTH_TOKEN: "",
      TWILIO_PHONE_NUMBER: "",
    });

    await expect(sendSmsOtp({ to: "+15551234567", otp: "123456" }))
      .rejects
      .toThrow("SMS provider not configured");
  });

  it("sends SMS via Twilio when configured", async () => {
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue({ sid: "SM123" }),
    });

    const { sendSmsOtp } = await loadSmsProvider({
      NODE_ENV: "production",
      TWILIO_ACCOUNT_SID: "AC1234567890",
      TWILIO_AUTH_TOKEN: "auth-token-123456",
      TWILIO_PHONE_NUMBER: "+15551234567",
    });

    const result = await sendSmsOtp({ to: "+15557654321", otp: "789012" });

    expect(result).toEqual({ success: true, sid: "SM123" });
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });
});
