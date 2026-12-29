# Changelog

All notable changes to `rigshare-mcp` will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

Dates are the UTC day each version was published to npm. A few version
numbers were used for development milestones that were never published on
their own; those entries say which published release first included them.

## [Unreleased]

### Changed
- `rigshare_cancel_booking` names the refund steps by the day the booking was made: three steps for a physical booking
  made on or after January 15, 2027 (3 or more days before the start, 1 or 2 days, the same day), with the full rental
  amount back within 30 minutes of payment, and the earlier four for one made before that day. Publish it on or after
  that day, not earlier.
- `rigshare_search_equipment` and `rigshare_get_equipment` show the price per hour of a per-minute listing with its
  minimum charge in dollars, and no daily price, because such a listing cannot be booked by the day.
- `rigshare_get_owner_onboarding` no longer names tracker brands: an owner on the
  Enterprise plan can connect their own supported GPS tracker.
- `rigshare_sync_availability` says what a conflict means today: the RIGShare booking
  stays, and the days of the window are closed to other renters all the same.

## [2.4.0] - 2026-12-23

Brings the tool descriptions, the prompts and the owner guide back in line with
what the RIGShare API does today. No tool or input was added or removed; the output
schemas now allow fields that are not declared.

### Changed
- Listings, per-minute quotes and live usage show the price a renter pays, with the
  renter service fee included and before sales tax. `rates_usd` in the structured
  answer is still the owner's own rate. `min_price_daily_usd` and
  `max_price_daily_usd` now mean that price too.
- `rigshare_extend_session` says that extending is not available through the API
  today: the server refuses every call with 403
  `agent_extend_needs_renter_authorization` and places no hold, because a further
  hold needs the renter's own authorization. The refusal, the low budget warning of
  `rigshare_get_session_usage` and the guided prompts now send the renter to the
  booking page.
- `rigshare_create_booking` says that the renter pays at the booking URL whatever
  the key's auto-pay setting; RIGShare charges no saved card for a booking an agent
  creates. A METERED booking is reported with its session budget, which the renter
  authorizes on the booking page.
- Payments can be paused for one division (Construction or Robotics & AI) or for
  both. Every sentence about a pause now says which one it means: booking and payout
  releases follow the listing's division, a per-minute session follows Robotics & AI,
  and payout setup and plan purchases stop only while both are paused.
- Per-minute listings: the descriptions and the listing details say that a minimum
  charge applies once a session starts, where they said that only actual usage is
  charged.
- The owner guide names the equipment the reduced verified-student rate is for, when
  the live policy says so.
- The bundled copy of the policy, used when the live one cannot be reached, has the
  live wording again, without the retired keys the feed stopped sending on 2026-11-09
  (deposit tiers, retry counts, the grime flag).

### Fixed
- An MCP client that checks answers against the output schema refused the answers of
  `rigshare_get_equipment`, `rigshare_quote_booking` and
  `rigshare_get_session_usage`, because the server sends more fields than the schema
  declared. The schemas now allow them.
- `rigshare_create_booking` explains 409 `waiver_version_changed`: it names the
  waiver in force and asks for the renter's consent again.
- `rigshare_create_listing` shows the server's machine `code` on a refusal, and both
  it and `rigshare_publish_listing` explain `owner_listings_suspended`.

## [2.3.0] - 2026-12-03

This release also includes the change listed under 2.2.2 below, which was not
published on its own.

### Added
- `rigshare_quote_booking` returns `minimum_charge_cents` and `minimum_charge_usd`
  for a pay per minute (METERED) listing, and `rigshare_create_booking` takes
  `acknowledged_minimum_charge_cents`: the quoted minimum charge that was shown to
  the renter. A pay per minute booking has a minimum charge once a session starts
  (not if the owner's machine ends it), and RIGShare refuses a METERED booking
  that does not send the figure (`meter_minimum_ack_required`), or sends a lower
  one than the current figure (409 `meter_minimum_changed`). Earlier versions of
  this package cannot create a pay per minute booking.

### Fixed
- `rigshare_cancel_booking`, `rigshare_start_session`, `rigshare_get_booking`,
  `rigshare_get_session`, `rigshare_get_session_usage`, `rigshare_list_my_bookings`,
  `rigshare_list_my_sessions` and `rigshare_save_draft_listing` now show the
  server's machine `code` on a refusal (for example `payments_paused`,
  `refund_slot_taken`, `node_offline`), as the other tools already
  did, so an agent can tell a retry-later answer from a hard refusal.
