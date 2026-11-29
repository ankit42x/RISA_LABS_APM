# CampusFest Growth Center — Challenge A: Attendee Growth

Growth APM assignment (RISA Labs × IIT Madras). Challenge A: maximise the number of people who actually attend the festival.

| Deliverable | Where |
|---|---|
| 3-slide strategy (download it from the deck as a PDF for submission) | https://claude.ai/artifact/8YBTnjQ8pTzHYCsQNxcxX9 |
| Working product: analytics dashboard + campaign/task manager + embedded AI analyst | https://claude.ai/artifact/CX1J1tZjqDUqATusXg8u6H |
| Standalone copy of the product (any static host + one serverless AI endpoint) | `standalone/` in this package |
| This README | research, assumptions, calculations, sources, framework, setup, tools, tests, limitations |

**The answer in one paragraph.** CampusFest 2025 reached **2,050 verified unique external visitors** (93% of the 2,200 goal) on **₹2,74,000** — ₹134 per visitor. The data shows why it fell short: two campaigns (Paid Social, Creator Partners) took 55% of the spend but delivered 25% of attendees, at ₹274–337 per attendee against ₹69–108 for relationship channels, and the funnel leaked 575 confirmed no-shows, 88 never-released waitlisted registrants, 60 people stuck at the gate and 275 abandoned forms. For **CampusFest 2027 in Bengaluru** on the same **₹3.0 lakh** budget, the base case is **≈3,000 verified visitors (2,967, +45%)** and the stretch is **3,600 (3,622, +77%)**, with a floor of 2,500. A 4,000-run simulation over the assumption ranges gives P10 2,700 · P50 3,090 · P90 3,600.

---

## 1. What I built and how it maps to the brief

| Brief | What answers it |
|---|---|
| Slide 1 — How high can you aim? | Bengaluru choice, target audiences with sizes, funnel model reach → identified → registered → verified, conversions and costs per channel, capacity check, base & stretch, simulation |
| Slide 2 — Where will you place your bets? | Five ranked bets (RICE), contribution, budget, owner/timeline, test & KPIs; double down / keep / deprioritise; rejected ideas |
| Slide 3 — How will you know what’s working? | Critical variable & risk, early signal, scale/change/stop thresholds per bet; tested on a weekly replay of 2025; T−6 portfolio rule; how the dashboard and AI drive the weekly review |
| Part 2.1 Measure | Overview tab: KPIs vs goals (dated target versions), pace, funnel, status mix, projection, budget burn; Campaigns tab: per-campaign KPIs |
| Part 2.2 Diagnose | Diagnose tab: bottlenecks converted into lost attendees, leak pools, what changed (period comparison), evidence checks |
| Part 2.3 Support decisions | Decide tab: playbook calls (scale/keep/change/stop) with reasons, budget-shift simulator, editable thresholds, RICE prioritisation; Plan 2027 tab: target model |
| Part 2.4 Manage execution | Execute tab: task board (owner, campaign, due, priority, status), owner workload, decision log; campaign CRUD; Data tab: edit/add/delete records with an undoable change log, import a changed workbook — analytics update instantly |
| Part 2.5 AI Growth Analyst | Side panel on every tab: grounded in the current data and date, 12 tools (queries, exact calculator, simulator, plan, tasks), shows its working, says when data can’t answer, drafts tasks you confirm |

---

## 2. City choice: Bengaluru

Our best 2025 channels are relationship channels (college partnerships, referrals, ambassadors). They scale with the number of colleges a small team can reach, so the city with the densest college base wins.

