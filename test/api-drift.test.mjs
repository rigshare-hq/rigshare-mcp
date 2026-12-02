// API drift checks (2026-12-01 sync with the agent API on main).
//
// The agent API answers refusals with a stable machine `code` an agent should
// branch on (payments_paused, AI_CONSENT_REQUIRED, node_offline, ...). Every
// tool must show it, and the ones whose meaning is fixed get a short hint.
// Run: `node test/api-drift.test.mjs` (after `npx tsc`).

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";

process.env.RIGSHARE_API_KEY = "test-key-123";
const { server } = await import("../dist/index.js");

let failures = 0;
function check(label, cond) {
  if (cond) console.log(`  PASS  ${label}`);
  else {
    console.error(`  FAIL  ${label}`);
    failures++;
  }
}
function mockFetch(jsonBody, { ok = true, status = 200 } = {}) {
  globalThis.fetch = async () => ({ ok, status, json: async () => jsonBody, text: async () => JSON.stringify(jsonBody) });
}
const textOf = (res) => (res.content || []).map((c) => c.text).join("\n");

const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
const client = new Client({ name: "drift-test", version: "1.0.0" });
await server.connect(serverTransport);
await client.connect(clientTransport);

const BID = "11111111-1111-4111-8111-111111111111";

console.log("\n[1] payments_paused on cancel:");
mockFetch({ error: "Payments are paused.", code: "payments_paused" }, { ok: false, status: 400 });
const cancelPaused = await client.callTool({ name: "rigshare_cancel_booking", arguments: { booking_id: BID } });
check("cancel: shows (code: payments_paused)", cancelPaused.isError === true && textOf(cancelPaused).includes("(code: payments_paused)"));
check(
  "cancel: says the cancellation was not made and is settled after payments resume",
  /cancellation was not made/i.test(textOf(cancelPaused)) && /after RIGShare payments resume/i.test(textOf(cancelPaused)),
);

console.log("\n[2] other cancel codes are shown:");
mockFetch({ error: "Another change is in progress.", code: "refund_slot_taken" }, { ok: false, status: 409 });
const slot = await client.callTool({ name: "rigshare_cancel_booking", arguments: { booking_id: BID } });
check("cancel: shows (code: refund_slot_taken)", textOf(slot).includes("(code: refund_slot_taken)"));
check("cancel: no pause hint on another code", !/payments resume/i.test(textOf(slot)));

console.log("\n[3] start_session shows the server code:");
mockFetch({ error: "The machine is offline.", code: "node_offline", nodeOffline: true }, { ok: false, status: 409 });
const start = await client.callTool({ name: "rigshare_start_session", arguments: { booking_id: BID } });
check("start_session: shows (code: node_offline)", start.isError === true && textOf(start).includes("(code: node_offline)"));

console.log("\n[4] the read tools show the server code:");
for (const [name, args] of [
  ["rigshare_get_booking", { booking_id: BID }],
  ["rigshare_get_session", { session_id: BID }],
  ["rigshare_get_session_usage", { booking_id: BID }],
  ["rigshare_list_my_bookings", {}],
  ["rigshare_list_my_sessions", {}],
]) {
  mockFetch({ error: "Your API key is locked.", code: "account_locked" }, { ok: false, status: 403 });
  const r = await client.callTool({ name, arguments: args });
  check(`${name}: shows (code: account_locked)`, r.isError === true && textOf(r).includes("(code: account_locked)"));
}

console.log("\n[5] save_draft_listing shows the server code:");
mockFetch({ error: "Your account is locked.", code: "ACCOUNT_LOCKED" }, { ok: false, status: 403 });
const draft = await client.callTool({
  name: "rigshare_save_draft_listing",
  arguments: { draft_session_id: BID, title: "H100 server" },
});
check("save_draft: shows (code: ACCOUNT_LOCKED)", draft.isError === true && textOf(draft).includes("(code: ACCOUNT_LOCKED)"));

console.log("\n[6] publish hints for codes the API returns today:");
const publish = async (code, error) => {
  mockFetch({ error, code }, { ok: false, status: 400 });
  return textOf(await client.callTool({ name: "rigshare_publish_listing", arguments: { draft_id: BID } }));
};
const consent = await publish("AI_CONSENT_REQUIRED", "Photos can't be added without the photo check.");
check("publish AI_CONSENT_REQUIRED: code shown", consent.includes("[AI_CONSENT_REQUIRED]"));
check(
  "publish AI_CONSENT_REQUIRED: says no photo was sent and the owner must allow the photo check in the app",
  /no photo was sent/i.test(consent) && /photo check/i.test(consent) && /RIGShare app/.test(consent),
);
const terms = await publish("owner_terms_required", "Accept the updated owner terms.");
check("publish owner_terms_required: hint names the updated owner terms", /updated owner terms/i.test(terms) && /RIGShare app/.test(terms));
const own = await publish("OWNERSHIP_NOT_ATTESTED", "Confirm you own or are authorized to rent this equipment.");
check("publish OWNERSHIP_NOT_ATTESTED: hint names ownership_ack", own.includes("ownership_ack"));
const unknown = await publish("SOMETHING_NEW", "A new refusal.");
check("publish unknown code: still shown, no invented hint", unknown.includes("[SOMETHING_NEW]") && unknown.trim().endsWith("[SOMETHING_NEW]"));

await client.close();
await server.close();
console.log(`\n${failures === 0 ? "ALL CHECKS PASSED" : failures + " CHECK(S) FAILED"}`);
process.exit(failures === 0 ? 0 : 1);