- `rigshare_cancel_booking` on `payments_paused` says the cancellation was not
  made now and that the booking is settled and closed after RIGShare payments
  resume, matching the tool description.
- `rigshare_publish_listing` explains three more refusal codes of the publish
  endpoint. `owner_terms_required` is returned today (accept the updated owner
  terms in the app). `AI_CONSENT_REQUIRED` (the owner has not allowed the AI
  photo check, so no photo was sent) and `OWNERSHIP_NOT_ATTESTED` (retry with
  `ownership_ack`) are defined by the server but not sent to API callers yet;
  the hints are ready for when they are. Any other code is still shown as is,
  with no invented hint.

### Changed
- `rigshare_cancel_booking` says a cancellation fee, shown and accepted at
  checkout, may be taken from the refund, and that the response reports
  `cancellation_fee_cents`.
- The `duration_type` description says `WEEKLY` and `MONTHLY` are billed per day
  at the daily rate when the owner set no weekly or monthly rate, that a booking
  shorter than the listing's minimum rental is refused with code
  `below_minimum_rental`, and that a listing with a 3-day or 1-week minimum does
  not offer the 4-hour block.
- The bundled fallback policy lists the Enterprise plan's listing limit as 1,000
  (it was unlimited), and the `TIER_LIMIT` hint for an owner on the top plan says
  to delete a listing or contact support for a higher limit, since there is no
  plan to upgrade to.
- The `duration_type` description no longer promises a minimum figure on every
  `below_minimum_amount` refusal: when a minimum exists for that booking the
  message states it in dollars and the agent API adds it in cents, and when
  none can be met the message gives no figure.
- The bundled fallback policy lists card and Affirm for on-platform claim
  settlement (Klarna removed), matching the live `/api/public/v1/policy`
  payload: Klarna is not offered for claim settlement.
- The owner pitch names Affirm only for buy now, pay later at checkout (Klarna
  removed): Klarna is ineligible on RIGShare's Stripe account and is not offered
  at rental checkout either.

## [2.2.2] — not published

Never published on its own; this change first ships in 2.3.0.

### Changed
- Zip is no longer listed as a payment method. The bundled fallback policy lists
  card, Klarna and Affirm for on-platform claim settlement, and the owner pitch
  names Klarna and Affirm only, matching the live `/api/public/v1/policy`
  payload (Zip is off at launch; Afterpay is never offered). Klarna was removed
  as well before publishing; see 2.3.0.

## [2.2.1] — 2026-10-26

### Changed
- The bundled fallback copy of the policy (what `rigshare://pricing` returns
  when the live endpoint is unreachable) now carries the same damage-claim,
  claim-settlement and referral wording as the live `/api/public/v1/policy`
  payload. The live payload reports on-platform claim settlement as unavailable
  while payments are paused; the bundled copy cannot know that, so it now says
  `null` (unknown) instead of promising it. A damage claim the renter never
  answered goes to direct resolution whatever the AI plausibility check
  concluded, because only an explicit renter acceptance is ever charged; the
  plausibility result is recorded internally and is not shared with either
  party; the renter booking-gate note says what counts toward the dollar and
  claim-count limits; and the on-platform settlement field
  `renter_pays_processing_fee` is now `renter_pays_admin_fee` (the fee is a flat
  administrative fee, the same on every payment method). No tool, parameter,
  resource or prompt was added, removed or renamed.
- `rigshare_get_owner_onboarding` and the `rigshare://owner-onboarding`
  resource now link owners to account creation that continues to the listing
  form (Robotics & AI: `https://tech.rigshare.app/login?mode=signup&redirect=%2Flist`;
  construction: `https://www.rigshare.app/signup?redirect=%2Flist-equipment`)
  instead of a waitlist page or a plain sign-up page.
- The owner guide no longer says RIGShare verifies insurance (it sells and
  verifies none), describes GPS tracking as an Enterprise plan feature for owners
  with a supported tracker, drops setup-time estimates, describes remote-access
  security as it works today (API keys encrypted at rest, an owner-set API
  allowlist and concurrency limit, no IP restrictions or session duration caps),
  and states payout timing as a release to the owner's Stripe account 48 hours
  after the rental, with the bank deposit on Stripe's schedule. No tool,
  parameter, resource or prompt was added, removed or renamed.
