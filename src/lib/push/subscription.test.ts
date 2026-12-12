import { describe, expect, it } from "vitest";
import { parseSubscription, urlBase64ToUint8Array } from "./subscription";

const good = {
  endpoint: "https://fcm.googleapis.com/fcm/send/abc123def456ghi789",
  keys: { p256dh: "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u", auth: "tBHItJI5svbpez7KI4CCXg" },
};

describe("parseSubscription", () => {
  it("acepta la suscripción que arma el navegador", () => {
    expect(parseSubscription(good)).toEqual({ endpoint: good.endpoint, p256dh: good.keys.p256dh, auth: good.keys.auth });
  });

  it("rechaza lo que no tiene la forma", () => {
    for (const bad of [
      null,
      "x",
      {},
      { ...good, endpoint: "http://fcm.googleapis.com/fcm/send/abc123def456ghi789" },
      { ...good, endpoint: "no-es-url-pero-es-largo-largo" },
      { ...good, endpoint: `https://x.com/${"a".repeat(1000)}` },
      { ...good, keys: { ...good.keys, auth: "con espacios y ¡símbolos!" } },
      { ...good, keys: { p256dh: good.keys.p256dh } },
      { endpoint: good.endpoint },
    ]) {
      expect(parseSubscription(bad)).toBeNull();
    }
  });
});

describe("urlBase64ToUint8Array", () => {
  it("convierte base64url a bytes (con y sin relleno)", () => {
    expect(Array.from(urlBase64ToUint8Array("AQID"))).toEqual([1, 2, 3]);
    expect(Array.from(urlBase64ToUint8Array("-_8"))).toEqual([251, 255]);
  });
});
