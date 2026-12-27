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
  "cancel: says the cancellation was not made and is settled after payments for Robotics & AI resume",
  /cancellation was not made/i.test(textOf(cancelPaused)) && /after payments for Robotics & AI resume/i.test(textOf(cancelPaused)),
);

console.log("\n[2] other cancel codes are shown:");
mockFetch({ error: "Another change is in progress.", code: "refund_slot_taken" }, { ok: false, status: 409 });
const slot = await client.callTool({ name: "rigshare_cancel_booking", arguments: { booking_id: BID } });
check("cancel: shows (code: refund_slot_taken)", textOf(slot).includes("(code: refund_slot_taken)"));
check("cancel: no pause hint on another code", !/not made now|AI resume/i.test(textOf(slot)));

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

// ─── 2.4.0: what the agent API does since 2026-12-08 ───
const { tools } = await client.listTools();
const about = (name) => tools.find((t) => t.name === name).description;

console.log("\n[7] extending a session is the renter's own step on the booking page:");
mockFetch(
  { error: "Extending a pay per minute session through the API needs the renter's own authorization, which is not available yet.", code: "agent_extend_needs_renter_authorization" },
  { ok: false, status: 403 },
);
const ext = await client.callTool({ name: "rigshare_extend_session", arguments: { booking_id: BID, additional_minutes: 30 } });
check(
  "extend: shows the code, says no hold was placed, and names the booking page",
  ext.isError === true &&
    textOf(ext).includes("(code: agent_extend_needs_renter_authorization)") &&
    /No hold was placed/.test(textOf(ext)) &&
    textOf(ext).includes(`https://www.rigshare.app/robotics-ai/booking/${BID}`),
);
check(
  "extend: the description says it is not available today and does not promise a hold",
  /not available through this tool today/i.test(about("rigshare_extend_session")) &&
    about("rigshare_extend_session").includes("agent_extend_needs_renter_authorization") &&
    !/auto-pay/i.test(about("rigshare_extend_session")),
);
mockFetch({ booking_id: BID, rateHourlyCents: 400, budgetCents: 1000, totalCents: 900, usageCents: 840, serviceFeeCents: 60, usedMinutes: 126, remainingMinutes: 4, hasActiveSession: true, finalized: false, lowBudget: true, extensionOptions: [{ minutes: 30, costCents: 214 }] });
const low = textOf(await client.callTool({ name: "rigshare_get_session_usage", arguments: { booking_id: BID } }));
check("usage: a low budget sends the renter to the booking page, not to the extend tool", low.includes(`https://www.rigshare.app/robotics-ai/booking/${BID}`) && !low.includes("rigshare_extend_session"));
check("usage: the options are the renter's", /Extension options \(the renter picks one on the booking page\)/.test(low) && low.includes("+30 min"));
for (const name of ["rent-gpu", "check-my-rentals"]) {
  const prompt = (await client.getPrompt({ name, arguments: name === "rent-gpu" ? { workload: "x" } : {} })).messages[0].content.text;
  check(`prompt ${name}: never tells the agent to extend`, !prompt.includes("rigshare_extend_session") && /booking page/.test(prompt));
}

check("extend: the description names the Robotics & AI booking page, where the session controls are", about("rigshare_extend_session").includes("https://www.rigshare.app/robotics-ai/booking/{booking_id}"));

console.log("\n[8] no saved card is charged for a booking made here:");
check(
  "create_booking: the renter pays at the booking URL, whatever the auto-pay setting",
  /charges no saved card/i.test(about("rigshare_create_booking")) && !/With auto-pay enabled/i.test(about("rigshare_create_booking")),
);
check("no other tool says auto-pay pays for a booking", tools.every((t) => t.name === "rigshare_create_booking" || !/auto-pay/i.test(t.description)));