- The text this server writes itself (tool, parameter, resource and prompt
  descriptions, its own output lines, and the README) no longer uses em dashes;
  text relayed from the RIGShare API is unchanged. A value the API did not
  return now reads "unknown" (or "not rated" for a listing with no rating)
  instead of a bare dash. The `require_mfa` parameter now describes multi-factor authentication
  as a code from an authenticator app instead of naming TOTP, and says it is on
  by default for remote-access listings and can be turned off. No tool,
  parameter, resource or prompt was added, removed or renamed.
- The `rigshare_create_booking` description no longer calls the Liability
  Acknowledgment Waiver a "damage waiver". It now says the renter accepts
  personal responsibility for damage under it, which is what the waiver does.
  Wording only; no tool, parameter, resource or prompt was added, removed or
  renamed.
- The listing tools now say what counts toward an owner's plan listing limit:
  live, paused and in-review listings count, drafts do not (an owner can hold
  up to 10 drafts, the same on every plan), and deleting a listing frees a slot
  while pausing it does not. The `TIER_LIMIT` hint no longer suggests pausing a
  listing to make room. No tool, parameter, resource or prompt was added,
  removed or renamed.
- The `duration_type` parameter of `rigshare_quote_booking` and
  `rigshare_create_booking` (and the README) now says which rental periods a
  listing accepts. `HOURLY` is accepted only on remote-access listings that set
  an hourly rate (a physical listing is refused with code
  `hourly_requires_remote`), `FOUR_HOURS` needs the listing's own 4-hour rate,
  and a period the owner has not priced is refused with code `rate_not_offered`.
  No tool, parameter, resource or prompt was added, removed or renamed.
- The owner guide returned by `rigshare_get_owner_onboarding` now lists the
  rental periods owners can offer (day, week, month, the 4-hour block on
  physical equipment where the owner sets a 4-hour rate, and hourly or
  per-minute on remote-access listings), and says an owner may state a deposit
  figure, which RIGShare never holds, and that RIGShare charges a renter for
  damage only if the renter expressly accepts a damage claim, never above that
  figure. Wording only; no tool, parameter, resource or prompt was added,
  removed or renamed.
- The owner guide returned by `rigshare_get_owner_onboarding` now describes the
  pickup and return handoff check, in the construction section and in the
  two-division overview, as something both parties verify, without detailing
  how it works. Wording only. No tool, parameter, resource or prompt was added,
  removed or renamed.
- The container image (`Dockerfile`, used by hosted MCP platforms) now builds
  on Node 24 instead of Node 20, which is past end of life and no longer
  receives security fixes. Nothing changes for `npx rigshare-mcp` on your own
  machine, and the package's minimum supported Node version is unchanged.
- Agent facing text now matches how RIGShare works today. Spend limits are
  described as a per-booking limit and a rolling 24 hour limit (not a calendar
  day), counted before sales tax, including session extensions and requests that
  were later declined, cancelled or expired; the refusal codes
  `spend_limit_per_booking`, `spend_limit_24h`, `request_in_progress` (409) and
  `limits_unavailable` (503) are named, and the booking, quote, extend-session
  and end-session tools now show the server's code in their error text. The
  tools also say what happens while RIGShare payments are paused (bookings
  refused, session charges and owner payouts wait, payout setup cannot be
  started or continued, and new plans cannot be bought), the booking total lists
  sales tax, the availability tool says it does not show renter bookings, the
  rating sort description says unreviewed listings come first, the search
  example no longer implies a radius search, the publish hints cover the draft
  basics and `owner_agreement_required`, the listing-limit hint says which
  listings count toward the limit (deleting one, not pausing it, frees a slot),
  and the bundled referral wording matches the live policy. No tool, parameter,
  resource or prompt was added, removed or renamed.

## [2.2.0] — 2026-10-02

### Changed
- The source repository moved to github.com/rigshare-hq/rigshare-mcp; the old
  address redirects. The Official MCP Registry name changed from
  `io.github.RPER2001/rigshare` to `io.github.rigshare-hq/rigshare` (the
  GitHub-namespace name must match the owning account).

