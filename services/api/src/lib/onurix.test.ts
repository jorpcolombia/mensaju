import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { checkSmsCode, OnurixError, sendSms, sendSmsCode } from "./onurix.js";

const fetchMock = vi.fn();

function answer(status: number, body: object) {
  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(body), { status }));
}

function sent(): { url: string; fields: Record<string, string> } {
  const [url, init] = fetchMock.mock.calls.at(-1) as [string, RequestInit];
  return { url, fields: Object.fromEntries(new URLSearchParams(init.body as URLSearchParams)) };
}

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("ONURIX_CLIENT_ID", "1234");
  vi.stubEnv("ONURIX_KEY", "test-key");
  vi.stubEnv("ONURIX_APP_NAME", "Mensaju");
});

afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("Onurix", () => {
  it("asks Onurix for a code, with the number without +", async () => {
    answer(200, { id: "1", status: "1", minutes_to_expire: 10, data: [] });
    await sendSmsCode("+573001112233");
    expect(sent()).toEqual({
      url: "https://www.onurix.com/api/v1/sms/2fa/send",
      fields: { client: "1234", key: "test-key", phone: "573001112233", "app-name": "Mensaju" },
    });
  });

  it("accepts a right code and turns down a wrong or expired one", async () => {
    answer(200, { status: "1" });
    expect(await checkSmsCode("+573001112233", "123456")).toBe(true);
    expect(sent().fields).toMatchObject({ phone: "573001112233", "app-name": "Mensaju", code: "123456" });

    answer(400, { error: 1020, msg: "El codigo ingresado es incorrecto" });
    expect(await checkSmsCode("+573001112233", "000000")).toBe(false);
    answer(400, { error: 1022, msg: "Codigo Expirado" });
    expect(await checkSmsCode("+573001112233", "123456")).toBe(false);
  });

  it("fails, instead of turning the code down, when the account is the problem", async () => {
    answer(400, { error: 1005, msg: "IP no aprobada" });
    await expect(checkSmsCode("+573001112233", "123456")).rejects.toBeInstanceOf(OnurixError);
    answer(400, { error: 1008, msg: "Creditos insuficientes" });
    await expect(sendSmsCode("+573001112233")).rejects.toThrow(/1008/);
  });

  it("sends a plain SMS as transactional", async () => {
    answer(200, { id: "1", status: 1, data: {} });
    await sendSms("+573001112233", "Hola");
    expect(sent()).toEqual({
      url: "https://www.onurix.com/api/v1/sms/send",
      fields: { client: "1234", key: "test-key", phone: "573001112233", sms: "Hola", "is-transactional": "1" },
    });
  });
});