console.log("\n[9] payments pause per division:");
for (const name of ["rigshare_quote_booking", "rigshare_create_booking"]) {
  check(`${name}: the pause is the listing's division's`, /paused for the listing's division/i.test(about(name).replace(/\s+/g, " ")));
}
check(
  "no tool says RIGShare payments as a whole are paused",
  tools.every((t) => !/RIGShare('s)? payments\s+are\s+paused/i.test(t.description.replace(/\s+/g, " "))),
);

console.log("\n[10] a waiver that is no longer in force:");
mockFetch({ error: "The waiver has changed.", code: "waiver_version_changed", waiver_version: "v9" }, { ok: false, status: 409 });
const waiver = await client.callTool({
  name: "rigshare_create_booking",
  arguments: { equipment_id: BID, start_date: "2027-01-10", end_date: "2027-01-11", duration_type: "DAILY", coverage_path: "WAIVER", waiver_version: "v8" },
});
check(
  "create_booking waiver_version_changed: names the version in force and asks for the renter's consent again",
  waiver.isError === true && textOf(waiver).includes("(code: waiver_version_changed)") && textOf(waiver).includes("v9") &&
    textOf(waiver).includes("https://www.rigshare.app/liability-waiver") && /only if they accept/i.test(textOf(waiver)),
);
mockFetch({ error: "The waiver has changed.", code: "waiver_version_changed" }, { ok: false, status: 409 });
const waiverUnnamed = textOf(await client.callTool({
  name: "rigshare_create_booking",
  arguments: { equipment_id: BID, start_date: "2027-01-10", end_date: "2027-01-11", duration_type: "DAILY", coverage_path: "WAIVER", waiver_version: "v8" },
}));
check("create_booking waiver_version_changed: no version is invented when the server names none", !/undefined|null|version ""/.test(waiverUnnamed));

console.log("\n[11] an owner whose listings are suspended:");
const SUSPENDED = "Your listings are suspended until January 5, 2027.";
const pubSuspended = await publish("owner_listings_suspended", SUSPENDED);
check("publish owner_listings_suspended: code, date and do not retry", pubSuspended.includes("[owner_listings_suspended]") && pubSuspended.includes("January 5, 2027") && /do not retry before/i.test(pubSuspended));
mockFetch({ error: SUSPENDED, code: "owner_listings_suspended" }, { ok: false, status: 422 });
const createSuspended = textOf(await client.callTool({
  name: "rigshare_create_listing",
  arguments: { title: "Mini excavator", description: "A small excavator for tight sites.", category: "EXCAVATORS", make: "Kubota", model: "U17", year: 2022, condition: "GOOD", daily_rate_usd: 250, city: "Austin", state: "TX", zip: "78701", photos: [{ url: "https://example.com/a.jpg" }] },
}));
check("create_listing: shows the server code and do not retry", createSuspended.includes("(code: owner_listings_suspended)") && /do not retry before/i.test(createSuspended));

console.log("\n[12] an answer may carry more fields than the package declares:");
// The client here has listed the tools, so it checks every structured answer against the
// advertised output schema, as MCP clients do. The server sends more fields than are declared.
const LISTING = {
  id: BID, title: "GPU node", division: "robotics-ai", category: "AI_COMPUTE", url: "https://www.rigshare.app/robotics-ai/equipment/x",
  rates_usd: { hourly: 4, daily: 96 }, prices_incl_service_fee: { hourly_usd: 4.28, daily_usd: 102.72, metered_hourly_usd: 4.28, minimum_charge_cents: 353 }, display_note: "note",
  billing: { mode: "METERED", metered_rate_usd_per_hour: 4 }, remote_access: { enabled: true, access_type: "SSH" }, rating: { average: null, count: 0 },
  deposit_usd: null, deposit_held: false, images: [], some_new_field: 1,
};
const DATES = { start_date: "2027-01-10", end_date: "2027-01-11", duration_type: "DAILY" };
for (const [name, args, body] of [
  ["rigshare_search_equipment", {}, { data: [LISTING], pagination: { total: 1, page: 1, total_pages: 1, limit: 25, some_new_field: 1 } }],
  ["rigshare_get_equipment", { id: BID }, { data: LISTING }],
  ["rigshare_quote_booking", { equipment_id: BID, ...DATES }, { billing_mode: "FIXED", quote: true, currency: "usd", rental_days: 1, charged_subtotal_cents: 10700, total_amount_cents: 10700, pre_tax_total_cents: 10700, some_new_field: 1 }],
  ["rigshare_get_session_usage", { booking_id: BID }, { booking_id: BID, rateHourlyCents: 400, rateHourlyInclFeeCents: 428, budgetCents: 1000, totalCents: 90, usageCents: 84, serviceFeeCents: 6, usedMinutes: 12, remainingMinutes: 90, hasActiveSession: true, finalized: false, lowBudget: false, extensionOptions: [], idleWarningActive: false, some_new_field: 1 }],
]) {
  mockFetch(body);
  const answer = await client.callTool({ name, arguments: args }).catch((err) => ({ refused: String(err.message) }));
  check(`${name}: accepted by a client that checks answers`, !answer.refused && !answer.isError);
  if (name === "rigshare_get_equipment") check("get_equipment: the undeclared fields reach the client", answer.structuredContent?.prices_incl_service_fee?.daily_usd === 102.72);
  if (name === "rigshare_get_equipment") check("get_equipment: a per-minute listing says that a minimum charge applies", !answer.refused && /minimum charge once a session starts/.test(textOf(answer)) && !/only actual usage/i.test(textOf(answer)));
}
check("create_booking: per-minute words name the minimum charge", /minimum charge once a session starts/.test(about("rigshare_create_booking")) && !/only actual usage/i.test(about("rigshare_create_booking")));

console.log("\n[13] renters see prices with the service fee:");
const DAILY = { ...LISTING, billing: { mode: "UPFRONT" }, rates_usd: { four_hour: 60, daily: 100 }, prices_incl_service_fee: { four_hour_usd: 64.2, daily_usd: 107, weekly_usd: 749, weekly_derived: true, monthly_usd: 2140, monthly_derived: false } };
let asked = "";
const answerWith = (body) => { globalThis.fetch = async (url) => { asked = String(url); return { ok: true, status: 200, json: async () => body, text: async () => JSON.stringify(body) }; }; };
const say = async (name, args, body) => { answerWith(body); return textOf(await client.callTool({ name, arguments: args })); };
const PRICES = "$64.20/4hr · $107.00/day · $2140.00/mo incl. service fee (+ tax)";
const found = await say("rigshare_search_equipment", { max_price_daily_usd: 107 }, { data: [DAILY], pagination: { total: 1, page: 1, total_pages: 1 } });
check("search: prices with the fee, no owner rate, no figure the owner did not set", found.includes(PRICES) && !found.includes("$100") && !found.includes("749"));
check("search: a price bound is sent as the price shown", asked.includes("max_price_cents=10700") && asked.includes("price_basis=incl_service_fee"));
await say("rigshare_search_equipment", {}, { data: [], pagination: {} });
check("search: no price bound, no basis", !asked.includes("price_basis"));
const one = await say("rigshare_get_equipment", { id: BID }, { data: DAILY });
check("get_equipment: prices with the fee", one.includes(`Prices: ${PRICES}`) && !one.includes("$100"));
const perMinute = await say("rigshare_get_equipment", { id: BID }, { data: LISTING });
const PER_MINUTE = "$4.28/hr incl. service fee (+ tax) · minimum charge from $3.53, plus any tax; the total depends on the time";
check("get_equipment: a per-minute rate with the fee and its minimum charge, no daily price", perMinute.includes(`Prices: ${PER_MINUTE}`) && !perMinute.includes("$4.00") && !perMinute.includes("102.72"));
const perMinuteFound = await say("rigshare_search_equipment", {}, { data: [LISTING], pagination: { total: 1, page: 1, total_pages: 1 } });
check("search: a per-minute rate with its minimum charge, no daily price", perMinuteFound.includes(PER_MINUTE) && !perMinuteFound.includes("102.72"));
const noMinimum = { ...LISTING, prices_incl_service_fee: { ...LISTING.prices_incl_service_fee, minimum_charge_cents: null } };
for (const [name, args, body] of [["rigshare_get_equipment", { id: BID }, { data: noMinimum }], ["rigshare_search_equipment", {}, { data: [noMinimum], pagination: { total: 1, page: 1, total_pages: 1 } }]]) {
  const text = await say(name, args, body);
  check(`${name}: no minimum known, so no price and the way to it`, !text.includes("$4.28") && !text.includes("102.72") && text.includes("rigshare_quote_booking"));
}
const METERED_QUOTE = { billing_mode: "METERED", rate_hourly_cents: 400, rate_hourly_usd: "$4.00", min_budget_cents: 500, presets: [] };
const quoted = await say("rigshare_quote_booking", { equipment_id: BID, ...DATES }, { ...METERED_QUOTE, rate_hourly_incl_service_fee_usd: "$4.28" });
check("quote: a per-minute rate with the fee", quoted.includes("Rate: $4.28/hr incl. service fee (+ tax)") && !quoted.includes("$4.00"));
check("quote: an older server's rate is labelled", (await say("rigshare_quote_booking", { equipment_id: BID, ...DATES }, METERED_QUOTE)).includes("Rate: $4.00/hr (before service fee and tax)"));
const USAGE = { booking_id: BID, rateHourlyCents: 400, budgetCents: 1000, totalCents: 90, usageCents: 84, serviceFeeCents: 6 };
check("usage: the rate with the fee", (await say("rigshare_get_session_usage", { booking_id: BID }, { ...USAGE, rateHourlyInclFeeCents: 428 })).includes("Rate: $4.28/hr incl. service fee (+ tax)"));
check("usage: without the figure the rate is labelled", (await say("rigshare_get_session_usage", { booking_id: BID }, { ...USAGE, rateHourlyInclFeeCents: null })).includes("Rate: $4.00/hr (before service fee and tax)"));

await client.close();
await server.close();
console.log(`\n${failures === 0 ? "ALL CHECKS PASSED" : failures + " CHECK(S) FAILED"}`);
process.exit(failures === 0 ? 0 : 1);