### Added
- `category` on `rigshare_create_listing` and `rigshare_save_draft_listing`
  accepts two new construction categories: `SAFETY_TRAFFIC_CONTROL` (traffic
  cones, barricades, arrow boards, gas detectors, fall-protection kits) and
  `PAINTING_SURFACE_PREP` (paint sprayers, line stripers, pressure washers,
  sandblasters). Existing values are unchanged.

### Changed
- `rigshare_start_session` and `rigshare_get_session` no longer show a
  machine's own address when it is on the RIGShare tunnel — that address only
  accepts traffic RIGShare relays, so it never worked for an agent. An API
  session now says to call RIGShare's session proxy with the session's
  `access_token` as a Bearer token (and which `path` to send); an SSH session
  on the tunnel says there is no ssh endpoint; a Jupyter or desktop session
  says it opens in a browser signed in to RIGShare. The same guidance is in
  the new `connection` field that `rigshare_list_my_sessions` returns for each
  session. No tool or parameter was added, removed or renamed.

## [2.1.2] — not published

Never published on its own; these changes first ship in 2.2.0.

No tool, parameter, output field, annotation, resource or prompt was added,
removed or renamed: existing MCP client configurations keep working unchanged.

### Changed
- `rigshare_create_booking`: `idempotency_key` must be printable ASCII (up to 100 characters); a UUID works. The server refuses anything else.
- `rigshare_create_booking`: a request that matches a booking you created a few minutes ago now says that nothing new was booked or charged, shows that booking's payment state, and never tells you to pay while a payment is in progress. A different `idempotency_key` for an identical booking gets a clear conflict naming the existing booking; reusing a key for a different booking is refused.
- Tool and parameter descriptions were rewritten to match what the RIGShare
  API actually does: what each tool does, when not to use it, what each
  parameter means, and what it does not return.
- `category` on `rigshare_create_listing` and `rigshare_save_draft_listing`
  lists the accepted values. Any other value is refused before a request is
  sent; RIGShare already refused it.
- API keys are created at https://www.rigshare.app/enterprise and need a Pro
  or Enterprise plan. Earlier copy pointed to a profile page that has no
  API-key section.
- Spend caps are described as they are: an optional per-transaction cap and
  an optional daily cap, neither set on a new key, and a booking is checked
  against them before sales tax. There is no monthly cap.
- `rigshare_extend_session` documents when it is refused: auto-pay is off on
  the API key (as it is on a new key), the extension would go over a spend
  cap, or the key is invalid, revoked or expired. For those refusals the tool
  says that no hold was placed.
- `rigshare_sync_availability` sends date-times that carry a UTC offset as
  UTC. A time with no offset, or a block that ends before it starts, is
  refused up front with a message naming the block; RIGShare refuses the
  whole sync for either.
- `rigshare_create_booking` explains that a date-only start for a four-hour
  booking is usually refused, but books the previous afternoon in Pacific
  time in winter, Alaska and Hawaii.

### Fixed
- `rigshare_extend_session` no longer shows a new total budget of $0.00 when
  RIGShare could not report it. It says the total is unknown and to check
  `rigshare_get_session_usage` instead of extending again.
- `rigshare_create_booking` tells the renter to pay now on an instant-book
  listing, instead of waiting for an owner approval that never comes.
- `rigshare_create_listing` links an `AI_COMPUTE` listing to its Robotics & AI
  page, reports an `external_id` match as an update of the existing listing
  (its photos are not changed), and does not call a listing that is not
  active "live".
- `rigshare_list_my_bookings` shows the owner's displayed deposit (none
  stated, none required, or the figure) instead of a $0.00 deposit.
- `rigshare_cancel_booking` says when the owner declined a request, and that
  the amounts are not final while a refund is pending.
- `rigshare_publish_listing` no longer says `PHOTO_REVIEW_UNAVAILABLE` always
  clears on retry: it usually does, but if it keeps failing the owner should
  replace the photos or contact support.
- `rigshare_sync_availability` reports a failed sync as an error that changed
  nothing, instead of as a success.
- `rigshare_start_session` no longer says a new session was started when it
  returned the session already live on the booking.
- Owner onboarding and the offline fallback copy no longer list Afterpay.

## [2.1.1] — not published

Never published on its own; these changes first ship in 2.2.0 (via 2.1.2, also unpublished). No change to tool names, input or output schemas, annotations, resources or
prompts: existing MCP client configurations keep working unchanged.

### Changed
- Smaller package: comments are stripped from the compiled `dist/index.js`.