| Fact (sourced) | Value | Source |
|---|---|---|
| Colleges in Bengaluru Urban district — the most of any district | 1,106 (Jaipur 703, Hyderabad 491, Pune 475) | AISHE 2021-22, via [Careers360](https://news.careers360.com/up-has-highest-number-of-colleges-in-country-followed-maharashtra-karnataka-aishe-report) |
| Karnataka college density / enrolment | 69 colleges per lakh aged 18–23; ≈23.2 lakh students; 433 students per college | AISHE 2023-24, via [Deccan Herald](https://www.deccanherald.com/education/karnataka-continues-to-record-highest-college-density-in-india-past-5-years-aishe-report-4067791) |
| Namma Metro | 103.6 km operational (Nov 2026), 2nd-largest in India; ≈9.2 lakh average daily riders (Apr 2026) | [Wikipedia](https://en.wikipedia.org/wiki/Namma_Metro) |
| Fest demand | Mount Carmel College’s Cul-Ah: ≈10,000 footfall in one edition | Times of India via [inkl](https://www.inkl.com/news/bengaluru-campuses-abuzz-as-college-festivals-return-in-offline-mode-after-2-years) |

**Derived:** ≈4.8 lakh students at Bengaluru Urban colleges = 1,106 × 433 (Karnataka average per college). This excludes university campuses, so it is conservative. **Assumption:** about half of them are within 60 minutes of the venue by metro or bus (≈2.4 lakh serviceable).

---

## 3. The data and the rules applied

Source: `Attendee_Dataset.xlsx` (CampusFest 2025, fictional, 12–13 Apr 2025; records 15 Jan–20 Apr 2025). The app ships the workbook converted to JSON (`data/campusfest2025.json`) with **every raw row kept**, duplicates included, so the cleaning happens in the engine and also applies to any changed data you load.

| Rule from the dataset’s Read me | Implementation (src/engine.js) |
|---|---|
| A selected date = end of that day IST; no later outcome in an earlier snapshot | Every record is filtered at `YYYY-MM-DDT23:59:59` of the selected date; spend uses `activity_date ≤ date`; charts grey out and stop at the date |
| Deduplicate identical source IDs | First copy per `activity_id`, `history_id`, `event_id`, `interaction_id`, `person_id`, `registration_id`, `campaign_id`, `effective_at`; conflicting duplicates are reported |
| Latest eligible full-state history version | Per registration, the last version with `effective_at ≤` end of date (ties by `history_id`) |
| A new registration or status version is not a new person | Every people metric is a count of distinct `person_id` |
| Only admitted + verified check-ins establish attendance; targets apply to external people | Visitors = distinct external `person_id` with ≥1 check-in where `result = admitted` and `verification = verified` |
| Targets and budget change over time | The target version in force at the selected date is used (launch plan until 15 Mar 09:00, revised plan after) |
| Reach and opens are not unique people; attribution must be explained | Anonymous activity is shown separately and labelled; two attribution models (registration source, first touch) |
| Spend is net posted debits less credits | Summed as posted; vendor credits reduce spend on their posting date |

**What the data contained** (all computed by the engine and visible on the Data tab):

- Import-retry duplicates: 2 daily-marketing rows, 4 status versions, 20 check-ins (26 rows counted once).
- People: 3,625 external, 40 internal, 10 staff, 10 test. 40 registrations belong to internal people and are excluded.
- Check-ins: 3,370 unique events; 50 denied and 30 pending (not attendance); 170 have no campaign — 150 by the 125 external walk-ins, 10 by staff, 10 by test accounts.
- Spend: ₹2,80,500 gross debits, 4 vendor credits (−₹6,500, two after the event) → ₹2,74,000 net.
- Attribution: the recorded registration campaign equals the first-touch campaign for 100% of 2,840 registrations, so switching models changes nothing on the original data (it would on changed data).

**Definitions** (also served to the AI): identified = distinct external person first seen by the date; registrations = distinct external people with a registration (any status); confirmed = latest status “confirmed”; verified visitors include walk-ins; show rate = registered verified visitors ÷ confirmed; engagement = share of identified people who downloaded the programme; opt-out = share who unsubscribed.

---

## 4. What 2025 tells us (evidence)

| Campaign | Spend | Identified | Registered | Confirmed | Attended | Show rate | ₹/lead | ₹/attendee | Opt-out | Engagement |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Student Referrals | ₹19,000 | 410 | 350 | 320 | 275 | 85.9% | ₹46 | **₹69** | 3.4% | 68% |
| Organic Search | ₹14,000 | 290 | 250 | 225 | 195 | 86.7% | ₹48 | ₹72 | 3.8% | 76% |
| College Partnerships | ₹31,000 | 500 | 450 | 420 | 385 | **91.7%** | ₹62 | ₹81 | 3.2% | 81% |
| Community Groups | ₹16,000 | 250 | 200 | 185 | 165 | 89.2% | ₹64 | ₹97 | 4.0% | 61% |
| Campus Ambassadors | ₹42,000 | 600 | 520 | 480 | 390 | 81.3% | ₹70 | ₹108 | 3.0% | 58% |
| Paid Social | ₹93,000 | 960 | 680 | 580 | 340 | 58.6% | ₹97 | ₹274 | 12.2% | 25% |
| Creator Partners | ₹59,000 | 490 | 350 | 290 | 175 | 60.3% | ₹120 | **₹337** | 8.8% | 36% |
| Walk-ins (no campaign) | — | 125 | — | — | 125 | — | — | — | — | — |
| **Total** | **₹2,74,000** | **3,625** | **2,800** | **2,500** | **2,050** | 77.0% | | **₹134** | | |

Final status mix: 2,500 confirmed, 183 cancelled, 88 waitlisted, 29 interested. 725 visitors came on both days; day 1 had 1,430 unique visitors, day 2 had 1,345.

Findings that shaped the plan:

1. **Cost per attendee varies 5×** across channels, and the two expensive channels also have the lowest show rates. Paid Social’s first ₹24k (posted by 9 Feb) brought in 459 people by 16 Feb, before the next invoice — ₹52 each; the remaining ₹69k brought 501 more at ₹138 each. That is steep diminishing returns: β = ln(₹96.9 ÷ ₹52.3) ÷ ln(₹93k ÷ ₹24k) ≈ 0.46 (the model uses 0.456).
2. **Measured leaks:** 575 confirmed no-shows (23%), 88 waitlisted never released (none attended), 60 confirmed people who reached the gate but were never admitted (denied/pending), 275 identified people who started the form and never finished, 183 cancellations.
3. **Email nurture did not move attendance.** Within every campaign, confirmed people who received a nurture email showed up at the same rate as those who did not (average difference +0.3 pts). Every nurture email went out *before* the person registered (median 4 days earlier, at most 9; 700 of the 1,400 recipients never registered), so they were acquisition nudges; the data records no reminder after registration at all. → Don’t scale email; test WhatsApp reminders with a holdout.
4. **Leading indicators predict show-up.** Across the 7 campaigns, programme engagement correlates with final show rate at r = 0.95, opt-out at −0.93, matured confirmation at 0.94 (fit: show ≈ 0.42 + 0.643 × engagement). This is ecological (within a campaign, brochure downloads do not consistently lift show-up), so it is used as an early-warning signal, not a lever.
5. **Registrations surge late.** 44% of final registrations arrived in the last four weeks; a linear run-rate under-projects mid-campaign.

---

## 5. The 2027 target model (Slide 1)

### 5.1 Method

For each channel *c*, with its 2025 spend s₀, cost per lead CPL₀ and conversion rates:

- Cost per lead at spend s: **CPL(s) = CPL₀ × (s / s₀)^β** (β = diminishing-returns elasticity)
- Identified = s ÷ CPL(s); Registered = Identified × reg rate₀; Confirmed = Registered × confirm rate₀
- Show rate = 1 − (1 − show₀) × (1 − no-show cut) − haircut (haircut only if the channel scales > 1.5×), capped at 95%
- Attendees = Confirmed × show rate

Then leak recovery, sized from 2025 incidence on the new volume:

- Waitlist release = Registered × 3.1% × release share × portfolio show rate
- Gate fix = Confirmed × 2.4% × fix share
- Abandoned-form recovery = Identified × 7.9% × recovery share × 0.893 confirm × show
- Pass transfer on cancel = Registered × 6.5% × transfer share × show
- Walk-ins = registered attendees × 6.5% × walk-in multiplier

Budget is the same ₹3,00,000 as the 2025 revised plan. A ₹17k reserve goes, at T−6, to the channel with the lowest realised cost per attendee. The stretch adds the T−6 reallocation rule: if the College Club League costs ≤ ₹100 and the Squad Referral Loop ≤ ₹90 per attendee, move ₹25k from Paid Social and ₹5k from Creators into them (+₹20k League, +₹10k Squad).

### 5.2 Assumptions (all editable in Plan 2027 › Edit assumptions)

| Parameter | Downside | Base | Stretch | Basis |
|---|---:|---:|---:|---|
| β relationship channels | 0.30 | 0.20 | 0.10 | Assumption — 2025 shows no diminishing returns yet (cost per lead fell over time) |
| β organic & community | 0.45 | 0.30 | 0.25 | Assumption — demand-capped channels |
| β paid social | 0.55 | 0.456 | 0.40 | Fitted on 2025: ₹52 per lead on the first ₹24k vs ₹97 overall (§4) |
| β creators | 0.20 | 0.10 | 0.05 | 2025 cost per lead was flat |
| No-show cut from reminders + QR pass | 0% | 15% | 25% | Cochrane: SMS reminders 67.8% → 78.6% attendance (≈33% fewer no-shows); discounted because 2025 email showed no effect |
| Show-rate loss when scaled > 1.5× | 5 pts | 2.5 pts | 1 pt | Assumption — newer, colder cohorts |
| Waitlist released | 30% | 60% | 80% | Assumption |
| Gate failures fixed | 40% | 67.5% | 90% | Assumption (resolution desk + offline scanners) |
| Abandoned forms recovered | 5% | 20% | 30% | Assumption |
| Cancellers who transfer the pass | 0% | 12.5% | 20% | Assumption |
| Walk-in multiplier vs 2025 ratio | 0.8 | 1.2 | 1.4 | Assumption (on-site QR sign-up) |

Allocation (₹): College Partnerships 80,000 · Referrals 35,000 · Ambassadors 50,000 · Organic 18,000 · Community 20,000 · Paid Social 40,000 · Creators 15,000 · Show-Up Engine 25,000 · reserve 17,000 = 3,00,000.

### 5.3 Results

| Funnel | 2025 actual | Downside | **Base** | Stretch |
|---|---:|---:|---:|---:|
| Reach (summed daily platform reach, not unique) | 6.66 L | 6.75 L | 6.96 L | 7.27 L |
| Identified people | 3,625 | 3,985 | 4,233 | 4,685 |
| Registered | 2,800 | 3,235 | 3,460 | 3,897 |
| Verified visitors | 2,050 | 2,514 | **2,967** | 3,622 |
| Spend | ₹2.74 L | ₹3.00 L | ₹3.00 L | ₹3.00 L |
| Cost per verified visitor | ₹134 | ₹119 | **₹101** | ₹83 |

Base by channel (spend → attendees, ₹/attendee): College Partnerships ₹80k → 811 (₹99) · Referrals ₹35k → 446 (₹78) · Ambassadors ₹50k → 464 (₹108) · Organic ₹35k incl. reserve → 368 (₹95) · Community ₹20k → 196 (₹102) · Paid Social ₹40k → 238 (₹168) · Creators ₹15k → 56 (₹268); plus waitlist +53, gate +50, abandoned forms +47, pass transfer +23, walk-ins +215.

Growth comes from conversion, not reach: reach rises 4–9% while verified visitors rise 45–77%.

**Confidence.** A Monte Carlo draws every assumption at random, over ranges deliberately wider than the downside–stretch columns: β relationship 0.05–0.35, organic/community 0.15–0.45, paid social 0.35–0.55, creators 0–0.20; no-show cut 0–30%; scale haircut 0–5 pts; waitlist release 30–90%; gate fix 40–95%; abandoned-form recovery 5–35%; pass transfer 0–25%; walk-in multiplier 0.8–1.6 (all uniform); cost per lead × lognormal (σ 0.15); each channel’s registration and confirmation rates ± 3 pts and show rate ± 4 pts (normal, 1 s.d.). The T−6 rule’s condition holds in about 40% of runs.

| Policy | Runs | P10 | P50 | P90 | P(≥ 3,000) | P(≥ 3,500) |
|---|---:|---:|---:|---:|---:|---:|
| Base allocation + reserve to best channel (Python) | 20,000 | 2,719 | 3,032 | 3,381 | 55% | 5% |
| With the T−6 reallocation rule (Python) | 20,000 | 2,721 | 3,091 | 3,577 | 60% | 14% |
| Same, in the app (JS, seeded) | 4,000 | 2,696 | 3,090 | 3,616 | 62% (≥ base) | 10% (≥ stretch) |

**Sensitivity of the base case (one parameter at its downside / stretch value):** β relationship channels −124 / +218; no-show cut −88 / +58; walk-in multiplier −72 / +36; scale haircut −52 / +31; abandoned-form recovery −38 / +26; waitlist release −29 / +19. The single biggest risk is whether college partnerships and referrals keep their efficiency as they scale — which is why Slide 3’s first signals for those bets are clubs signed per week, registrations per club and cost per lead. (β for paid social moves the other way because we are *cutting* paid spend: stronger diminishing returns mean the money we keep is the efficient part.)

**Capacity check** (2025 arrival shape: busiest day took 69.8% of unique visitors; its busiest hour 17.6% of that day; its busiest 4 hours, 11:00–15:00, 53.1%):

| Scenario | Visitors | Peak-day uniques | Peak-hour arrivals | Scanner lanes (240 scans/lane/hour) | Peak on site (4 h stay) vs 2,500 cap |
|---|---:|---:|---:|---:|---:|
| 2025 | 2,050 | 1,430 | 251 | 2 of 3 | 760 |
| Base | 2,967 | 2,070 | 363 | 2 of 3 | 1,100 |
| Stretch | 3,622 | 2,527 | 444 | 2 of 3 | 1,343 |

Lane throughput, stay time and the 2,500 on-site cap are assumptions to confirm with the venue. Registration cap = on-site cap ÷ expected show rate; the waitlist is released up to it. 9% of 2025 admissions were manual, so a manual desk stays. Mood Indigo 2025 (IIT Bombay) had to stop outsider entry after gate overcrowding ([Careers360](https://news.careers360.com/iit-bombay-cancels-mood-indigo-pre-registrations-stops-entry-outsiders-crowd-chaos-seedhe-maut-concert-sonu-nigam-vicky-kaushal/amp)) — growth without gate planning backfires.

**Target audiences**

| Priority | Segment | Size | Basis | 2025 evidence |
|---|---|---:|---|---|
| — | Students at Bengaluru Urban colleges | ≈4.8 lakh | derived (1,106 × 433) | total addressable |
| — | …within 60 min of the venue | ≈2.4 lakh | assumption (half) | serviceable |
| P1 | Club members at 45–50 partner colleges | ≈14,000 | assumption: ~300 active members per club | 92% show, ₹81/attendee |
| P1 | Friends of registrants (squads) | ≈10,000 | assumption: 3,500 registrants × ~3 friends | 86% show, ₹69/attendee |
| P2 | Peers of campus ambassadors | ≈9,000 | assumption: 60 ambassadors × ~150 peers | 81% show, ₹108/attendee |
| P2 | Active searchers, fest-listing browsers | demand-capped | — | 87% show, ₹72/attendee |
| P3 | Interest communities | small | — | 89% show, ₹97/attendee |
| Cut | Cold social audiences | largest | — | 59% show, ₹295/attendee (paid + creators) |

**2027 weekly milestones** use the 2025 registration curve (share of final registrations reached by each week before the event): T−10 4% · T−8 21% · T−6 41% · T−4 56% · T−2 80% · T−0 100% → base 146 · 725 · 1,414 · 1,930 · 2,772 · 3,460.

---

## 6. Five bets and the prioritisation framework (Slide 2)

**Framework: RICE** — score = impact × confidence ÷ effort, where impact = the bet’s standalone incremental verified visitors in the model (each bet alone on top of a 2025 replay at base assumptions), confidence = evidence grade (0.9 measured in our data, 0.6–0.8 when scaling or effect sizes are assumed), effort = person-weeks. Scores within 10% are ranked by absolute impact. Budget is fixed, so the enabling cut (bet 5) is scored on what it frees.

| Rank | Bet | Δ visitors | Confidence | Effort (pw) | RICE | Budget | Call |
|---:|---|---:|---:|---:|---:|---:|---|
| 1 | Show-Up & Gate Engine | +270 | 0.8 | 4 | 54.0 | ₹25k | Double down |
| 2 | College Club League | +441 | 0.6 | 16 | 16.5 | ₹80k (+₹49k) | Double down |
| 3 | Squad Referral Loop | +171 | 0.6 | 6 | 17.1 | ₹35k (+₹16k) | Double down |
| 4 | Performance-tier Ambassadors | +62 | 0.7 | 6 | 7.2 | ₹50k (+₹8k) | Keep & tune |
| 5 | Paid social retarget-only + creator pay-per-attendee | −265 | 0.9 | 2 | enabler | ₹55k (−₹97k) | Deprioritise |

Reconciliation: 2,050 + 270 + 441 + 171 + 62 − 265 + 205 (always-on organic/community + the ₹17k reserve) + 33 overlap (reminders also work on the new volume) = **2,967**. Parts are rounded so they add up exactly (largest remainder; the unrounded overlap is 33.5).

- **Show-Up & Gate Engine.** WhatsApp utility reminders at T−7/T−2/T−0 with a QR pass and calendar file, “reply 1 to reconfirm”, waitlist auto-release against forecast no-shows, offline-capable scanners + resolution desk, 1-tap resume for abandoned forms, pass transfer on cancel. Message cost is negligible (Meta’s India utility rate ≈₹0.115 per message, ≈₹0.145 via a BSP — [WhAutomate](https://whautomate.com/whatsapp-business-api-pricing-india), [AiSensy](https://m.aisensy.com/blog/whatsapp-api-new-pricing/)). Test: 10% randomised holdout.
- **College Club League.** Turn partnerships into an inter-college league: captains, campus prelims, finals at the fest, group sign-up, club leaderboard. 45–50 partner colleges is under 5% of Bengaluru Urban’s 1,106. Pilot 10 clubs in weeks 1–3.
- **Squad Referral Loop.** “Invite your squad” right after registering; perks (fast-lane entry, merch) unlock only when referred friends are verified at the gate; a day-2 “bring a new friend” pass handed out at day-1 exit. 2025 produced only 410 referred leads from 2,800 registrants (k ≈ 0.15). A/B: reward on verified check-in vs no reward.
- **Performance-tier Ambassadors.** Pay per verified attendee in tiers instead of per sign-up.
- **Paid social retarget-only, creators pay-per-attendee.** Keep only retargeting and lookalikes of 2025 attendees (the efficient first tranche) and performance-only creator codes; frees ₹97k (≈₹366 saved per visitor lost).
- **Resources follow the money:** Arjun (paid social cut) runs the Show-Up Engine; Nisha (creators cut) joins Meera on the League; Dev owns the Squad loop.
- **Dependencies & overlap:** the League feeds the Squad loop (squads form inside clubs); the Show-Up Engine multiplies everything above it (the +33 overlap).
- **Rejected:** more nurture email (no show-up lift in any 2025 campaign); buying reach (summed reach ≠ people); a celebrity headliner (not marketing budget, crowd risk); out-of-city outreach (travel friction).

---

## 7. Experimentation and adaptation (Slide 3)

| Bet | Critical variable · biggest risk | Early signal (weekly) | Scale | Change | Stop |
|---|---|---|---|---|---|
| Show-Up Engine | Show rate · reminders ignored | T−7 reconfirm %, lift vs holdout, gate denials/hour | reconfirm ≥ 70% and lift ≥ +3 pts | reconfirm < 50%: new copy/timing | lift < +1 pt by day 1; denials > 2%/hour → open manual lanes |
| College Club League | Regs per club · clubs don’t mobilise | clubs/week, regs/club, cost/lead | ≥ 4 clubs/wk and ≥ 20 regs/club → +₹20k | < 12 regs/club: new offer | cost/lead > ₹110 for 2 weeks |
| Squad Referral Loop | k · low-intent friends | share rate, k, referred confirmation | k ≥ 0.25 by T−6 → +₹10k | share < 15%: move invite, raise perk | referred confirmation < 80%: reward on check-in only |
| Ambassadors | Sign-up quality | matured confirmation, cost vs median | ≥ 90% and ≤ 0.9× median | < 5 regs by T−6: replace | tier > 2× median |
| Paid / creators | Saturation · opt-outs | cost/lead, opt-out, engagement | hold if cost/lead ≤ ₹70 and engagement ≥ 35% | opt-out > 6%: cut frequency | opt-out > 8% or > 2× median for 2 weeks |

**The campaign playbook in the app** (editable in Decide): calls need ≥ 50 identified people; opt-out and engagement are measured on people identified at least 7 days earlier and confirmation on registrations at least 7 days old (so fresh leads don’t distort them; until 30 people / 20 registrations are mature a campaign is “Too early”). Scale if projected cost per attendee ≤ 0.9× the portfolio median with confirmation ≥ 88% and opt-out ≤ 5%; Change if > 1.3× median, opt-out > 6%, confirmation < 85% or engagement < 45%; Stop if > 2× median and (opt-out > 8% or engagement < 35%). Projected cost per attendee = spend ÷ (registrations × matured confirmation × predicted show rate).

**Tested on a weekly replay of 2025 (Sundays):**

| Campaign | 9 Feb | 16 Feb | 23 Feb | 2 Mar | 9 Mar | 16 Mar | 23 Mar | 30 Mar | 6 Apr | 13 Apr |
|---|---|---|---|---|---|---|---|---|---|---|
| Paid Social | Change | Change | Change | Change | Change | Change | Change | Change | Change | Stop |
| Creator Partners | too early | too early | Stop | Stop | Stop | Stop | Stop | Stop | Stop | Stop |
| Student Referrals | too early | too early | Keep | Change | Change | Keep | Keep | Scale | Scale | Scale |
| Organic Search | Scale | Scale | Scale | Scale | Scale | Scale | Scale | Scale | Scale | Scale |
| College Partnerships | Keep | Keep | Scale | Keep | Keep | Keep | Keep | Keep | Scale | Scale |

Paid Social was flagged from 9 Feb (engagement 24% vs a 45% floor) and Creators from 23 Feb (2.0× median cost, opt-out 8.4%) — 7–9 weeks before they finished at ₹274 and ₹337 per attendee. Referrals threw one false alarm (Change on 2 and 9 Mar, on opt-out of 7.4% and 6.7% in small early samples) that cleared by 16 Mar — which is why the Stop thresholds for the spend-heavy bets above require the signal to hold for two weekly reviews.

**Projection in the app** (pre-event): run-rate of the last 14 days to the registration close; expected confirmations from the matured confirmation share; show rate from either a flat benchmark prior of 72% (PheedLoop: free events’ median no-show ≈28%, [report](https://pheedloop.com/blog/event-data-lab-report-5)) or the leading-indicator model (0.42 + 0.643 × engagement, calibrated on 2025 — hindsight when replaying 2025, labelled as such); walk-ins at 5% of registered visitors. The default is the flat prior so the replay never uses 2025 outcomes.

---

## 8. The product

### 8.1 Tabs

- **Overview** — the finding as headline (computed, not AI), KPI stubs vs goals with pace and 7-day deltas, cumulative chart (registrations, confirmed, identified, goal step-line from the dated target versions, linear pace, visitors), people funnel plus anonymous activity (labelled “activity counts, not people”), projection or final-vs-goal table, status mix, target versions, rule-based alerts. The as-of date slider replays the campaign day by day with nothing after the date used.
- **Campaigns** — sortable table (spend, identified, registered, confirmed with matured share, expected/actual attendees, show rate, cost per lead/registration/attendee vs median, opt-out, engagement, playbook call). Click a row for why the call was made, leading indicators vs thresholds, weekly registrations and linked tasks. Attribution and show-rate model switches. Add/edit campaigns (status, planned budget).
- **Diagnose** — bottlenecks ranked by attendees lost against the median campaign; leak pools with recoverable estimates and one-click tasks; what changed (last 7/14 days vs the previous window, by campaign); engagement vs show-rate scatter with r and fit; nurture-email evidence check.
- **Decide** — playbook calls with suggested actions and “Create task”; budget-shift simulator (response curves); editable thresholds; RICE ranking of the 2027 bets.
- **Execute** — kanban (to do / in progress / blocked / done), filters, overdue against the as-of date, owner workload, decision log. Seeded with sample tasks (marked as such).
- **Plan 2027** — the target model above, live: scenario cards, funnel by channel, levers, bet contributions, capacity check, city facts, audiences, five bets, thresholds, milestones, editable assumptions and allocation, in-app simulation.
- **Data** — dataset and row counts (raw vs counted), data-health checks, forms to change spend/activity, a registration’s status, add a registration or check-in, add/change a target version; record browser with edit/delete; change log with undo; import a workbook (.xlsx) or CSVs; export the workspace or any table; reset to the original data.

### 8.2 Persistence

On claude.ai the workspace (edits, tasks, decisions, settings, plan assumptions, chat) is saved to the viewer’s private store (`db`, `data/users/<id>/workspace`) and mirrored in the browser. Imported datasets are stored in the browser (IndexedDB) and, gzip-chunked, in the viewer’s private store. Viewers who can’t write to the store (for example, without edit access) keep their changes in their browser; the status chip in the header says which applies. The original data is never modified: edits are an overlay log, so every analytic is recomputed from source rows + edits, and “Reset to original data” or Undo restores it.

### 8.3 The AI Growth Analyst

- **Grounding.** Every request carries an instruction turn with the computed context for the selected date (KPIs vs goals, target versions, projection, every campaign’s metrics, leading indicators and call with reasons, leak pools, alerts, thresholds, assumptions, task summary, team, the list of what the data does *not* contain, definitions, data-health notes) — about 18 KB. Answers that need more go through tools.
- **Tools (12, executed in the page against the live data):** `get_overview` and `get_campaigns` (any date, either attribution), `query_records` (filters, up to two group-bys, count/distinct/sum/avg/min/max/list over people, a one-row-per-person summary, interactions, registrations with status, status history, check-ins, daily marketing, campaigns, targets — deduplicated and cut at the date), `calculate` (exact arithmetic parser), `get_timeseries`, `compare_periods`, `simulate_budget_shift`, `get_plan_2027`, `list_tasks`, `propose_task`, `propose_task_update`, `get_data_dictionary`.
- **Rules it follows:** every number from context or a tool; arithmetic through the calculator; “Evidence / Assumption / Hypothesis” labels; say plainly when the data can’t answer and name the missing data (e.g., revenue, age, college, dwell time); cite the playbook when recommending; draft tasks only — the user confirms on a card, and the confirmation is fed back so follow-ups know the task exists.
- **Transparency:** each answer has “Show working” with every tool call and its result preview.
- **Demo workflow** (button in the panel): (1) jumps to 15 Mar 2025 and asks whether we’re on track and the biggest bottleneck → (2) simulates moving ₹20k from Paid Social to College Partnerships → (3) drafts a task for Arjun with the KPI to watch → you confirm → it appears on the Execute board → (4) asks for ticket revenue and average age, which the data cannot answer.
- **Good test questions:** “How many people attended both days, and how many were walk-ins?” · “Which hour on day 1 had the most first admissions?” · “What share of confirmed people from Paid Social showed up, vs Referrals?” · “Compare new registrations 1–7 Mar vs 8–14 Mar by campaign.” · “What was the cost per attendee for Creators, excluding the post-event credit?” · “Which tasks are overdue?” · “Edit: set Paid Social spend on 10 Mar to ₹50,000 (Data tab), then ask: what is Paid Social’s cost per attendee now?” · “What was the ticket revenue?” (cannot answer).

### 8.4 Architecture

One page (`index.html`, vanilla JS, no framework) + `data/campusfest2025.json` (1.46 MB, column-dictionary encoded) + `data/seed-workspace.json`. `src/engine.js` is a pure analytics module (also run in Node for tests); `src/core.js`, `views.js`, `views2.js`, `copilot.js`, `boot.js` are the UI; `build/build.py` inlines them. Charts are hand-drawn SVG. SheetJS loads only when importing a workbook.

---

## 9. Setup

**Use it on claude.ai (no setup).** Open the Growth Center link. Both artifacts are private until you share them, so share each one with reviewers. A reviewer must be signed in to claude.ai to use the analyst, which runs on their own account and asks permission the first time. If the analyst or the cloud store isn't available to a viewer, the rest of the page still works and saves in their browser. Put your name on slide 1, then download the deck as a PDF for submission.

**Standalone (public link, no sign-in).** `standalone/` contains the same page, the data, a local copy of SheetJS, `vercel.json` and `api/chat.js`, a serverless function that holds an API key and forwards one model turn at a time. The page runs the tools, so the data stays in the browser except as tool results. The function only accepts the Growth Center’s own 12 tools, and it returns Gemini’s thought signatures with each tool call, which Gemini 3 and later models require.

1. Put the *contents* of `standalone/` at the root of a GitHub repository (so `index.html`, `api/`, `data/`, `vendor/` and `vercel.json` sit at the top).
2. Import the repository into Vercel (free Hobby plan; framework preset “Other”).
3. Under Environment Variables, add `GEMINI_API_KEY` (a free key from Google AI Studio; optional `GEMINI_MODEL`, default `gemini-3.5-flash`). Alternatively add `ANTHROPIC_API_KEY` (optional `ANTHROPIC_MODEL`, default `claude-sonnet-5-5`).
4. Deploy, open the URL and ask the analyst a question. The page finds `api/chat` on its own; persistence is each viewer’s browser (localStorage/IndexedDB).

Anyone with the link can use the analyst on your key, so use a free-tier key with no billing attached and delete it after the evaluation. If an answer fails, the panel shows the provider’s error, and the function log in Vercel has the detail.

**Local.** `cd standalone && python3 -m http.server` serves the dashboard; the analyst needs the deployed endpoint (paste its URL into the analyst panel).

**Rebuild from source.** `python3 build/build.py` writes `dist/` (same page as `standalone/index.html`). Tests need Node 18+, Python 3 with Playwright, and Chrome (`export CHROME=/path/to/chrome`, or install Playwright’s Chromium): `node test/engine.test.js`, `node test/proxy.test.js`, `python3 test/ui_test.py mock`, `python3 test/standalone_test.py`, `python3 test/standalone_gemini_test.py`, `python3 test/import_test.py` (put the workbook at `analysis/Attendee_Dataset.xlsx` or set `DATASET`).

**Re-run the analysis.** In `analysis/`, with pandas and openpyxl, and the workbook at `analysis/Attendee_Dataset.xlsx`: `python3 load.py Attendee_Dataset.xlsx` (caches the sheets), then `python3 reference.py` (independent metrics at 10 dates → `reference.json`, used by the engine test), `python3 final_model.py` (2027 scenarios), `python3 sensitivity.py`, `python3 montecarlo2.py` (20,000-run simulation), `python3 attribution.py` (bet contributions), `python3 check_readme.py` and `python3 check2.py` (the figures quoted in this README). `python3 convert.py Attendee_Dataset.xlsx raw.json && python3 encode.py raw.json ../data/campusfest2025.json` regenerates the app’s data file (identical apart from its conversion timestamp).

### Package contents

| Folder | What |
|---|---|
| `standalone/` | Deployable copy: `index.html`, `data/`, `vendor/` (SheetJS), `api/chat.js` (AI endpoint), `vercel.json`, `package.json` |
| `src/`, `build/` | Source of the page (engine, views, analyst, styles) and the build script that inlines it |
| `data/` | The dataset converted to JSON (all raw rows) and the seed workspace (team, sample tasks, decisions) |
| `test/` | Engine parity, UI, import, standalone and endpoint tests |
| `analysis/` | Python scripts behind every number in the deck and this README |
| `vendor/` | SheetJS 0.18.5 and its licence |

---

## 10. Testing done

- **Engine vs independent Python reference** (pandas, written separately): identified, registrations, four statuses, spend, visitors, walk-ins, gate failures, abandoned forms, target version/budget and per-campaign identified/registrations/confirmed/attended/spend at 10 dates (before start, launch, mid-Feb, 1/14/15 Mar across the target revision, the eve and both event days, end) — **0 mismatches**.
- **Plan model parity:** JS downside/base/stretch = 2,514 / 2,967 / 3,622, identical to the Python model; bet contributions identical.
- **Figures in this README and the deck** re-derived independently in pandas from the raw workbook: data-quality counts, the per-campaign table, opt-out/engagement, the correlations and fit, the nurture-email comparison, the registration curve, the arrival shape, the paid-social fit; the weekly replay and the plan figures come from the engine. Displayed sums and RICE scores reproduce from the displayed (rounded) inputs.
- **Import:** the original `.xlsx` uploaded through the UI reproduces the shipped JSON row for row (0 differences in all 9 tables) and the same KPIs; a `targets.csv` with `+05:30` timestamps switches the target version correctly; imported data survives a reload.
- **UI (headless Chrome, desktop and 390 px phone, light and dark):** every tab renders without errors; as-of changes; data edit → spend recomputed → undo; target edit; task create → survives reload; db writes; CSV export; no horizontal overflow on phones.
- **AI plumbing (mocked model):** tools execute against live data, results feed the answer, “Show working” lists the calls, a drafted task is confirmed into the board; every tool smoke-tested (other dates, first-touch attribution, weekly series, period comparison, grouped queries, calculator, future-date and unknown-field errors, plan, dictionary). Standalone mode tested end to end: page → the real `api/chat.js` → a mock of Google’s API that rejects a tool step without its thought signature, as Gemini 3 does; Anthropic/Gemini translation and the endpoint’s guards tested offline.
- **Not tested from the build environment:** a live Claude or Gemini call (no outbound access there). Run the demo workflow once after opening the link.

---

## 11. Tools used

Claude (Opus 5.5) wrote the analysis, model, product, deck and this README in a cloud workspace. Python 3 with pandas/openpyxl (data checks, reference metrics, model, Monte Carlo), Node 22 (engine tests), Playwright + Chrome (UI tests, slide previews). Hosting, per-viewer storage, AI calls and downloads use claude.ai artifact capabilities (`db`, `user`, `sample`, `downloads`); the deck uses the Slides artifact type. Reused: SheetJS 0.18.5 (Apache-2.0) for `.xlsx` parsing, unmodified; Google Fonts (Schibsted Grotesk, Inter). Everything else was written for this project. No paid tools beyond a Claude account.

---

## 12. Known limitations

- **AI access:** on claude.ai the analyst runs on the viewer’s own Claude account and needs them signed in; viewers without write access can’t sync to the cloud (their changes stay in their browser). There is one private workspace per viewer, not a shared team board.
- **Model assumptions:** the scale elasticity of relationship channels is the largest uncertainty and can’t be measured from 2025 (they never hit diminishing returns); audience sizes for clubs, friends and ambassador peers are planning assumptions (the data has no college field); venue capacity, stay time and scan throughput need confirming.
- **Projection:** the run-rate projection misses the late surge (2025 added 44% of registrations in the last four weeks), so mid-campaign projections are conservative; the leading-indicator show model is calibrated on 2025 (hindsight when replaying 2025).
- **Leading indicators** are campaign-level correlations on 7 campaigns; early weeks have small samples and threw one false alarm.
- **Data:** synthetic; spend posts in lumps on invoice dates, so short-window cost per lead is noisy; both attribution models agree on the original data.
- **No live integrations** (ad platforms, WhatsApp, ticketing); edits and imports are how new data enters.
- **AI behaviour** depends on the model; answers were verified with a mocked model and tool tests, not with live calls from the build environment.

---

## 13. Sourced facts vs assumptions

| Sourced or measured | Assumed |
|---|---|
| All 2025 numbers (dataset) | β for relationship, organic, creator channels |
| Paid-social β 0.456 (fitted on 2025) | No-show cut 15% / 25% (anchored on Cochrane, discounted) |
| AISHE college counts, Karnataka enrolment & density | Leak-recovery shares, walk-in multiplier, scale haircut |
| Namma Metro length and ridership | Club/friend/peer audience sizes; 50% within 60 minutes |
| PheedLoop free-event no-show median (28%) | Venue cap 2,500, 4-hour stay, 240 scans/lane/hour |
| Cochrane SMS reminder effect (RR 1.14) | Effort (person-weeks) and confidence in RICE |
| WhatsApp India per-message rates | 2027 dates (two days, April 2027) and the 12-week window |

## 14. Sources

- AISHE 2021-22 district college counts — [Careers360 (PTI)](https://news.careers360.com/up-has-highest-number-of-colleges-in-country-followed-maharashtra-karnataka-aishe-report)
- AISHE 2023-24 Karnataka density and enrolment — [Deccan Herald](https://www.deccanherald.com/education/karnataka-continues-to-record-highest-college-density-in-india-past-5-years-aishe-report-4067791)
- Namma Metro length and ridership — [Wikipedia](https://en.wikipedia.org/wiki/Namma_Metro)
- Bengaluru fest footfall (Cul-Ah) — [Times of India via inkl](https://www.inkl.com/news/bengaluru-campuses-abuzz-as-college-festivals-return-in-offline-mode-after-2-years)
- Mood Indigo 2025 crowd control — [Careers360](https://news.careers360.com/iit-bombay-cancels-mood-indigo-pre-registrations-stops-entry-outsiders-crowd-chaos-seedhe-maut-concert-sonu-nigam-vicky-kaushal/amp)
- Free vs paid event no-shows — [PheedLoop Event Data Lab #05](https://pheedloop.com/blog/event-data-lab-report-5); late registrants — [#09](https://pheedloop.com/blog/event-data-lab-report-09-late-registrants-arent-flakier-their-events-are-different)
- Text-message reminders and attendance — [Cochrane CD007458](https://www.cochrane.org/CD007458/BEHAV_apointment-reminders-patients-healthcare-settings)
- WhatsApp Business API India rates — [WhAutomate](https://whautomate.com/whatsapp-business-api-pricing-india), [AiSensy](https://m.aisensy.com/blog/whatsapp-api-new-pricing/)