### Fixed
- `rigshare_create_booking` and `rigshare_get_booking` say a payment is
  **processing** (and that the renter should not pay again) while an auto-pay
  payment is still settling, instead of reporting it as pending or not yet
  paid.

## [2.1.0] — 2026-09-08

Agents can now run the whole loop — book, list, and run a remote session —
with a human kept in the loop for money.

### Added
- **`rigshare_get_booking`** — one booking plus `next_action` (who acts next,
  a plain-language instruction and the exact URL). The polling half of the
  booking flow: owner approves → renter pays at the URL → CONFIRMED → (Robotics
  & AI) start the session.
- **`rigshare_get_session`** — status, health, connect handoff, usage, metered
  budget vs billed, and the latest telemetry (null until the node reports).
- **`rigshare_publish_listing`** — publish a draft through the same checks the
  RIGShare apps use. Failure codes (`ID_NOT_VERIFIED`,
  `STRIPE_CONNECT_REQUIRED`, `TIER_LIMIT`, `INCOMPLETE`,
  `REPLACEMENT_VALUE_REQUIRED`, `DEPOSIT_ABOVE_LIMIT`, `MODERATION_FLAGGED`)
  come back with a hint the agent can relay to the owner.
- `replacement_value_usd` and `deposit_display_usd` on
  `rigshare_save_draft_listing` and `rigshare_create_listing`. A physical
  listing needs a replacement value to publish; it caps the deposit figure an
  owner may display at 10% of it ($25–$1,000).
- `rigshare_create_booking` shows the server's `next_action` and documents the
  start-time rule for short rentals: four-hour bookings take ISO date-times
  with a UTC offset and must start by 4:00 PM local; hourly bookings are
  billed per whole hour between the two instants. `rigshare_quote_booking`
  refuses a four-hour start after 4:00 PM local up front.
- `Dockerfile` for hosted execution (Glama / Smithery).

### Changed
- **RIGShare no longer holds a security deposit on new bookings.** Quotes,
  bookings and the owner-onboarding copy show the owner's *displayed* deposit
  figure (`deposit_display_cents`: null = the owner stated none, 0 = the owner
  requires none). It is never held or authorized, and is charged only if the
  renter expressly accepts a damage claim, never above that figure.
  `rigshare_cancel_booking` reports whether an older booking had a real hold
  (`had_hold` / `disposition`); such a hold is released, never captured.
- `rigshare_cancel_booking`: when a booking ends before pickup is confirmed,
  the owner delivery fee is refunded in full together with the service fee
  charged on it.
- The reduced verified-student service fee is no longer quoted as a fixed
  figure in tool or resource descriptions; it is always resolved server-side.

### Fixed
- **`student_rate_active` is passed through.** `GET /api/public/v1/policy`
  publishes whether the reduced student rate is currently being charged; the
  package now keeps that field (only a real boolean is accepted — anything
  else stays `null`, meaning unknown).
- The owner-onboarding Economics section mentions the student rate only when
  the live policy says it is active, says the status is unknown when it is
  serving bundled fallback copy, and omits it when the rate is off.
- The bundled fallback carries `student_rate_active: null`, since it is only
  used when the live policy cannot be reached.
- `listing_caps.student` is `null` (no student-specific cap is published)
  rather than `2`, and a `null` cap renders as "Not published" instead of
  "Unlimited".

## [2.0.0] — 2026-07-09

This release also includes the changes listed under 1.5.0 and 1.6.0 below,
which were not published on their own.

### Added
- **MCP resources**: `rigshare://pricing` and `rigshare://owner-onboarding`
  (read live from `GET /api/public/v1/policy`), `rigshare://categories` (from
  `/api/public/v1/categories`), and `rigshare://terms` /
  `rigshare://how-it-works` (links to the web pages).
- **MCP prompts**: `rent-gpu` (search → details → quote → book compute),
  `list-my-equipment` (onboarding → save draft → publish) and
  `check-my-rentals` (bookings + sessions + metered usage).
- **`structuredContent`** on the read tools (`search_equipment`,
  `get_equipment`, `quote_booking`, `list_my_bookings`, `list_my_sessions`,
  `get_session_usage`, `check_availability`), alongside the unchanged text, so
  agents can machine-read results. Write tools remain text-only.
- **Tool annotations** (`readOnlyHint` / `destructiveHint` / `idempotentHint`
  / `openWorldHint`) and a short `title` on every tool.
- **`rigshare_end_session`** — stops the per-minute meter a
  `rigshare_start_session` started and settles the exact usage server-side,
  releasing the unused budget (`sessions:write`).
- Search results show four-hour (`$X/4hr`) and monthly (`$X/mo`) rates.
- `RIGSHARE_BASE` (the host every API base derives from) and
  `RIGSHARE_V1_API_BASE` overrides. Existing `RIGSHARE_API_BASE` /
  `RIGSHARE_AGENT_API_BASE` settings still take precedence.

### Changed
- **Pricing and onboarding copy is read live** from
  `GET /api/public/v1/policy`, so a published price change reaches agents
  without a new package release. If the endpoint is unreachable the tools fall
  back to bundled copy and keep working. Public lookups (categories, policy)
  are cached in memory for about 10 minutes; failures are never cached.
- **Error messages from the public API** now include the server's error text
  and a code: `client_4xx` (fix the request), `upstream_5xx` or
  `network_error` (retryable). Request URLs are no longer included in the
  message.
- **Upgraded to the current `@modelcontextprotocol/sdk`** (`^1.29.0`, plus
  `zod ^3.25`). Tool inputs are validated before a tool runs, so malformed
  input now returns the validator's message instead of the old custom error
  strings. Tool names, inputs, endpoints, auth and output text on valid input
  are otherwise unchanged. The major version signals the SDK upgrade.
- `rigshare_get_owner_onboarding` describes the draft-first flow: start a
  listing right away, and complete identity and payout setup once, at
  publish. The direct `rigshare_create_listing` path still publishes
  immediately, so that setup must be done on the web first.

### Fixed
- **`rigshare_create_listing` could not publish remote-access listings.** The
  required `security_ack` attestation is now part of the `remote_access`
  input, is sent to the API, and a clear error is returned up front when it is
  not `true`.
- **Search no longer hides rows.** Every row the requested page returned is
  shown; `limit` alone decides how many.
- **Unexpected tool errors** return a generic message to the model; details
  go to the server's stderr log.

### Removed
- `rigshare_create_listing`'s `remote_access` no longer offers
  `compute_architecture` or `gpu_temp_ceiling` (added in 1.4.0).

## [1.6.0] — not published

Not published to npm on its own; these changes first shipped in 2.0.0.

### Added
- **`rigshare_cancel_booking`** (`bookings:write`) — cancels a booking and
  issues any refund per RIGShare's published cancellation policy, computed
  entirely server-side (physical: 7+ days 100% / 3–6 days 75% / 1–2 days 50% /
  same day 0%, with a 25% high-value exception on multi-day rentals over $5k;
  Robotics & AI remote access: before the session 100% / within the first hour
  75% / after that 0%). The client sends only the booking id and an optional
  note; it cannot set the refund amount. Cancelling an already cancelled,
  completed or disputed booking returns an error, never a second refund.
- **`rigshare_extend_session`** (`sessions:write`) — raises the authorized
  budget on a running per-minute session by 15, 30 or 60 minutes. The added
  authorization is computed server-side from the listing's rate; only actual
  usage is charged. Renter only.
- **`rigshare_get_session_usage`** (`sessions:read`) — live budget snapshot for
  a per-minute booking: authorized vs used, accrued cost, a low-budget warning
  and the extension options. Moves no money.
- **`rigshare_save_draft_listing`** (`equipment:write`) — saves a half-finished
  listing as a draft. No identity or payout setup is needed to draft; those
  checks and a photo are required at publish. Idempotent per
  `draft_session_id`.

## [1.5.0] — not published

Not published to npm on its own; these changes first shipped in 2.0.0.

### Added
- **`rigshare_quote_booking`** (`bookings:read`) — a dry-run price quote: the
  exact cost `rigshare_create_booking` would charge (rental subtotal, renter
  service fee, delivery, coverage/egress, any deposit terms in effect at the
  time, and the grand total, in cents and formatted USD), without creating or
  charging anything. Per-minute listings return the hourly rate, minimum
  session budget and budget presets instead. No client price is sent or
  trusted.
- **`rigshare_check_availability`** (`equipment:read`) — the unavailability
  windows on one of your listings, looked up by its `external_id`, and
  optionally whether a requested range overlaps one.
- **`rigshare_sync_availability`** (`equipment:write`) — push an ERP / fleet
  calendar onto a listing. The blocks you send replace the previously synced
  set (send `[]` to clear); windows that overlap a confirmed booking are
  rejected and reported back.

## [1.4.0] — 2026-06-24

### Added
- **AI-compute discovery** — `rigshare_search_equipment` accepts a
  `compute_architecture` filter (CUDA / ROCM / APPLE_SILICON / TPU / TRAINIUM /
  CPU), and each result shows its architecture.
- **AI-compute listing options** — `rigshare_create_listing`'s `remote_access`
  accepts `compute_architecture` and an optional `gpu_temp_ceiling` (°C).
- Owner onboarding and the listing `endpoint` field explain RIGShare's managed
  tunnel for hardware without a public IP address.

### Changed
- Category examples use `AI_COMPUTE` (previously `GPU_COMPUTE`; the old value
  is still accepted).

## [1.3.0] — 2026-06-10

This release also includes the changes listed under 1.2.0 below.

### Added
- **`rigshare_create_listing`** (`equipment:write`) — owners can publish
  listings from an MCP client, in both divisions (construction, and Robotics &
  AI with remote-access settings and per-minute billing). Photos are passed as
  https URLs; RIGShare fetches, moderates, watermarks and re-hosts them. The
  same requirements as the web flow apply: identity verification, payout
  setup, plan listing limits, content moderation and category requirements.
- `rigshare_get_owner_onboarding` mentions the direct listing path for owners
  who have an API key.

## [1.2.0] — not published

Not published to npm on its own; these changes first shipped in 1.3.0.

### Fixed
- **The authenticated tools misread successful responses.**
  `rigshare_list_my_bookings` and `rigshare_list_my_sessions` always reported
  "none found", and `rigshare_create_booking` created the booking but showed
  "—" for its confirmation code and booking ID. All three now read the
  response correctly.
- `rigshare_create_booking` shows the auto-pay payment status (and any error)
  and links Robotics & AI bookings to the correct booking page.
- The server reports its real version (it was stuck at 1.0.0).

### Added
- **Per-minute (metered) billing** — `budget_usd` on `rigshare_create_booking`
  authorizes a session budget for metered listings; search and details flag
  metered listings and their hourly rate; the bookings list shows the
  authorized budget and settled usage.
- **`rigshare_start_session`** (`sessions:write`) — starts a remote session on
  a confirmed Robotics & AI booking and returns the one-time access token,
  connection URL and allocated specs.
- **Coverage and qualification inputs** on `rigshare_create_booking`
  (`coverage_path`, `waiver_version`, `qualification_answers`,
  `qualification_version`). Physical equipment requires a coverage choice;
  without these inputs such bookings could not be made from the tool.
- `RETURN_PENDING` in the bookings status filter.

## [1.1.3] — 2026-05-02

### Fixed
- README and `smithery.yaml` show the correct API-key prefix, `rigs_live_`.
  Documentation only.

## [1.1.2] — 2026-04-22

### Changed
- `package.json` and `server.json` point to the public repository,
  https://github.com/RPER2001/rigshare-mcp. No runtime changes.

## [1.1.1] — 2026-04-21

### Added
- `mcpName` in `package.json` and a `server.json` manifest; published to the
  Official MCP Registry as `io.github.RPER2001/rigshare`.

### Fixed
- Shorter `server.json` description, within the registry's 100-character
  limit.

## [1.1.0] — 2026-04-21

### Added
- `rigshare_get_owner_onboarding` — for users who own equipment. Detects
  construction vs Robotics & AI from the equipment type and returns the
  matching pitch, signup URL, commission tiers and step-by-step instructions.

### Changed
- An empty search result suggests owner onboarding.
- Consistent `RIGShare` capitalization in tool descriptions, README and error
  messages.

## [1.0.0] — 2026-04-21

### Added
- Initial release with 6 tools:
  - **Read-only** (no API key): `rigshare_search_equipment`,
    `rigshare_get_equipment`, `rigshare_list_categories`.
  - **Authenticated** (require `RIGSHARE_API_KEY`):
    `rigshare_list_my_bookings`, `rigshare_list_my_sessions`,
    `rigshare_create_booking`.
- stdio transport, built on `@modelcontextprotocol/sdk`.
- Booking prices are computed server-side (client price hints are ignored).
- Idempotency key support for booking retries.
