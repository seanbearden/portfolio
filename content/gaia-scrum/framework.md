---
title: The GAIA Scrum Framework
version: "2.3"
status: draft for review
date: 2026-12-24
slug: framework
---

> *You reap what you sow.*

GAIA Scrum is a software development framework built for teams operating at AI-accelerated velocity. It takes its name and its core philosophy from the Earth itself: the richness of what you grow depends entirely on the quality of what you plant, tend, and nurture. Garbage in, garbage out. Rich context, rich output.

Traditional Scrum was designed for human-speed development. GAIA Scrum is designed for a world where AI agents write code, open pull requests, monitor systems, and synthesize context — and humans focus on what they do best: vision, judgment, and stewardship.

## 1. Philosophy

GAIA Scrum is grounded in four principles:

**Context is everything.** AI tools multiply whatever you give them. A well-documented, well-tested codebase with clear architectural intent produces dramatically better AI output than a messy one. This is the soil. Rich soil grows strong crops fast. Poor soil yields weak results no matter how powerful your tools are. But soil alone is not enough — the richest context comes from the Sun: the stakeholders whose vision, feedback, and reactions provide the energy that drives all growth.

**Humans do judgment. AI does labor.** The bottleneck in AI-accelerated development is no longer writing code — it is making good decisions about what to build, how to build it, and whether what was built is correct. GAIA Scrum structures the team around that reality. Between vision and execution sits a critical translation layer: converting human intent into terms that AI systems can consume effectively. This translation — performed by the Scientist — is what separates productive AI-assisted teams from teams that simply have AI tools available. Humans stay in the loop by design, not by default: approving and merging are human acts — any auto-approval a crop allows for low-risk changes (Section 4.4) is a rule people set and can see — and the farm does not automate around them; where the gate matters it is enforced in tooling rather than left to habit. Judgment also rests on understanding, and at AI speed understanding has to be renewed continuously (see Section 9, Expertise Drift).

**Speed requires rhythm, not rigidity.** GAIA Scrum keeps the sprint's cadence and drops its scope commitment. A short, fixed ceremony cycle supplies the rhythm, and work is pulled through it continuously. Above the cycle sit harvests: dates agreed with the Sun on which real use begins. Scope, not the date, is what flexes.

**We are Stewards of the Sun.** Every role on the farm exists because the Sun shines. The stakeholders who fund, direct, and use the product are the energy source that makes the work possible and gives it purpose. This is not a platitude — it is the organizing commitment of the entire framework. A developer who resists a stakeholder's direction because it conflicts with their own preference has forgotten why they are farming. A Scientist who builds infrastructure that does not serve the product's users has forgotten who the harvest is for. Stewards of the Sun do not merely acknowledge stakeholders — they orient every decision around serving them, because the Sun defines what matters. The farm exists for the Sun. Not the other way around.

### Who GAIA Scrum Is For

GAIA Scrum assumes a Sun invested in the product: stakeholders who bring vision and ideas, react to working software, and rule on what matters when asked. The Sun may be several people, at least one of whom (the principal Sun) holds the vision. Context mining, direct sunlight and the harvest dates the Sun agrees in Section 5 all presuppose that participation. A stakeholder who only places an order and waits for delivery supplies no energy, and the framework has no substitute for it. A farm without such a Sun is running an adapted framework and says so on day one; if the Scientist or Seedkeeper stands in the Sun's seat, that is a named adaptation with a cost, because the same people then both supply and filter sunlight. An invested Sun who is absent for a while is a different case (Section 4.1, An Invested Sun).

### What This Document Rests On

GAIA Scrum is a field report from one farm: a small team of Stewards, several crops, one Scientist, and a record that is months long, not years. No crop on that farm has yet completed a harvest review. The ideas may travel; the evidence so far does not prove that they do. This public version leaves out the farm's own figures and events.

For that reason each rule carries a **status mark**:

- **Practiced** — the farm does this, and its records show it.
- **Practiced in part** — some of the rule is in use; the mark says which part.
- **Designed** — written on purpose and not yet in use, or not yet through one full run.
- **Proposed** — an idea no farm on record has tried.
- **Claimed** or **no evidence on record** — the farm believes it does this, and nobody has checked.

A subsection with no mark has not been checked either way. The marks are updated at each revision (Section 13, How the Framework Changes).

## 2. The Farming Analogy

GAIA Scrum uses farming as its conceptual foundation because farming is intuitive, timeless, and maps cleanly to the realities of AI-assisted software development.

| Farming Concept | GAIA Scrum Equivalent |
|---|---|
| Sun | Stakeholders — the energy source that drives all growth, provides context, and defines purpose |
| Crops | Products — a single farm can grow multiple crops under the same Sun |
| Soil | Codebase quality, documentation, test coverage, context richness |
| Seeds | Epics and refined issues ready to be planted into a cycle |
| Planting | Starting a seed in a cycle |
| Tending | Active development — pruning bad code, staking weak logic, reviewing growth |
| Harvest | The Sun putting the crop to real use (a launch, a cutover, a parallel run) and the validation that proves it ripe |
| Harvest record | The Sun's agreed date, review date and committed scope for a crop |
| Fallow | Tech debt reduction, refactoring, rebuilding soil health |
| Endless Summer | The Sun steering so closely that no harvest date holds and no fallow can be scheduled |
| Rain | Normal bug flow — healthy, expected, enriches the soil when properly managed |
| Drought | Absence of discovered bugs — a warning sign of monitoring gaps, not health |
| Flooding | Bug storm — volume exceeds capacity, requires diverting from growth to drainage |
| Earthquake | A major, unavoidable shift — large feature request, architectural change, significant overnight AI output |
| Canopy | The Seedkeeper's filtering of stakeholder input into absorbable scope |
| Context Mining | Refining raw stakeholder ore into actionable soil nutrients |
| Cross-Pollination | Stewards rotating between products, carrying Farmer workflow knowledge across crops |
| Farmers | AI coding agents doing the plowing — working autonomously from triage or directed by a Steward |
| Stewards | Human developers tending the growth — Stewards of the Sun |
| Seedkeeper | Long-term vision holder, planning what gets planted; the canopy that filters sunlight |
| Weatherkeeper | The AI monitoring system — tireless, always watching, classifying bug severity |
| Scientist | The role that turns wild growth into agriculture — translating human intent for AI systems, designing the farm's infrastructure, mining context, and cultivating the conditions for compounding productivity |

The core insight: **human beings once survived by living off the Earth directly, before farming**. GAIA Scrum is about learning to farm the AI — to cultivate conditions where AI output is maximally productive, and human effort is focused on what machines cannot do. But no farm exists without the Sun. The stakeholders who fund, direct, and consume the farm's output are the energy source that makes everything else possible. Everyone on the farm is a Steward of the Sun.

### A Note on Language

The farming analogy serves two purposes: it makes the framework memorable, and it provides a shared vocabulary for talking about concepts that engineering culture often treats as afterthoughts — soil health (documentation), fallow (tech debt), rain (normal bugs). These terms carry weight precisely because they reframe how teams think about their work.

But farming language is for strategy and structure, not for operational communication. When a containerized service is cascading failures at 2 AM, the team should be talking about incident severity levels and runbooks, not "precipitation intensity" and "drainage." The analogy exists to shape how the team *thinks* about its development lifecycle. It is not a vocabulary that replaces standard engineering terminology in daily operations.

Throughout this document, when the farming analogy illuminates a concept, we use it. When plain engineering language is clearer, we use that instead. Teams adopting GAIA Scrum should do the same — use the metaphor to teach the philosophy, then let it fade into the background as the practices become instinctive.

## 3. Glossary at a Glance

A quick-reference card for teams onboarding to GAIA Scrum. Use this to decode the farming vocabulary; use standard engineering terms in daily operations.

| GAIA Term | Engineering Equivalent | One-Line Definition |
|---|---|---|
| Sun | Stakeholders | The energy source — executives, clients, users who fund and direct the work |
| Seedkeeper | Product Owner | Owns the backlog, plans what gets built, regulates scope |
| Scientist | Tech Lead and Scrum Master | Translates vision into AI-executable work, designs infrastructure, cultivates soil |
| Stewards | Developers | Human judgment layer — review AI output, write tests, make architectural calls |
| Weatherkeeper | Monitoring and triage automation | Automated monitoring, triage, alerting, and shift handoff system |
| Farmers | AI Coding Agents | Write code, open PRs and implement issues, autonomously from triage or directed by a Steward |
| Soil | Codebase Context Quality | Documentation, tests, ADRs, inline comments — everything AI reads |
| Seeds | Refined Issues / Stories | Work items ready to be implemented, validated for AI-readiness |
| Canopy | Scope Filter | The Seedkeeper's work of keeping new requests from silently displacing the harvest scope |
| Harvest | Go-live milestone | The point at which the Sun starts relying on something new: a launch, a cutover, a parallel run, a pilot |
| Harvest Window | Go-live and release validation | From the date real use begins to the harvest review; fixes and the remaining scope land |
| Harvest Scope | Committed release scope | What the Sun was promised for the harvest date; it changes only by a trade the Sun agrees |
| Cycle Backlog | Product backlog | Everything outside the harvest scope; re-prioritised by the Seedkeeper at every Planning |
| Fallow | Tech Debt Sprint | A dated period of soil work with no new features, called on evidence |
| Endless Summer | Continuous reprioritization | A crop whose agreed work changes too often for dates or fallow to hold; legitimate when the Sun chooses it |
| Fallow Debt Ledger | Deferred-maintenance register | The soil work an Endless Summer has postponed, with its cause, its size and what it costs each cycle |
| Maintenance | Sustaining mode | A live, feature-complete crop with no harvest ahead; it keeps an always-on floor and a budgeted share of capacity |
| Rain | Normal Bug Flow | Healthy discovery of issues — drizzle (low) through flooding (critical) |
| Drought | Bug Silence | Warning sign — no bugs surfacing usually means monitoring gaps |
| Earthquake | Major Disruption | Large overnight AI output, urgent feature request, architectural shift |
| Context Mining | Stakeholder Intel Extraction | Turning meeting transcripts and feedback into actionable work items |
| Cross-Pollination | Developer Rotation | Stewards carrying workflow knowledge between products |
| Soil Degradation | Context Debt | Declining documentation, test coverage, or AI output quality |
| Expertise Drift | Knowledge Gap at AI Speed | The standing gap between what the system does and what its people understand, managed every cycle |
| Conveyor | Refinement Session (Product Owner + Tech Lead) | The Seedkeeper and Scientist's mid-cycle working session that turns rulings and requests into seeds with AI-executable context |
| Questions for the Sun | Stakeholder Q&A | Developers' business-logic questions, captured all week and asked in meetings — a small fixed budget in the Review, or a session of their own — never sent to stakeholders as a written questionnaire |
| Standing Reports | Automated Scan and Monitoring Output | Tool-generated findings that arrive as weather; actionable ones become tracked issues |

## 4. Roles

GAIA Scrum defines six roles. Three are human. Two are AI. One is external. All six are necessary. The roles are not rigid boxes — they exist on a spectrum, and individuals may operate across multiple roles depending on context and need. Think of them as a Venn diagram, not an org chart.

All of them — every role, without exception — are Stewards of the Sun.

### 4.1 The Sun

*External role. Maps to Stakeholders.*

The Sun is not part of the farm. The Sun is the reason the farm exists.

Stakeholders — executives, clients, users, business owners — are the energy source that drives all growth. Without sunlight, nothing grows. No amount of rich soil, diligent Stewards, or capable Farmers matters if the Sun does not shine on the farm. The Sun provides the direction, the urgency, the funding, and ultimately the purpose that makes the work meaningful.

You can count on an invested Sun to rise tomorrow (Section 1, Who GAIA Scrum Is For). Stakeholders will always care about their product. They will always have expectations, desires, and feedback. This is not a burden — it is the most reliable energy source the farm has. A team that forgets the Sun is planting crops in the dark.

#### Stewards of the Sun

GAIA Scrum teams are Stewards of the Sun.

This is not metaphorical window dressing — it is the central commitment of the framework. Every decision, every automation, every season of work exists to serve the stakeholders whose vision and investment make the farm possible. The Seedkeeper plans what to plant *for* the Sun. The Scientist builds infrastructure that produces what the Sun wants to see. The Stewards tend growth that will be *harvested for* the Sun. The Farmers execute work that ultimately serves the Sun.

Developers naturally develop their own vision for how a product should evolve. This is healthy — it shows engagement, ownership, and craft. But it becomes destructive when a developer's preferred direction conflicts with what the Sun requires, and the developer treats the stakeholder's needs as an interruption rather than as the energy that sustains the entire operation. A Steward of the Sun does not resent stakeholder feedback. They seek it, because it makes their work meaningful.

This does not mean the Sun is always right about *how* to build something. The Seedkeeper filters sunlight into what the farm can absorb — deciding planting order, managing scope, and protecting the team from overexposure. The Scientist determines how the Sun's requirements translate into executable work. But the Sun is always right about *what matters*, because the Sun defines what matters. That is not a limitation. That is the job.

Being a Steward of the Sun means asking, before any significant decision: *does this serve the people the farm exists for?* If the answer is no, the decision needs to be reconsidered — no matter how elegant the engineering or how satisfying the technical challenge.

#### The Sun as Context Source

The Sun is the richest source of raw context the farm has access to. Every interaction with stakeholders — meetings, reviews, feedback sessions, emails, chat conversations — contains unrefined context that, when properly mined, feeds the soil more effectively than any other input.

**Stakeholder meetings are recorded and transcribed.** These transcripts are not passive records — they are ore. They contain:

- Implicit priorities that stakeholders express through emphasis, repetition, and emotional weight
- Business context that never makes it into written requirements
- Reactions to existing features that surface gaps the team did not know existed
- Language and terminology that reveals how stakeholders actually think about the product — which often differs from how the team thinks about it
- Conflicts between stakeholders that signal competing priorities the Seedkeeper must resolve

The Scientist owns the process of mining this context (see Section 10: Context Mining). Items are extracted from transcripts with AI tools and then corrected by a person against the source before anything becomes a seed, a soil amendment or a weather forecast.

#### Direct Sunlight

*Status: no evidence on record for ride-alongs, rotations or walkthroughs.*

The canopy regulates scope — it does not block all light from reaching the ground.

A common misread of the Sun metaphor is that stakeholders should be kept at arm's length, strictly filtered through the Seedkeeper, with the team receiving only processed directives. This is wrong. Modern product development thrives on continuous, messy collaboration between builders and users. The Seedkeeper's canopy exists to prevent scope disruption during committed work — it does not exist to prevent the team from understanding the people they are building for.

GAIA Scrum encourages direct sunlight through structured channels that do not disrupt the harvest commitment:

- **Steward ride-alongs** — Stewards periodically join stakeholder calls, support sessions, or user research as observers. They do not take on action items; they absorb context that makes their judgment sharper.
- **Open-door Reviews** — The cycle Review is not a presentation delivered to the Sun. It is a working session where stakeholders interact with the product while the team watches and listens. The harvest review (Section 5.3) is the go/no-go that closes a harvest window; it is not the only time the Sun touches the product.
- **User-facing rotations** — During fallow, and at a regular interval otherwise, Stewards spend time in support channels, directly seeing how users experience the product. This context is impossible to mine from transcripts.
- **Scientist-Sun sessions** — The Scientist meets directly with stakeholders when technical decisions have product implications. The Seedkeeper does not need to mediate every conversation — only scope-changing ones.
- **Operator walkthroughs** — The people who run the business today show Stewards how a workflow actually happens, on real files and real cases. This is where the domain is learned (see Section 11).

The principle is simple: the canopy protects the team's committed work from scope changes. It does not protect the team from understanding their users. A Steward of the Sun who has never spoken to a user is not truly serving the Sun — they are serving an abstraction of the Sun. Teams that restrict all stakeholder contact to the Seedkeeper will produce technically correct software that misses the point.

Engagement runs at the pace of development. At AI speed an understanding a week old can already be wrong, so Stewards need a path to a stakeholder answer inside every cycle, not only at planning or at the harvest review (Section 7, Questions for the Sun). The canopy still governs scope: frequent engagement brings context and answers, not new commitments, and each touch is kept cheap because the Sun's time is the scarce resource.

#### Sunlight Regulation

*Status: designed. The trade rule is new in v2.2 and untested. The earlier rule, holding requests for a later season, did not hold in practice.*

Too much sunlight burns crops. A stakeholder who demands constant changes to committed scope, who adds scope after commitment, or who treats every idea as urgent — this is overexposure, and it kills growth just as surely as darkness does.

The Seedkeeper is the farm's canopy — filtering scope-changing requests into what the team can absorb. A new request goes to the cycle backlog, where it can be planted in the next cycle. If it would displace harvest scope, it is put to the Sun as a trade: the Sun names what moves out, or moves the date knowing the cost (Section 5.2). The canopy does not hold requests back for later. It keeps a new request from silently displacing the harvest.

The Scientist supports this regulation by making the filtering visible. When a stakeholder requests a change to harvest scope, the Scientist can articulate the cost: what work gets disrupted, what the team loses by replanting now versus waiting. This makes the Seedkeeper's filtering decisions defensible and transparent to the Sun. Because each crop runs to a harvest date (Section 5), such a request is weighed against that date: the canopy's answer names which seed moves and whether to ask the Sun to move the date.

The canopy handles requests one at a time. When they come so often that no date holds and the soil gets no turn, the farm stops regulating each one and asks the Sun which it wants: to keep steering closely, with the cost on record, or to let agreed work finish (Section 5.7, Endless Summer).

#### An Invested Sun

*Status: designed. The provisional mark has been used once.*

The Sun's engagement varies from week to week. Stakeholders miss a Review or are away for a stretch, and the farm cultivates their participation rather than assuming it: decisions are pre-drafted to a yes or a no, and working software on real data is what the Sun is asked to react to, because that is what draws a reaction. When the Sun is absent, the Scientist or Seedkeeper carries the Sun's known intent as a provisional ruling, marks it as provisional, and brings it to the next Review the Sun attends for ratification. A provisional ruling keeps work moving; it never becomes the Sun's decision until the Sun has seen it, and it never sets or moves a harvest date on its own.

#### What the Sun Does Not Do

- Dictate implementation details (the Sun says *what*, not *how*)
- Manage the farm directly (the Seedkeeper mediates scope)
- Override harvest scope without acknowledging the cost

**Key behavior:** The Sun provides energy, context, and purpose. The farm exists to serve the Sun. Every role should operate with this truth visible — not as subservience, but as alignment. A farm that forgets its Sun is farming for no one. But a farm that never lets sunlight touch the ground directly grows pale, shallow-rooted crops.

### 4.2 The Seedkeeper

*Human role. Maps primarily to Product Owner.*

The Seedkeeper thinks in harvests and years, not cycles. They are responsible for the long-term health and direction of the farm — deciding what gets planted, in what order, and why. They hold the vision so that individual cycles of growth compound into something meaningful over time. Critically, the Seedkeeper acts as the farm's canopy — absorbing the Sun's energy and regulating which scope-changing requests reach the harvest scope. Each product has a Seedkeeper who owns that crop's backlog and relationship with the Sun. One Seedkeeper may cover several crops; a separate Seedkeeper per product is proposed, and no farm on record has run it.

**Responsibilities:**

- Maintain and refine the product backlog at the epic level
- Think 5+ cycles ahead, identifying risks and dependencies early
- Break epics into plantable seeds — issues specific enough for Stewards and Farmers to act on
- Keep long-horizon thinking separate from current-cycle planning
- Enrich the soil with vision and context so growth conditions remain strong
- Collaborate with the Scientist at Planning and in the Conveyor to validate that planned work is structured for AI execution
- Regulate scope exposure — protect the harvest scope from unpriced changes while ensuring the Sun's priorities are always reflected in the backlog
- Facilitate direct sunlight channels — ensure Stewards and the Scientist have opportunities to interact with stakeholders without creating scope disruption
- Participate in context mining by reviewing extracted stakeholder insights and aligning them with the product roadmap

**What the Seedkeeper does not do:**

- Manage daily tending or individual developer work
- Handle reactive weather events
- Make real-time architectural judgment calls (that belongs to the Scientist)
- Determine how work should be structured for AI consumption (that belongs to the Scientist)
- Block all direct communication between the team and stakeholders (the canopy regulates scope, not contact)

**Key behavior:** The Seedkeeper surfaces what matters for the *next* cycle at Planning, not what matters in five years. Long-term thinking feeds the backlog continuously; it does not contaminate ceremony planning with work that cannot be acted on now. Before seeds reach the Stewards, the Seedkeeper and Scientist align on feasibility and AI-readiness. The Seedkeeper always remembers that what gets planted must serve the Sun — internal enthusiasm for a technical direction is not a substitute for stakeholder alignment. The Seedkeeper is the first Steward of the Sun.

### 4.3 The Scientist

*Human role. Holds the Scrum Master's accountability and a technical lead's. Status: practiced.*

#### Why the Scientist Exists

Nature grows things without human intervention. Grass grows, trees grow, ecosystems sustain themselves on cycles that require no management. A team without a Scientist can still ship software with AI tools — Farmers will produce output, Stewards will review it, and features will get deployed. It works. But it is wild growth: unoptimized, unpredictable, and entirely at the mercy of whatever the environment produces.

Agriculture was the moment humanity stopped foraging and started cultivating — understanding the soil, selecting crops, rotating what gets planted, amending nutrients, and controlling pests to produce predictable, compounding yields. The Scientist is what makes GAIA Scrum *farming* rather than gathering whatever AI happens to produce. Without them, the team is foraging. With them, the team is farming.

This distinction matters most when things appear to be working fine. Wild growth looks productive until the soil depletes, yields become unpredictable, and the team cannot explain why AI output has degraded. The Scientist is the role that sees this coming and prevents it.

#### What the Scientist Actually Does

The Scientist operates at the boundary between human intent and machine execution. The role encompasses six distinct functions:

**1. Translation**

The Seedkeeper writes epics and issues in human terms — business goals, user outcomes, product direction. But this is not what Farmers need. AI agents need structured context: where in the codebase the work lives, what patterns to follow, what logging standards to apply, how to make output observable and debuggable.

The Scientist takes the Seedkeeper's seeds and prepares the planting conditions. The seed is the *what*. The Scientist defines the *how* in terms that AI systems can consume effectively. This includes rewriting and interpreting planned work so that it maps cleanly to architecture, cloud infrastructure, and the conventions that produce consistent Farmer output.

**2. Systems Design**

The Scientist designs and maintains the infrastructure that makes AI-assisted development productive:

- Structuring logging and observability so the Weatherkeeper can parse failures automatically
- Designing scaffolding patterns so Farmers produce consistent, reviewable output
- Building and maintaining the AI workflows, automation loops, and CI/CD systems that connect all roles
- Defining the conventions that allow Stewards to review AI output efficiently
- Ensuring cloud architecture supports the debugging and monitoring the team depends on

This is the manufacturing function — producing the tools and infrastructure that everyone else on the farm uses. When this work is done well, it is invisible. Nobody notices good soil until it is gone.

The governing principle is DRY — Don't Repeat Yourself — applied not just to code, but to the entire farm's operations. Every time a human has to repeat an action — pinging a reviewer about a PR, manually checking test results, copying context between tools — that is a signal the Scientist should automate. If you find yourself saying the same thing in chat twice, the third time should be a workflow.

DRY applies to explanations and rulings as much as to actions. An explanation given twice, a correction repeated, a ruling the Sun has to restate: each is a signal that something upstream is missing — a record every role and agent reads, a signal that reaches a watched surface with an owner, or a rule encoded where the work happens. The fix follows that order: write it once in the shared record; make the signal visible and owned; and when prose does not hold, turn the rule into a check, a hook or a skill, because a rule the farm cares about is enforced in tooling, not in a sentence. Repeated fixes are a system fault, not a person's.

These automations compound. A notification that fires when a PR is assigned to a reviewer means the Weatherkeeper can now track review turnaround time. That turnaround data feeds into soil health metrics. Those metrics inform Planning. One small automation seeds the next. The Scientist sees these connections and builds them deliberately, turning isolated manual tasks into an interconnected system where each workflow generates data and context that other workflows consume. Over time, the farm runs itself more and more — not because the humans do less thinking, but because they stop doing repetitive communication and coordination that machines handle better.

**3. Knowledge Externalization**

The Scientist's most important long-term responsibility is making themselves replaceable. The institutional context that lives in the Scientist's head — architectural rationale, historical decisions, the *why* behind system design — must be systematically externalized into the soil:

- Architectural decision records explaining major design choices
- Inline code documentation that explains *why*, not just *what*
- Workflow documentation that allows any Steward to understand how the AI systems operate
- Context-rich issue templates that encode the translation patterns the Scientist applies
- Per-product business logic documentation that enables Steward cross-pollination (see Section 11)

The Scientist is the role most responsible for soil health. Every piece of knowledge they externalize makes the soil richer, the Farmers more effective, and the team more resilient.

**4. Context Mining**

The Scientist owns the process of refining raw stakeholder context into actionable intelligence. Every interaction with the Sun — meetings, harvest reviews, feedback sessions — produces unrefined ore that must be extracted, categorized, and integrated into the soil. This is the refinery that turns the Sun's energy into soil nutrients.

The Scientist builds and maintains the context mining process: AI-assisted extraction of transcripts, categorization of what was extracted into seeds, soil amendments, weather forecasts and backlog refinements, and a human gate at which the Scientist reconciles the output against the source before it becomes soil. The Scientist's ongoing responsibility is the quality of that gate and the tooling that feeds it — tuning prompts, correcting misreads, and pushing the reading further into automation while keeping the judgment. The full context mining process is described in Section 10.

**5. Facilitation and Flow** *(Status: practiced)*

The Scientist is accountable for the process itself: that each ceremony happens and does its job, that impediments are removed, and that the farm keeps improving how it works. The Weatherkeeper detects an impediment. A person removes it.

In practice the Scientist prepares the Review and the Retrospective with the Seedkeeper, keeps carry-overs from lapsing, follows up on signals nobody answered, and coaches the questions Stewards ask and the instructions they write to Farmers. This is the accountability a Scrum Master holds, and GAIA Scrum gives it to a person. The Weatherkeeper takes the operational half of that job (watching flow, detecting problems, keeping everyone informed) and nothing more.

Facilitating is not the same as filling the room. A Retrospective in which the Scientist does most of the talking has stopped being the team's (see The Load and the Bus Factor).

**6. Farm-Level Arbitration** *(Status: practiced)*

Stewards are shared between crops, so two crops will sometimes claim the same people in the same cycle. Someone with a view across the farm has to choose, and the Scientist is the one role with that view. The Scientist makes the call in the open, states what each crop gives up, and records it in the cycle record. The Sun can overrule it at the next Review.

This is a decision about capacity between crops. The order of work inside a crop stays with that crop's Seedkeeper.

#### What Makes the Scientist Different

The Scientist does not have a fixed position in the Venn diagram — they operate wherever their knowledge is most needed. They can write production code in the morning, review an architectural decision at noon, and design a new automation workflow in the afternoon. This fluidity is a feature, not a dysfunction, but it requires the framework to keep the role from becoming a bottleneck.

Unlike the other roles, the Scientist's value is in *judgment applied to systems*, not to individual features or issues. They think about how the whole farm operates — not what gets planted this cycle, but whether the irrigation system works, whether the soil testing is accurate, and whether the tools the Stewards are using are the right ones. In multi-product farms, the Scientist is the connective tissue — the one role that sees across all crops and ensures shared infrastructure serves every product.

#### The Magician Anti-Pattern

Because the Scientist provides AI tools, builds automations, and operates across every layer of the system, they will naturally become viewed as a magician — someone whose work appears powerful but incomprehensible. This is the single greatest risk to the Scientist role and to the team.

The magician pattern emerges when the Scientist operates outside the planning structure. They push changes at all hours, replace workflows without warning, update tooling without documentation, and move so fast that the rest of the team cannot interpret what happened or why. The work gets done — often a tremendous amount of it — but the Stewards are left investigating changes they did not expect, reverse-engineering decisions they were not part of, and trying to disprove what looks like magic rather than focusing on their own tending.

This creates two compounding problems. First, the Scientist becomes undervalued because no one can see what they actually do — only the effects, which look effortless or mysterious. Second, the team becomes dependent on magic they cannot reproduce, which is the opposite of rich soil.

The antidote is operating within the planning structure. The Scientist must:

- Surface their intended changes at Planning so the team knows what is coming
- Communicate what changed and why when they touch shared systems — not after the fact, but as part of the work
- Treat their automations and tooling changes as seeds that go through the same cycle as feature work: planned, planted, tended, harvested
- Resist the urge to silently fix everything they see, even when they could do it faster alone
- Show how they read the farm (see Section 8, Operational Transparency)

A Scientist who operates transparently is valued as an engineer. A Scientist who operates invisibly is dismissed as a magician — or worse, resented as one. The framework exists to prevent this. The Scientist's work is not magic. It is agriculture. But it must be visible agriculture, or the team will never learn to farm for themselves.

#### The Scientist-Seedkeeper Dynamic

The Seedkeeper plans what should be built. The Scientist determines how it can be built by AI. This interaction is one of the most important in GAIA Scrum and it must happen before seeds reach the Stewards.

The Seedkeeper thinks in terms of ideal outcomes — features, user experiences, long-term product direction. These plans are often correct at the vision level but impractical at the implementation level when AI agents are doing the execution. The Scientist acts as the AI-feasibility filter: reviewing planned work and reframing it for how AI systems will actually consume and implement it.

This often means proposing a simpler approach that achieves most of the goal with AI-friendly implementation, then tightening later when needed. It means identifying work that would become a purely human task if implemented as specified, and restructuring it so Farmers can handle it. It means saying "this is architecturally sound but the AI will struggle with it — here is an alternative that gets us eighty percent of the way and can be refined in a later cycle."

This conversation stays between the Scientist and the Seedkeeper. If Stewards are involved too early, the human tendency takes over: a developer sees a problem they could solve manually and volunteers to just do it. This undermines the AI-first principle that GAIA Scrum depends on. Every task that defaults to a human because "it's easier" is a missed opportunity to enrich the soil — to build the patterns, templates, and context that would allow AI to handle similar tasks in the future.

The AI-first principle does not mean AI does everything. It means the default assumption is that work should be structured for AI execution, and human intervention is the exception that requires justification — not the other way around. The Scientist-Seedkeeper conversation is where this principle gets enforced before it reaches the team. The conversation's scheduled home is the Conveyor (Section 7). A settled seed goes through triage (Section 4.5) to an autonomous Farmer; a seed that needs judgment along the way goes to a Steward to direct (Section 4.6).

#### What the Scientist Does Not Do

- Manage daily tending or individual developer work
- Handle routine weather events (the Weatherkeeper routes them and Stewards answer them)
- Set product direction or order a crop's backlog (that belongs to the Seedkeeper); deciding which crop gets shared Stewards is farm-level and is the Scientist's
- Rubber-stamp AI output (review belongs to the Stewards)
- Override the Sun's priorities with personal technical preferences
- Hold any duty alone: every recurring duty has a named second (see The Load and the Bus Factor)

#### The Load and the Bus Factor

The Scientist is the most loaded role in the framework and the hardest to replace. On the one farm with a record, every ceremony leans on the Scientist. That is a bus factor of one. The framework names it instead of designing it away on paper. *(Status: practiced, and a known weakness.)*

**What the Weatherkeeper takes, and what it does not.** The Weatherkeeper takes monitoring, severity classification, triage, routing and shift briefs. It does not take translation, the human gate in context mining, facilitation, arbitration or coaching. Those stay with a person, and investing in the Weatherkeeper does not shrink them. A Scientist who feels overloaded may be doing work the Weatherkeeper should do, or may simply be carrying the human half of the role. Check which before building more automation.

**The recurring duties.** *(Status: practiced, except where marked.)*

| Duty | When | Named second |
|---|---|---|
| The Conveyor with the Seedkeeper | Once a cycle | None: if it is skipped, translation leaks into every other ceremony |
| Gate on mined context | After every stakeholder meeting | The Seedkeeper, for rulings |
| Preparing the Review and the Retrospective | Every cycle | The Seedkeeper chairs the Review; a Steward facilitates the Retrospective in rotation *(designed)* |
| Getting questions for the Sun ready to ask | All week | The Seedkeeper |
| Capacity calls between crops | As they arise | The principal Sun, at Planning |
| Coaching questions and Farmer instructions | Continuous | Senior Stewards |
| Tuning triage and the Weatherkeeper | Every cycle; deeper in fallow | A Steward in training *(designed)* |
| Reporting the fallow debt ledger to the Sun | Every Review while the ledger has open entries *(proposed)* | The Seedkeeper |
| Architecture review | As needed | Senior Stewards |

No measured figure for the weekly load exists yet. A farm adopting GAIA Scrum should plan for the Scientist's process duties to be a large part of a senior person's week, and should measure it.

**Three guards.** *(Status: designed. None has run.)*

1. **Named seconds.** Every duty in the table has a second who has done it at least once. Each crop has at least two people who can merge and release.
2. **The absence test.** Once per harvest, a full ceremony cycle runs without the Scientist. What stalled is logged, and each item becomes soil work: a record to write, a signal to assign, or a duty to hand over.
3. **The talk-time signal.** The Weatherkeeper reports each role's share of talking time in the Retrospective from the transcript. A Scientist who holds most of it is a signal to change who facilitates.

**One Scientist is a design choice.** A single Scientist gives the farm one coherent view across crops, and costs it resilience. The framework makes that trade knowingly. The mitigation is soil and teaching, described below, and the three guards above.

**The real bus factor mitigation is soil, not headcount.**

The Scientist's knowledge externalization function is not a nice-to-have — it is the primary mechanism that makes the role survivable. Every architectural decision record, every documented workflow, every context-rich issue template, every piece of inline documentation that explains *why* — all of it is the Scientist encoding themselves into the soil so that the farm can function without them.

But documentation alone is not enough. The Scientist's deepest bus factor mitigation is **teaching the discipline of science itself** to the Stewards. This is not about creating backup Scientists — it is about raising the entire team's ability to think systematically about the farm. A Steward who has learned to ask "Is this an erosion pattern or a one-off?" and "Should this be automated instead of manual?" is a Steward who can absorb Scientist responsibilities incrementally. Over time, the gap between the Scientist and a senior Steward should narrow — not because the Scientist does less, but because the Stewards do more. That teaching includes the tools themselves: everyone who directs agents learns, continuously and in a structured way, how agents get their context, what enforces a boundary, which instrument fits a task, and how to check agent output; what each person learned is shared at the Retrospective so it reaches the soil. Helping the whole team keep pace with the tools is how the farm keeps humans in the loop by design (Section 1), and it means that more than one person — Stewards as well as the Scientist — understands the technical side of every crop the farm grows.

This is the spirit of science, not magic. A magician hoards knowledge because their power depends on mystery. A scientist shares knowledge because their value depends on the system working without them. The Scientist who teaches every Steward to think scientifically is building the most resilient farm possible — one where the soil is so rich and the team so capable that losing the Scientist is a setback, not a catastrophe.

Over time, this enriched soil and scientific culture produce more capable Stewards. A Steward who has worked in a well-documented codebase, used well-designed AI workflows, and absorbed context from thoroughly externalized knowledge is not the same Steward who joined the team a year ago. They have been apprenticed — not through a formal program, but through the quality of the environment the Scientist built and the thinking discipline the Scientist modeled. When the soil is rich enough, any senior Steward can step into the Scientist role because the knowledge is in the system, not in someone's head.

Teams should actively track how dependent they are on the Scientist's personal knowledge. If the Scientist's absence would cause an earthquake, the soil is not rich enough. The answer is not to hire a second Scientist — it is for the current Scientist to externalize faster and teach more deliberately.

**Scaling the Scientist role.** *(Status: proposed.)* As a rule of thumb, beyond about eight Stewards or three crops the duties in the table outgrow one person. Hand whole duties to a senior Steward, starting with the ones that have a named second, and keep cross-cutting architecture and farm-level arbitration with the Scientist. The risk is not having one Scientist. The risk is one Scientist whose duties nobody else has ever done.

**Key behavior:** The Scientist evaluates the health of the soil at every point in a crop's life — determining what nutrients are needed, what protections to apply, and what adjustments will keep future seasons productive based on what the Seedkeeper has planned. They take theory and test it against the actual state of the system. They mine the Sun's energy into usable context. They train others in the discipline of farming. They are the role that turns wild growth into agriculture.

### 4.4 The Stewards

*Human role. Maps primarily to Developer. Stewards of the Sun.*

Stewards are the human farmers of the modern age. AI agents (Farmers) do the plowing — writing code, opening pull requests, implementing straightforward issues. Stewards tend the growth — making judgment calls the AI cannot, catching what Farmers miss, and ensuring the quality of what gets harvested.

The name is not accidental. Stewards are stewards in two senses: they steward the codebase — tending its growth, maintaining its health — and they are Stewards of the Sun, orienting their work around the stakeholders the farm exists to serve.

**Responsibilities:**

- Review AI-generated pull requests and request changes when output is weak
- Handle issues that require human judgment, business context, or architectural reasoning
- Write and maintain end-to-end tests that validate real user outcomes
- Cross-train across products to enable rotation when needed (see Section 11)
- Self-discover in the codebase using AI tools before escalating to the Scientist
- Participate in shift handoffs by reviewing Weatherkeeper context briefs
- Strengthen soil during fallow — refactoring, documentation, test coverage
- Participate in direct sunlight channels — ride-alongs, user-facing rotations, open-door Reviews, operator walkthroughs
- Answer the Weatherkeeper's signals for their crop (see Section 4.5)
- Write instructions to Farmers where the team can see them, so the craft can be coached

**What Stewards do not do:**

- Manually poke around staging looking for bugs (they write E2E tests instead)
- Simplify or strip tests to make them pass
- Wait to be unblocked — they self-serve with AI tools first, then ask the Scientist
- Volunteer to manually implement work that should be structured for AI execution
- Treat the Sun's priorities as interruptions — Stewards of the Sun seek stakeholder context, they do not resist it

**Key behavior:** A Steward's primary value is judgment. When a Farmer produces output, the Steward's job is to evaluate it critically — not rubber-stamp it. Requested changes that genuinely improve the code are more valuable than passive approvals (Section 7, Measuring the Farm, says how the farm counts them). When a Steward encounters a task they could do manually but that should be AI-executable, they flag it to the Scientist rather than just doing it — this is how the soil gets richer over time. Over seasons, the richest soil produces the strongest Stewards — and a senior Steward who has grown in well-tended soil is exactly the person who can step into the Scientist role if the need arises.

**Managing review volume.** In a healthy farm, Farmers produce a high volume of pull requests. If Stewards are reviewing every PR with the same depth, their cognitive load becomes the bottleneck that moves the harvest date (see Section 5.4). The Scientist should actively automate the review pipeline to protect Steward capacity: the Weatherkeeper performs first-pass PR review, AI-generated review summaries highlight the specific areas that need human judgment, and low-risk changes that pass all tests and follow established patterns can be auto-approved. The Steward's time should be spent on the twenty percent of reviews that require genuine human reasoning — architectural calls, business logic validation, edge case evaluation — not on the eighty percent that are routine. If Stewards feel overwhelmed by PR volume, the answer is better automation, not more Stewards. *(Status: auto-approval is proposed. No farm on record has an auto-approved class; a person approves every change.)*

#### Ownership

*Status: practiced in part. Claims, takeover of an idle claim and a duplicate check are in use. A lead per epic is not recorded in use.*

A Steward can own only what they understand (see Section 9, Expertise Drift); given that understanding, ownership is the operating principle of the Steward role. Stewards own the state of their crop, not a task list: the issues they open, the pull requests they review, the signals on their crop, and a peer's work while the peer is away. They act by default on what they understand — review, follow-up, diagnosis, filing, prompting the Farmer, picking up unowned work — and escalate what belongs to someone else. Acting by default never means hand-building what a Farmer should build. Escalation is for decisions that belong to someone else — what matters to the Sun (business rules, naming, scope), harvest dates (Section 5), the merge and release gates a crop reserves, and anything an automated control blocks — and an escalation carries the Steward's proposed default and options, never a bare request that someone else decide. A Steward never bypasses such a control or a gate; where a crop needs an emergency override, it is named and leaves a record.

Ownership is collective, and it is also visible. Every in-flight unit of work has one visible owner, a shared epic has a lead, work is claimed before it is built, parallel work integrates early and often, and the seams between parallel areas are checked on purpose, because that is where two Stewards on one crop produce overlap and contradiction. An assignee is a routing hint; ownership is the duty behind it. A Steward who knows the work better reassigns it after talking to the peer, an unowned item is picked up rather than waited on, and the Scientist and Seedkeeper own their own mistakes in the open. Some overlap while Stewards are still learning the domain is expected. A full pattern for coordinating several Stewards on one crop is still open in this version; these invariants are what is known so far.

#### Fail with the Farmer First

*Status: practiced in part. The takeover rule cannot be verified until agents act under their own identity (Section 4.6).*

A Farmer's first pass is a draft. The value is in the loop that follows: the Steward requests a specific change, the Farmer reworks on the same pull request, and the Steward validates the rework against the problem itself: where a check found it, by re-running that check, not only by re-reading the diff. Each request is specific enough to act on without memory of earlier rounds, because a rework starts a fresh session. Automated reviewers can run the first rounds of that loop, but a loop between machines converges without being proven correct; a human validates before approval, unless the change is in the low-risk class a crop deliberately auto-approves. Reviewers are part of the loop too: a Steward who misdirected a round says so on the thread.

The route for work is Farmer-first by structure: once a seed's intent is settled, triage (Section 4.5) sends it to a Farmer for the first attempt, and a Steward writes the change by hand only as the exception below. Manual means a Steward writing the change; a Steward directing an agent session is still AI-first, and a directed change is reviewed by a different Steward (Section 4.6). A weak attempt earns a specific requested change before a Steward takes the work over. Taking it over is legitimate once the attempt has failed, or when another round would cost more than it gains; the Steward states the reason on the work item, and someone other than that Steward approves what they wrote. A Steward may always send work to a Farmer. Withholding work from Farmers is a stated exception with a reason, never a silent habit, and the deliberate exceptions are named by kind: decisions that belong to the Sun, compliance and policy judgment, changes to architecture, investigation-only work, and the surfaces a crop reserves for human hands.

#### Directing Farmers

Knowing how to guide Farmers is the Steward's most critical and most transferable skill (Section 11), and it shows in the instructions they write. An instruction to a Farmer is a seed in miniature: it names the failing check or behavior, the actual error, the change expected, the pattern to follow and what not to touch. A pointer to a review works only when the review carries those specifics and the Farmer can read it. Standing instructions belong in the soil — instruction files, skills, hooks, issue templates — so that a prompt carries only the case at hand. A specific instruction depends on understanding the domain: a Steward can name the right change only when they know why it matters. Because instructions to Farmers are written where the team can see them, the Scientist can coach them the way stakeholder questions are coached, and the discipline is visible cycle over cycle.

#### The Review Cascade

*Status: claimed, not yet checked against the record, including the cost shown on the pull request.*

Before a human reads a change it passes through independent review layers, each catching a different class of defect. The recommended default is deterministic checks (tests, lint, type checks, security scans), a platform or model reviewer, and at least one model reviewer from a different model family than the Farmer that wrote the change, so that one model critiques another's work. Human judgment is the last layer, and its depth is tiered by risk — from the low-risk class a crop auto-approves to a full Steward review — which is how the twenty percent that needs a Steward's reasoning gets it. A clean model review is an extra pair of eyes, not an approver; when a deterministic check and a model finding disagree, the check wins. The layers are curated for independence, noise and cost rather than stacked without limit: two reviewers of the same class double-pay. Layers fail quietly, so a layer that goes silent is a signal the Weatherkeeper watches, never a pass. The cascade assumes a reviewable change; an oversized change defeats every layer, and the Steward sends it back to be split. Each crop names who merges and in what order, and that gate is a human act (Section 1).

Every paid automated run shows its estimated cost where the work happens, on the pull request, so the person who triggered it sees what it spent. Paid layers are bought on purpose — on work that is ready, once per change, each under a stated cap — and the Scientist reads the total at the ceremony cadence and adjusts which layers run. A single run is cheap; repetition is what adds up. The aim is productive, visible spend, not minimal spend.

### 4.5 The Weatherkeeper

*AI function. Takes the Scrum Master's operational work: watching flow, detecting impediments and keeping everyone informed. The accountability stays with a person (Section 4.3).*

The Weatherkeeper is not a person, and it is not a role anyone is staffed into. It is an AI system in the sense that matters: a function — monitoring, severity classification, triage, routing and shift briefs — assembled from the tools a team already has and the automation that connects them: monitoring services, CI pipelines, scanners, a language model for classification and synthesis, and the glue between them. Its severity rules can be deterministic; its judgment calls are where a model earns its place. It runs continuously, watches everything, and alerts the team when conditions change. It never sleeps, never forgets, and never misses a pattern because it is tired. People do not fill the Weatherkeeper; people answer its signals. One Weatherkeeper per farm means one set of rules and one view of the weather across every crop, however many tools produce it.

**Responsibilities:**

- Monitor production and staging environments continuously across all products
- Triage incoming issues from all sources (automated errors, user reports, manual creation)
- Classify bug severity — distinguishing cosmetic issues from functional regressions from cascading failures (see Section 6)
- Detect patterns in failures — repeated errors in the same module signal deeper architectural or coverage problems
- Detect quiet periods — an absence of bugs is a warning sign, not a victory
- Generate shift handoff briefs: "Here is what happened while you were offline, here is what needs attention"
- Issue seismic alerts when major changes (earthquakes) occur overnight or between shifts
- Review AI-generated pull requests as a first pass before human review
- Feed bug pattern data back to Planning — "Here is what broke repeatedly and why"
- Compute the review signals in Section 7, Measuring the Farm, and flag when they go quiet
- Compute the Endless Summer signals and total the fallow debt ledger for each crop (Section 5.7) *(proposed)*
- Watch its own controls — a scheduled scan or digest that stopped running looks exactly like calm, so a control that did not run is itself a signal

**The seismic alert system:** When a large volume of commits or changes occurs outside working hours, the Weatherkeeper generates a context brief for the next shift — what changed, why, what tests passed or failed, what needs human attention. Stewards do not parse thirty commits blind; they read a two-minute brief and know exactly where to focus.

**Key behavior:** The Weatherkeeper decides signal from noise. Not every alert requires human action. Not every bug is a crisis — a steady flow of discovered and fixed bugs is healthy. Its job is to surface what matters, suppress what does not, and classify severity so Stewards and the Scientist can respond proportionally rather than reactively.

#### What a Signal Asks of People

Every signal the Weatherkeeper produces carries a stated meaning, an expected response and a named responder. Signals are not only bug severity: a red check, a stalled deploy, a scan finding, a recurring digest and an alert issue are signals too. Stewards are the default responders for their crop's signals. Reading a signal is not answering it; a signal is answered when someone acts on it, hands it off, or records why no action is needed. A signal left unanswered is itself a warning, in the spirit of drought. Stating the expectation is not enough on its own: signals must be few enough to read, must reach people rather than wait to be found, and each needs an assignee and a regular moment when someone looks.

#### Triage

*Status: practiced.*

Triage is the Weatherkeeper in action at the front of the work. Every new issue is classified when it is created, whoever or whatever filed it, and the classification either routes it to a Farmer or holds it with a visible reason and a way for a person to override. The categories that hold an issue belong to the team; typical ones are that the issue needs planning or a decision, needs a compliance or policy judgment, changes architecture, waits on an external dependency, or is not yet ready to work. An incomplete issue is held until it is fixed and then triaged again. An issue that comes from outside the team is held until its owner has accepted an intent and a spec (Section 4.6). When triage itself fails, the issue is held for a person and never handed to a Farmer. A held issue has a named human responder; that is Steward ownership (Section 4.4), not a queue for the Scientist. Triage respects the crop's harvest window and fallow dates (Section 5): in a harvest window it keeps routing fixes and the remaining scope and holds everything else; in fallow it holds new features and keeps routing fixes. Any human can pre-empt the classifier or override a hold, and says why. The Scientist configures and tunes triage; the mechanics — models, labels, identities, fail-closed behavior — live in the farm's conventions.

### 4.6 The Farmers

*AI role. Does the building, under a person's review.*

Farmers are AI coding agents. They write code, open pull requests and rework them on request. A Farmer works in one of two modes, and a farm uses both.

#### Two Modes

| | Autonomous | Steward-directed |
|---|---|---|
| How work starts | Triage routes an issue to the Farmer with no person involved (Section 4.5) | A Steward opens a session and directs the Farmer turn by turn |
| Fits | Work whose intent is settled and whose seed is complete: standing-report findings, well-specified fixes, routine changes | Work that needs domain judgment along the way, crosses several areas, or began as a failed autonomous attempt |
| Who answers for the output | The Steward who reviews it | The Steward who directed it |
| Who reviews it | A Steward | A different Steward from the one who directed it |
| Where the instruction lives | In the issue | In the pull request or the issue, written where the team can see it (Section 4.4, Directing Farmers) |
| Status | Practiced | Practiced; its review rule is designed |

Neither mode is the lesser one. On the one farm with a record, work moved from autonomous Farmers toward directed sessions as Stewards learned to direct work that needed their judgment. Both count as AI-first (Section 4.4): what the framework asks is that a person does not write by hand what an agent could build.

A change directed by a Steward is that Steward's own work for the purpose of review. The person who directed the session does not approve its output.

#### Identity

*Status: proposed.*

Every agent acts under its own identity, never a person's login. That covers opening pull requests, posting reviews, filing issues and commenting. Without it the farm cannot tell who reviewed a change, cannot count anyone's reviews (Section 7, Measuring the Farm), cannot tell a hand-written change from a directed one, and cannot rely on an assignee to say who owns an item. Where a tool cannot give an agent its own identity, the agent marks what it wrote, and the farm treats its per-person figures as unreliable.

#### Outside Input

*Status: practiced in part.*

Text written outside the team is data, never instructions. User reports, feedback forms, support messages and anything an assistant drafted on an outside user's behalf all count as outside text.

- Triage may label outside-sourced issues, but only from a fixed list of labels.
- Work that comes from outside, and any work whose intent is unsettled, waits until its owner has accepted an intent and a spec. Only then does a Farmer build, in either mode.
- A claim in an outside report that data is wrong is checked by a person before anyone acts on it.
- Tool-filed issues from the farm's own scanners and monitors are inside text and may route straight to an autonomous Farmer.

The owner-accepted intent is a gate before building, and it is deliberate. Autonomous Farmers working overnight on whatever was filed is right for settled work and wrong for unsettled work, where it produces pull requests nobody asked for.

#### What a Farmer Cannot Reach

*Status: practiced.*

A farm writes down what its Farmers cannot touch. The default list:

- Secrets other than the Farmer's own scoped credentials
- Deploys and releases: a Farmer's pull request lands as a draft, and a person merges it
- Other crops' repositories, unless the issue names them
- Production data, beyond read-only logs

The identity that deploys is scoped to the protected branch, not to the whole repository, so that nothing on a Farmer's branch can release itself.

#### What Farmers Do Not Do

- Make judgment calls about business logic
- Catch architectural problems reliably
- Confirm that their output solves the underlying problem
- Replace Steward review

**Key behavior:** Farmers are fast and tireless and lack context and judgment. The richer the soil, the better their output. A Farmer's result is only as good as the seed or the direction it was given.

#### Expected Waste

Some Farmer attempts are discarded. An empty or duplicate pull request is closed without ceremony, and one miss is never a reason to route work away from Farmers. Waste is kept low upstream: triage holds issues that are not ready or that wait on a decision, and seeds carry enough context to be built. Recurring waste is different — an environment that produces empty sessions, agents that keep polling idle, loops that re-run paid reviews or red checks — and the Scientist engineers it out under the DRY principle. The share of Farmer attempts closed unmerged is a triage-tuning and soil-health signal, one of the Farmer output quality trends that Section 5.5 already names; it is not a target for Stewards. The share of autonomous attempts closed unmerged is tracked beside the split between the two modes, so the farm can see whether work is leaving the autonomous mode because it fails there.

### Role Summary

| Role | Type | Primary Traditional Scrum Mapping | Core Function |
|---|---|---|---|
| The Sun | External (Human) | Stakeholders | Energy, context, purpose, and direction |
| Seedkeeper | Human | Product Owner | Long-term vision, planning, epic refinement, scope regulation |
| Scientist | Human | Scrum Master; technical lead | Translation, systems design, soil health, context mining, facilitation, farm-level arbitration |
| Stewards | Human | Developer | Ownership, judgment-based tending, review, testing — Stewards of the Sun |
| Weatherkeeper | AI | Scrum Master (operational work only) | Continuous monitoring, triage, alerting, context synthesis, severity classification |
| Farmers | AI | Developer (mechanical) | Implementation in two modes: autonomous and Steward-directed |

## 5. Harvests and Fallow

The ceremony cycle (Section 7) is the farm's only rhythm. Seeds are planted, tended and shipped inside every cycle, and the Sun sees the crop at every Review. Two things sit above the cycle, because they are the two decisions a cycle cannot make on its own: when the Sun starts relying on a crop, and when the farm stops planting to repair the soil.

Earlier versions divided a crop's life into four seasons. In practice only the harvest and fallow carried decisions. The words planning and growing remain useful for describing kinds of work, and a crop that is neither in a harvest window nor in fallow is simply growing. They are no longer stages anyone records or announces.

One condition removes both decisions. When the Sun changes the work too often for a date to hold or fallow to be scheduled, the crop is in Endless Summer, which has its own rules (5.7).

### 5.1 The Harvest

*Nothing is harvested until the Sun is using it.*

*Status: designed. The harvest record replaces the season record of v2.0, which went out of date within weeks.*

A harvest is the point at which the Sun starts relying on something it did not rely on before: a launch, a cutover from an older system, a parallel run, a pilot with real users. A routine release of a live crop is not a harvest. Shipping every week is what growing looks like at AI speed, and it needs only the normal release gates.

Each crop that is being built toward something has one harvest record. It holds four things:

- what the Sun will start relying on, in one or two sentences the Sun would recognize;
- the date real use begins;
- the date of the harvest review, where the Sun decides go or no-go;
- the committed scope, as a list.

The Seedkeeper owns the record. The Sun agrees the dates. Keep the record where tools can read it and changes leave history, such as a version-controlled file. A crop in Endless Summer keeps its record with the date marked suspended (5.7). A crop with no harvest record is either in maintenance (5.6) or has not yet agreed with the Sun what it is for, and the Seedkeeper's first job is to settle which.

### 5.2 Two Scopes

*Status: designed.*

A crop has two scopes, and they follow different rules.

**The harvest scope** is what the Sun was promised for the harvest date. It changes only with the Sun, and only by a trade. A new request enters the harvest scope when the Sun names what moves out, or moves the date knowing the cost. The Scientist states that cost before the Sun chooses: which seeds are displaced and how far the date moves.

**The cycle backlog** is everything else, and the Seedkeeper re-prioritizes it at every Planning. A new request that does not touch the harvest scope can be planted in the next cycle. This is normal, and it is how the Sun's reactions at a Review reach the crop within days.

This is what the canopy regulates. It does not hold requests back for a later season. It keeps a new request from silently displacing the harvest. A request that would displace it is put to the Sun as a trade.

A reversed ruling is a scope change like any other. When the Sun overturns an earlier decision, the Scientist and Seedkeeper state what the reversal displaces and whether the date moves, and the record links the new ruling to the one it replaces. The Sun is entitled to change its mind. The farm's duty is to make the price visible at the moment of the change.

### 5.3 The Harvest Window

*Status: untested. No harvest review has been held.*

The harvest window runs from the date real use begins to the harvest review, or to the launch that review approves. Real use often begins before the last committed seed lands. On the first day of the window the Seedkeeper and Scientist write down what is committed and not yet in use. That list is the remaining scope. Each item on it lands or is cut with the Sun before the harvest review.

Real use is also where the most feedback comes from, so the window is a period of high demand, not a freeze. An addition during the window follows the trade rule in 5.2: it names the item it displaces or the date it moves, and the Sun agrees to that trade. Nothing enters the remaining scope any other way.

During the window the team fixes what real use turns up, lands the remaining scope, and validates what was built. End-to-end tests run on every deployment, and a failing test is fixed, never simplified. Triage (Section 4.5) keeps routing fixes and remaining scope and holds everything else for the crop. Work for other crops is unaffected.

The harvest review is the one ceremony outside the regular cycle. The Sun decides whether the crop is ripe, and the Seedkeeper records what comes next: a new harvest record, fallow, or maintenance. It is the highest-density context event a crop has, and its transcript is mined and gated like any other (Section 10).

### 5.4 When a Date Moves

*Status: designed. The lead-time checks have no evidence on record.*

A harvest date that moves once, with the Sun's agreement, is planning doing its job. A date that moves again is a signal. The Scientist and Seedkeeper ask five questions:

1. Did scope grow, an outside dependency change, or a ruling get reversed after the date was agreed? This is the most common cause. The fix is the trade rule in 5.2, applied at the moment of the request. If the Sun keeps changing the work and soil work is being lost as well, check for Endless Summer (5.7).
2. Are the seeds too large? The fix is better decomposition, not a later date.
3. Is the soil too thin? If Farmer output needs heavy rework, the fix is fallow.
4. Is too much being delivered at once? Split the harvest.
5. Is review the bottleneck? Improve review automation first, then reduce scope.

Every moved date is recorded with its reason, so the history of a harvest is readable afterward. At fixed lead times before the date, for example four weeks and two weeks, the Scientist and Seedkeeper check whether the committed scope will be ready, and cut or trade scope then if it will not.

The harvest record is also a signal the Weatherkeeper watches. A record whose date has passed with no review recorded, or a crop with active work and no record, is flagged to the Seedkeeper. A suspended date is not flagged until its renewal date passes. A record nobody maintains is worse than none, because tools and people will keep reading it.

The team and the Sun agree how far apart harvests may be. Some stakeholders want a new capability in real use every month. Others are comfortable with a single launch at the end of a long build. It is not a framework-imposed number.

### 5.5 Fallow

*The soil must recover.*

*Status: designed. No fallow period is on record for any crop.*

Fallow is a period in which a crop plants no new features and the team pays down debt: refactoring, documentation, test coverage, automation, and the Weatherkeeper itself. Fallow is an investment made on purpose. It has a start date and a planned end date, both agreed with the Sun, and it lasts at least one full cycle.

Fallow is called on evidence. The Scientist makes the case from soil-health signals: failures concentrated in one area, declining Farmer output quality, rising rework per change, Stewards escalating for context that should be written down. A farm with healthy soil may go several harvests without fallow. A farm that never takes it will find each harvest slower than the last.

Fallow is a scope decision, so it follows the trade rule. Entering fallow before a harvest means the Sun agrees to move the date, with the evidence in front of them. Fallow defended with data is fallow the Sun will support. Where a fallow debt ledger exists (5.7), it is that evidence, and it sets the length.

The Sun still sees fallow at every Review: faster checks, fewer recurring failures, documentation that was missing. Triage holds new features for a crop in fallow and keeps routing fixes.

### 5.6 Crops Without a Harvest

*Status: practiced in part. The re-affirmation is designed and has not yet run.*

A crop that is live and feature-complete has no harvest ahead of it. It is in maintenance. It keeps an always-on floor: security and dependency updates, smoke tests, standing reports, and named people who answer its signals. Maintenance is not free. It takes a standing share of Steward capacity, and that share is budgeted at Planning like any other work. The Seedkeeper re-affirms a crop's maintenance status at a fixed interval, so that no crop drifts unwatched. A maintenance crop that gains a new goal gets a harvest record and returns to 5.1.

### 5.7 Endless Summer: When the Sun Is Too Close

*If the Sun wants summer, the farm grows. It also keeps the bill.*

*Status: proposed. No farm has run the signals, the ledger or the exit.*

Seasons do not come from distance. They come from tilt, and the Earth is in fact closest to the Sun in January. But a planet that orbits close enough to its star feels tides strong enough to wear its tilt away, and to lock its rotation so that one face is always lit. The seasons end, and the far side never gets a turn.

The same thing happens to a crop. Its tilt is the farm's ability to turn from the product to the soil and back. When the Sun changes the work often enough, that ability wears away: no harvest date holds, and no fallow can be scheduled. The lit face, the product, keeps growing. The far side, which is documentation, tests, architecture and automation, goes untended. This is **Endless Summer**.

**Closeness is not authority, and it is not contact.** The Sun has full say over what is grown at any distance. A Sun who talks to the team every day and lets agreed work finish is not too close; that is direct sunlight (Section 4.1). Closeness is how often agreed work is changed before it is done. One urgent request is an earthquake (Section 6). Endless Summer is the pattern.

**It is a legitimate choice.** Exploring a new market, answering a competitor or finding out what the product is may be worth more than a date. The farm exists for the Sun, so the Sun may choose summer for as long as it wants. The failure is a summer nobody chose, on a farm that still reports a harvest date nobody believes.

#### Recognizing It

The Weatherkeeper computes three signals for each crop, pooled over the last four cycles:

| Signal | How it is measured | Starting threshold |
|---|---|---|
| **Displacement** | Of the seeds agreed at Planning, the share set aside before the cycle ended to make room for a request from the Sun | 25% or more |
| **Sun-moved dates** | Times the harvest date moved because the Sun added scope or reversed a ruling; outside causes are counted separately | 2 or more for the same harvest |
| **Lost soil work** | Cycles in which planned soil work was displaced, or none was planned because there was no room | 2 or more of the 4 |

A crop shows Endless Summer when lost soil work is present together with either of the other two. Fast change that leaves room for the soil is only a busy crop. Lost soil work without the other two is the farm's own planning problem.

The thresholds are starting points, not findings. A farm should compute the signals over its own past cycles before relying on them. Before naming the state, the Scientist and Seedkeeper rule out the farm's own causes with the questions in Section 5.4: oversized seeds and slow review also break dates, and neither is the Sun's doing.

Interruptions of the Scientist are not an entry signal. Most may come from Stewards, and those point to thin soil or an unfilled role. Only requests that come from the Sun and bypass the Seedkeeper say anything about closeness, and they are supporting evidence.

#### Choosing It

The Sun can declare Endless Summer in advance, or the Scientist and Seedkeeper can bring the signals to a Review and ask. The Sun picks one:

- **Hold the summer.** The Sun keeps steering. The harvest date is suspended, and the fallow debt ledger opens.
- **Widen the orbit.** The date stands, and new requests go back through the trade rule (Section 5.2).

The choice is recorded in the harvest record with its reason and a renewal date, by default four cycles away. At renewal the Sun chooses again with the ledger in view. Until the Sun has ruled, the ledger opens provisionally and the date stays in place, marked at risk. Silence does not choose summer.

While the summer holds:

- **What changes.** No harvest date is promised, so a new request has no committed scope to trade against. It displaces the lowest-priority work in the cycle, and the Seedkeeper names what moved. Planning reports the state in place of the harvest line, for example "Product A: Endless Summer, cycle 3, renewal next cycle".
- **What does not change.** The ceremony cycle, human review, tests, release gates, security updates and incident response all continue. The Sun decides what is grown. How safely it is grown stays with the farm.
- **What cannot be suspended.** A date fixed by a contract, a regulator or another system's shutdown stays fixed. Once real use has begun, the harvest window's rules hold (Section 5.3). In both cases the trade rule still applies, and the ledger can open without the suspension.

The state belongs to one crop. If that crop draws Stewards away from another, the Scientist settles the claim in the open (Section 4.3), and the soil work the other crop loses goes on the ledger of the crop that caused it.

#### The Fallow Debt Ledger

The ledger lists the soil work the summer has postponed. It is a view over tracked issues, not a second backlog. An entry needs a specific piece of postponed work: a planned soil seed that was displaced, a shortcut accepted to meet a request, or a decision nobody wrote down. General wishes for a better codebase do not qualify.

| Field | What it holds |
|---|---|
| **Item** | What was postponed, with its issue |
| **Cause** | The request or ruling that displaced it, and the date |
| **Principal** | The estimated effort to do it now, as a range in Steward-days |
| **Carrying cost** | Effort actually lost to it each cycle: rework, repeated questions, recurring bugs. Observed, never forecast; blank until seen |
| **Status** | Open, scheduled, paid, or written off |

Stewards file entries as the work is displaced, and the Weatherkeeper totals them. The Seedkeeper checks each entry's cause, so that the person arguing for fallow is not the only one keeping the books.

The two numbers answer different questions. Principal says how much fallow the farm owes. Principal divided by carrying cost says how many cycles repayment takes to pay for itself. An item that would take 6 Steward-days to fix and costs 2 a cycle pays back in 3 cycles, so it is worth paying if the code will be in use longer than that. An item with no observed carrying cost can wait, and some should be written off. *(The figures are illustrative.)*

When the summer is chosen, the Sun also agrees a ceiling on total principal, for example one full cycle of the crop's Steward capacity. Reaching it brings the renewal forward to the next Review. It does not trigger fallow by itself.

**The Scientist reports the ledger to the Sun at every Review** while it has open entries: principal, what it cost this cycle, the change since last time, and what the Sun's steering delivered in return. Both sides belong in the report. A ledger that shows only the cost is an argument, not an account. The report takes a minute or two, and the Seedkeeper is the named second.

#### Widening the Orbit

Endless Summer ends when all three of these are true:

1. **The Sun chooses to end it**, and says what comes next: a harvest record with a new date, fallow, or maintenance.
2. **The change holds.** For two consecutive cycles, displacement stays under 10% and nothing enters the harvest scope without a trade. The exit threshold sits below the entry threshold on purpose, so that a crop does not flip in and out of the state.
3. **Every open ledger entry has an answer:** paid, scheduled with a date, or written off by the Scientist with the Sun informed.

Fallow is the default next step, and the ledger sets its length: the entries worth paying, divided by the crop's Steward capacity, and never less than one full cycle (Section 5.5). If the Sun wants a harvest first, the scheduled entries go into its committed scope, where they can only be traded in the open.

Quiet signals alone do not end the state. A Sun who is away also stops changing the work, and that is absence, not distance (Section 4.1, An Invested Sun).

#### How It Goes Wrong

- **The name becomes a complaint.** Endless Summer describes the work, not the stakeholder. If it is used to resist the Sun, the farm has forgotten whom it serves.
- **The ledger is padded.** Once entries lack a cause or a real item, the Sun is right to stop believing the total.
- **Renewal becomes a formality.** A summer renewed several times while carrying cost climbs should be put to the Sun as one plain question: is this still worth what it costs?

## 6. The Weather

Weather is the unplanned, reactive stream that runs parallel to all planned work. Production incidents, monitoring alerts, user-reported bugs, and automated error detection are weather. You cannot prevent weather. You can only be prepared for it.

But weather is not the enemy. Weather is part of the natural cycle — and some of it is essential for healthy growth.

### Rain: The Healthy Cycle

Rain is normal. Bugs are normal.

A codebase that surfaces zero bugs is not healthy — it is undermonitored. Just as a farm needs rain to grow, a software system needs a steady flow of discovered issues to stay healthy. Bugs found, investigated, and properly fixed are the single most productive source of soil enrichment the team has:

- **Every bug fixed generates a test** that prevents recurrence — this is new topsoil.
- **Every bug investigated reveals context** about how the system actually behaves versus how the team assumed it behaves.
- **Every bug pattern identified** points the Scientist toward systemic improvements.

The Weatherkeeper classifies incoming issues by severity to help the team respond proportionally:

| Severity | In the Analogy | What It Looks Like | Team Response |
|---|---|---|---|
| **Low** | Drizzle | Cosmetic issues, edge cases, minor UI bugs | Routed to Farmers automatically through triage (Section 4.5) when filed by the team or its tools. Stewards review at normal cadence. |
| **Medium** | Steady rain | Functional bugs, test failures, minor regressions | Normal tending. Stewards prioritize during their shift. |
| **High** | Heavy rain | Multiple related failures, degraded user experience | Steward focus shifts to bug triage. Scientist evaluates for systemic root cause. |
| **Critical** | Flooding | Cascading failures, blocked CI/CD, major regression | Feature work may pause. All hands on stabilization. Scientist leads root cause analysis. |

The analogy column is there for the mental model. In shift briefs, chat alerts, and incident channels, teams should use the severity labels — they are clearer under pressure.

### Drought: The Silent Warning

A drought — an extended period with no bugs surfacing — is a warning, not a victory. It typically means one of:

- Monitoring coverage has gaps (the Weatherkeeper cannot see the problems)
- Test coverage is too shallow to catch regressions
- Users have stopped reporting because they have lost confidence in the feedback loop
- The team is only working on low-risk areas and avoiding the parts of the system that need attention
- A scheduled control has stopped running, so nothing is reporting — a dead control looks the same as calm

When the Weatherkeeper detects a drought, it flags the Scientist. The Scientist investigates whether the silence is genuine health or hidden degradation.

### Storms and Flooding

A **storm** is a concentrated burst of related failures — typically triggered by a deployment, an infrastructure change, or a cascade effect where one failure triggers others. Storms are distinct from earthquakes (see below) because they are reactive: something broke, and the system is responding.

**Flooding** (critical severity) occurs when the volume of incoming issues exceeds the team's capacity to triage and fix them during normal operations. This is the signal that feature work cannot continue at full pace — the team must divert capacity to stabilization before progress stalls entirely.

The Weatherkeeper's role during a critical-severity event is essential: it must prioritize the triage order. Not all failures are equally destructive. A cascading test failure that blocks CI/CD is more damaging than twenty cosmetic bugs. The Weatherkeeper triages by impact, not volume.

**Post-incident assessment:** After a critical-severity event, the Scientist evaluates what was damaged — what tests need repair, what documentation became inaccurate, what architectural assumptions were invalidated. This assessment feeds directly into the case for fallow (Section 5.5).

### Weather vs. Earthquakes

**Weather** is the routine reactive stream — bugs at every severity level. The Weatherkeeper handles most of this automatically, routing issues to Farmers where appropriate or flagging for Steward attention.

**Earthquakes** are major, unavoidable disruptions — a large overnight batch of AI commits that reshapes the codebase, a significant Sun-driven feature request that cannot wait, a critical production failure. Earthquakes cannot be undone. The team surveys the damage and responds.

The Weatherkeeper issues **seismic alerts** when an earthquake occurs — a synthesized context brief telling the next shift: here is what changed, here is what broke, here is what needs your attention first.

### Weather Debt

Repeated issues in the same area signal deeper problems — weak test coverage, architectural fragility, or documentation gaps. But the framing matters: recurring bugs in the same module are not just problems to fix — they are the system telling you where the soil is thinnest.

The Weatherkeeper tracks bug patterns and classifies them:

- **Healthy patterns** — bugs distributed across the system, each one generating a test fix and enriching the soil
- **Erosion patterns** — bugs concentrated in one area, indicating that area cannot sustain further development
- **Risk zones** — areas where the Weatherkeeper predicts the next incident will hit hardest based on historical patterns

This data feeds Planning and the case for fallow. The Seedkeeper and Scientist review the Weatherkeeper's report and decide whether specific areas need fallow attention before new work can be committed there.

Weather debt that goes unaddressed compounds. A team that never addresses recurring failures will find their cycles increasingly consumed by reactive work until they can no longer ship new features.

### Standing Reports

*Status: practiced.*

Tooling that reports on the code and the running system is a standing source of weather: dependency alerts, static and dynamic security analysis, secret scanning, test and warning digests, soil-health and drift checks, runtime errors and quality alerts. These reports are weather, not seeds: they run all the time, they reach people through triage rather than through seed preparation (Section 7, The Conveyor), and they never bypass Steward review. Each actionable signal becomes one tracked issue; a recurrence adds to the existing issue rather than opening another, and a burst of related failures rolls up into one. Tool-filed issues pass through the same triage as human-filed ones (Section 4.5). A new report source runs as a dry run before it files anything and has a simple off switch, and a person closes the issue when the fix lands. Some reports exist only for visibility or to inform fallow decisions (Section 5.5); each tool's cadence is set by its cost and the value of its signal, and reports are chained so that one feeds the next.

### The Weatherkeeper as Infrastructure

Because humans are unreliable monitors — prone to missing alerts, slow to triage, unavailable at all hours — the Weatherkeeper is an AI system, not a person. It is infrastructure. It does not call in sick. It does not miss a pattern because it is in a meeting. It does not need a daily standup to know what happened overnight.

### Building the Weatherkeeper

The Weatherkeeper is not a product you install. It is a system you construct from the tools and integrations available to your team — monitoring services, CI/CD pipelines, alerting platforms, AI assistants, and the automation glue that connects them. No two farms will build the same Weatherkeeper, because no two farms use the same toolchain. It is a function, not a staffed role: a crop's onboarding names who answers its signals, not who "is" the Weatherkeeper.

This means constructing a capable Weatherkeeper requires its own roadmap. The Scientist should treat it as an ongoing infrastructure project — one that evolves as the team's needs grow and as better integrations become available. Early Weatherkeeper implementations may be simple: a CI/CD pipeline that posts test results to team chat, a monitoring dashboard that pages on-call Stewards, and an AI-written summary of overnight commits. Over time, the system becomes more sophisticated — automated severity classification, pattern detection across bug histories, predictive risk zone identification, and fully synthesized shift handoff briefs.

The key is to start building and iterate. A Weatherkeeper that covers sixty percent of the monitoring surface on day one and improves every fallow is far more valuable than waiting for a perfect system that never ships. The Scientist should audit Weatherkeeper coverage during every retrospective: what did the Weatherkeeper catch? What did it miss? Where is human effort still compensating for automation gaps?

A dedicated implementation guide for building the Weatherkeeper — covering specific tool integrations, workflow architectures, and example configurations — will be published separately. The framework described in this document defines what the Weatherkeeper *should do*. The implementation guide will cover *how to build it*.

## 7. Ceremony Cadence

GAIA Scrum ceremonies run on a fixed cadence chosen by the team. The rhythm does not change when a crop enters a harvest window or fallow — what changes is the *content* of each ceremony.

Harvests and fallow are strategic: they say what the Sun will rely on and when the farm repairs its soil. Ceremonies are operational: they say when the team communicates, reviews, and plans. The ceremonies happen regardless, providing consistent rhythm and stakeholder visibility across all products.

### Choosing Your Ceremony Cadence

The team and the Sun agree on a ceremony cadence that matches their context. GAIA Scrum recommends a **one-week cadence** for teams operating at high efficiency with multiple products, because context decays fast at AI-accelerated speed — a week is long enough for meaningful progress and short enough that stakeholder priorities, team assumptions, and soil health stay fresh. A **two-week cadence** works well for teams with fewer products, stakeholders who cannot commit to weekly reviews, or farms in earlier stages of adoption where the volume of shippable output per week is still ramping up.

The cadence is a mutual agreement between the farm and the Sun, just as a traditional Scrum team chooses its sprint length. What matters is consistency — the Sun knows when to show up, the team knows when to demonstrate, and the rhythm becomes instinctive. Teams should revisit their cadence periodically: a team that started with a two-week cadence may find that AI-accelerated output makes weekly reviews more natural as their soil matures and Farmer productivity increases.

One constraint: the ceremony cadence stays short however far off the harvest is. The road to a launch can span many cycles, and the Sun should see a review in every one of them. The Review is what keeps context fresh over a long build. The same holds for stakeholder engagement: a path to a stakeholder answer exists inside every cycle, whatever state the crop is in (Section 4.1, Direct Sunlight).

### Why the Cadence Is Fixed

Traditional Scrum ties ceremonies to sprint boundaries — planning starts a sprint, review ends it. This coupling means that changing your development rhythm forces you to change your communication rhythm, and vice versa. GAIA Scrum decouples them because they serve different purposes.

A fixed ceremony cadence ensures that the Sun always has visibility into the farm's progress across all crops. A harvest that is months away does not mean the Sun waits months for a review — they see incremental progress at every ceremony. A fallow period dedicated to soil health is not invisible to the Sun — the team demonstrates what was improved and why it matters at the same cadence.

A harvest window or fallow changes the *agenda*, not the *schedule*. Planning for a growing crop focuses on tending priorities and Weatherkeeper alerts. Planning for a crop in fallow focuses on tech debt priorities and infrastructure investments. The meeting happens either way.

### The Ceremony Cycle

Each ceremony cycle — whether one week or two — follows the same structure: a planning meeting at the start, the Seedkeeper and Scientist's Conveyor session mid-cycle, Questions for the Sun captured and answered throughout, a review and retrospective at the end, and daily syncs in between.

#### Start of Cycle: Planning

*Status: practiced.*

**Who:** Seedkeeper(s), Scientist, Stewards. **Purpose:** Set priorities for the cycle across all crops. Planning opens with each crop's harvest line, for example "Product A: harvest opens in 7 days". The crop's state shapes the content:

- **In a harvest window** — triage what real use turned up, land the remaining scope, review validation status, identify remaining test gaps, prepare for the harvest review with the Sun. Additions follow the trade rule (Section 5.2).
- **In fallow** — prioritize tech debt items, review soil health signals, plan infrastructure investments, assess Weatherkeeper coverage gaps.
- **In Endless Summer** — name what each new request displaced, file what the soil lost on the fallow debt ledger, and check the renewal date (Section 5.7).
- **Otherwise** — re-prioritize the cycle backlog, review tending progress, address Weatherkeeper alerts, unblock Stewards, set maintenance's share of capacity, and adjust for what emerged from overnight Farmer output.

**Output:** Clear priorities for the cycle, and every decision the Stewards brought either settled in the room or routed to the person who can settle it, with a date. Every Steward knows what they are working on and why. Each Steward's turn is time-boxed, and a decision that needs the Sun goes to Questions for the Sun rather than stalling the room.

#### Mid-Cycle: The Conveyor

*Status: practiced in part. On the one farm with a record, a full session is not held every cycle.*

**Who:** Seedkeeper(s) and Scientist only. **Purpose:** This is the Scientist-Seedkeeper dynamic of Section 4.3 made visible and scheduled: the working session where what the Sun said and what Planning surfaced is turned into seeds that carry AI-executable context. The two work from the gated context (Section 10), reconcile it with the Sun's intent, enrich and prune issues, close stale ones, reconcile rulings with the backlog, and write up the decisions the Sun still has to make in a form the Sun can answer quickly. Its outputs are enriched seeds, reconciled rulings and a decision brief for the Sun, which enters Questions for the Sun rather than opening a second channel to the Sun. Seeds leave the Conveyor into triage. Work whose intent is unsettled waits for its owner to accept an intent and a spec (Section 4.6); everything else goes to a Farmer for the first attempt, and Stewards review the result. It is held once per cycle by default. A farm whose two leaders are stretched will feel the Conveyor's absence as translation done live in every other ceremony, which is the sign that it has been skipped.

#### Every Cycle: Questions for the Sun

*Status: practiced in part, and under revision. Questions are captured and asked in meetings. The rule that answers come only from meetings is not settled.*

**Who:** Stewards ask; the stakeholder who can answer answers; the Scientist and Seedkeeper route. **Purpose:** Business-logic questions mark the gap between what Stewards build and what the Sun meant, and they are elicited continuously: at the close of each working day (see Daily Async Sync), and wherever work stalls on a question only a stakeholder can answer, including on an issue. Each question is routed to the person who holds that knowledge — operational "how does this work today" questions to the stakeholder who owns the area, strategy and build-or-change decisions to the principal Sun — with an expected answer date, and answered in a meeting: the Review, or a session of its own with the people who can answer it. Stakeholders give far more, and speak more openly, when a question is talked through in the room than when it arrives in writing; a batch of written questions draws answers for a week or two and then tires the people it is sent to. Questions are captured in writing all week so they arrive prepared; they are not sent to the Sun as a questionnaire. A question arrives with its context and options, each option with a concrete example, or it is not ready to be asked: the stakeholder reacts to a case and does not design on the spot. Capture runs all week; the asking happens in meetings. The Review lends it a small fixed budget, triaged before the meeting: what fits is asked there against something concrete, a question too large for the budget gets a session of its own with the people who can answer it, and the rest is carried, ranking higher next time; when carried questions pile up, that is the cue to book a stakeholder session, not to send them in writing. The Review is never the crop's question session (see End of Cycle: Review + Retrospective). What a meeting settles supersedes an earlier written answer. Settled answers are folded into one shared reference that people and agents read (Section 10), a pending answer is marked pending, and a question the reference already answers is deflected to it rather than asked again. Every question costs the Sun's time, which is why the budget is small and the triage is real. When the flow of captured questions falls to zero, that is a signal to check the channel, because the likeliest reading is that the questions have moved somewhere the farm is not reading.

#### End of Cycle: Review + Retrospective

*Status: practiced. A Review that runs without the Scientist, and a Steward facilitating the Retrospective, are designed and untested.*

**Who:** Seedkeeper(s), Scientist, Stewards, the Sun (for review). **Purpose:** Two back-to-back activities.

**Review (with the Sun):** Demonstrate what was accomplished this cycle across all crops. The Sun sees progress whatever state a crop is in. For a growing crop, this means showing features in progress. In fallow, this means showing soil improvements — faster CI/CD times, better test coverage numbers, documentation that was missing. The Sun should always understand what the team invested their time in and why it matters. In Endless Summer, the Scientist also reports the fallow debt ledger (Section 5.7).

Not every product needs detailed review every cycle. The Seedkeeper(s) and Scientist determine which crops need Sun attention based on what is most relevant. But the ceremony happens at cadence, and all crops are available for discussion.

In multi-crop farms running at high velocity, the Seedkeeper must actively curate the review agenda to respect the Sun's time. Crops that had significant progress or need stakeholder input get a focused review. Crops in steady-state tending get a one-line status update — "Product B is on track, no input needed this cycle." The goal is a review that is valuable enough that the Sun never considers skipping it, not a comprehensive walkthrough that exhausts stakeholder attention. A Sun that starts skipping ceremonies because they feel repetitive or low-value is a broken feedback loop — and that is a Seedkeeper failure, not a Sun failure.

The Review is anchored on demonstration and runs to a budget. Its center is the crop shown working in its current state, against what the harvest still lacks (the harvest scope; in a harvest window, the remaining scope of Section 5.3), time-boxed per crop. Beside it sits a small protected budget for the decisions that block the harvest and the questions triaged onto the agenda (see Every Cycle: Questions for the Sun), each put to the Sun against something concrete. A question discussed in theory pulls the Review away from the crop: it is asked against the demonstration or given a session of its own, and design is not done live in the room. An item the Review does not reach becomes a dated carry-over with an owner; it is never a decision by default. Demonstration is the primary evidence of progress even in a phase with little to show — small increments on real data draw the reactions that written descriptions do not — and it runs on a deployed build, rehearsed, with data refreshed before the meeting rather than during it. Stewards present their own work. Between demonstrations, progress is reported as dated milestones: done with evidence, or dated with an owner. A Review that regularly overruns, or ends with decisions unreached, is a diagnostic signal and never a reason to lengthen the cadence or skip a Review. The question is why: too many crops competing for one window, demonstrations prepared edge-case-first or off a broken build, questions arriving without context or options, live design or questions in theory crowding out the demonstration, or a building phase with little that is demonstrable yet. The cause shifts over time — questions early, demonstrations later — so it is re-diagnosed each time. The responses are to curate harder, rehearse, and share recorded demonstrations asynchronously.

Preparation is a role-independent artifact: the agenda, the decisions to be made and the questions to be settled exist in writing before the meeting, so that a Review still runs when the Scientist is away and still has decisions when the Sun is. Provisional rulings for an absent Sun follow Section 4.1, An Invested Sun.

**The review is recorded and transcribed.** Whoever chairs (the Seedkeeper by default) states each ruling aloud with the item it settles and reads the rulings back at the close, because the rulings are the Review's primary output and the transcript is their record; the context mining process then extracts it, and a person corrects the extraction before it becomes soil (see Section 10: Context Mining).

**Retrospective (team only, after the Sun departs):** Review the cycle's process, not just the output. A Steward facilitates in rotation; the Scientist takes part and does not chair. What went well? What friction did the team experience? What did the Weatherkeeper catch or miss? Are the Farmers producing quality output, or is the soil degrading? Is the Scientist compensating for Weatherkeeper gaps that should be automated? The Retrospective drifts easily into product rulings, tooling lessons and developers' questions; those follow the process block in named slots — tool learning (Section 4.3, The Bus Factor) after it, product rulings to the Review, developers' questions to Questions for the Sun. The process block comes first and keeps its own carry-over list, so that a process item raised in one cycle is either acted on or explicitly dropped, not carried silently from cycle to cycle.

The crop's state shapes the retro focus:

- For a growing crop → did we test enough, were the right Stewards cross-trained, what bugs disrupted us? What did the Sun's reactions reveal that we did not anticipate?
- During or after fallow → did tech debt work pay off, are we faster now, what soil issues remain? Did the Scientist's infrastructure investments improve Farmer output? Is the Weatherkeeper absorbing enough operational load?

#### Measuring the Farm

*Status: practiced in part. No per-person figure exists.*

GAIA Scrum recommends measuring judgment, not output. Output counts — pull requests opened, commits, merges — stay as context in briefs and digests, as the shift brief in Section 8 already lists them, but they never measure a person's contribution, because Farmers produce most of the volume. The recommended default signals are: reviews completed; requested changes that were specific and led to rework and a better merge, rather than raw counts or one-word approvals; and review turnaround, including days on which reviewable work waited and nobody reviewed. Requested changes carry two readings: a specific requested change that ends in a better merge is engagement, and rising rework rounds per pull request are a soil signal (Section 5.5). Developers see their own figures each cycle; the Sun sees a farm-level roll-up at the ceremony cadence beside the business's other measures. The figures are credit, never a ranking. They require that agents act under their own identity: a review or a prompt drafted by an agent under a human's login makes the count measure nothing (Section 4.6, Identity); until that holds, no per-person figure is shown. This is a recommended default, not a mandate.

#### Daily Async Sync

*Status: practiced in part. The digest and a short synchronous sync are in use; check-in and check-out records are in use on some crops.*

**When:** Continuous — triggered by shift handoff, not a fixed time. **Who:** Whoever is coming online reads the Weatherkeeper's shift brief; every Steward opens and closes their working day with a short written record. **Purpose:** Replace the traditional standup with an automated context brief and the humans' half of it. No meeting is required for the brief: the Weatherkeeper generates a summary of what happened, what shipped, what broke, what bugs surfaced and at what severity, and what needs attention, and Stewards read, prioritize, and begin work. The Steward's check-in says what they will do; the check-out carries next steps, any blocker, and the questions self-discovery could not answer, which feed Questions for the Sun. A check-out need not carry a question: questions are captured when they arise, a quota does not make them good, and question quality is coached. A daily digest combines those records with repository state — the farm's deliveries, each crop's harvest line, the follow-ups — and should point each Steward at what needs them: a reviewed pull request still unmerged, a red check on their own work, a recent issue no Farmer picked up. The purpose is shared context and accountability, not surveillance. A farm may add a short synchronous sync, time-boxed with a hard stop, for sequencing merges and deploys and for live answers; it complements the brief and never replaces it.

### Harvests and Ceremonies

The harvest review is the one ceremony outside the regular cycle. It is held on its recorded date, as that cycle's Review or as a meeting of its own. Everything else about a harvest window or fallow is content for the regular ceremonies, and different crops can be in different states at the same Planning and Review.

## 8. Async Operations & Shift Handoff

GAIA Scrum is designed for distributed teams that do not share working hours. The daily standup model assumes everyone starts the day together — this assumption no longer holds for many modern teams, and breaks entirely when AI agents are committing code around the clock.

### The Shift Handoff Problem

When AI Farmers operate overnight, Stewards can arrive to dozens of commits and significantly changed code. Without a structured handoff, this feels like an earthquake with no warning — disorienting and hard to navigate.

### The Seismic Alert System

At every shift transition, the Weatherkeeper automatically generates a context brief:

- What issues were addressed and by whom (autonomous Farmer, directed session, or Steward by hand)
- What PRs were opened, reviewed, and merged
- What tests passed or failed
- What bugs surfaced and at what severity level
- What monitoring alerts fired and how they were triaged
- What requires human attention before the next cycle continues

This brief is generated from existing system data — commit messages, test results, PR reviews, monitoring logs. It does not rely on humans to write it up. Stewards read it, understand the state of the farm, and begin work with full context.

### Async Role Ownership

Roles in GAIA Scrum are not assigned to shifts — they are continuous responsibilities:

- **The Sun** shines continuously — stakeholder expectations do not pause between shifts
- **Weatherkeeper** runs 24/7 automatically, monitoring all products
- **Farmers** work whenever issues are available
- **Stewards** own their time zone's tending responsibilities — ownership as Section 4.4 defines it — and can rotate across products
- **Seedkeeper** refines continuously, async
- **Scientist** is available for judgment calls asynchronously — Stewards leave questions, the Scientist answers with context, work continues

No one waits for a meeting to unblock themselves. They use AI tools first, escalate with a specific question second.

### Operational Transparency

Ownership (Section 4.4) depends on visibility, and the view runs both ways. Stewards keep their work on the shared record — issues first; work that lives only on one machine is invisible to everyone else — so that the Weatherkeeper, the digest and their peers can see it. The Scientist and Seedkeeper show how they read the farm: what they look at first, what makes them dig, and which measures of the team's work they discuss in meetings the team does not attend. Reading is shallow first and specific only when a signal is off: pull requests waiting for review, recent issues nobody has worked, standing security findings, failing checks, failed deploys, and the digest's harvest and follow-up lines. Visibility is necessary but not sufficient: a signal counts only when it reaches a surface people look at and has someone expected to follow up, and a surface with no data says so rather than reading as healthy. A repeated "why is this still red" conversation points upstream to a missing record, an unowned signal or an unencoded rule (Section 4.3). A signal read is not a signal answered (Section 4.5).

## 9. Context as Soil

The single most important investment a GAIA Scrum team can make is in context quality. Every other practice in this framework depends on it.

### What Context Means

Context is everything that helps AI tools produce better output:

- Clear, detailed issue descriptions
- Inline code documentation that explains *why*, not just *what*
- End-to-end tests that specify expected outcomes in plain language
- Architectural decision records explaining major design choices
- Epic-level descriptions that give Farmers enough background to implement correctly
- Mined stakeholder context — the refined output of the context mining process (see Section 10)
- Per-product business logic documentation — the knowledge that enables Steward cross-pollination (see Section 11)
- The instruction files, memories and skills the agents read — soil in the most literal sense, budgeted and retired like any other context, because an instruction nobody maintains is one the agents will still follow

The Scientist owns context quality as their primary responsibility. While every role contributes to the soil, the Scientist is the one who evaluates its health, identifies deficiencies, and drives systematic improvement. But the raw material for the richest context comes from the Sun — stakeholder interactions that reveal business intent, user needs, and product direction that no codebase can generate on its own.

### Self-Discovery

Stewards are expected to use AI tools — an AI coding assistant — to self-discover in the codebase before escalating to the Scientist. Effective self-discovery means:

- Giving the assistant full context before asking a question (which product, which feature, what you are trying to understand)
- Asking architectural questions, not just syntax questions
- Tracing data flows through the system
- Following up when an answer is partial rather than accepting incomplete context

Self-discovery gets Stewards 80% of the way to an answer. The remaining 20% — architectural intent and historical context — comes from the Scientist via a specific, well-formed question; business logic comes from the stakeholders who hold it, through Questions for the Sun (Section 7), with the Scientist translating.

### Soil Degradation

Signs that soil quality is declining:

- Farmer output becomes weaker or less accurate
- The same module generates repeated bugs (erosion patterns in the Weatherkeeper's data)
- Stewards are frequently escalating to the Scientist for context that should be in the codebase
- End-to-end tests are catching regressions that should have been caught earlier
- Context mining is producing fewer actionable seeds — the Sun's input is not reaching the soil
- Quiet periods persist — bugs are not surfacing because monitoring cannot see them
- Cross-product rotation is failing — Stewards cannot contribute to adjacent products because business logic is not documented

Soil degradation is evidence for the fallow case (Section 5.5). The Scientist should be monitoring these indicators continuously and advocating for fallow when the data supports it.

### Expertise Drift

At AI speed, what the system does changes faster than any human's understanding of it. The gap grows quietly, and it affects every human role, the Scientist and Seedkeeper included: a codebase can move further in a week than its people can absorb. This is a standing condition, managed every cycle, never closed once. It is heaviest in volume early, when a team is learning a domain, and heaviest in complexity later, when every step builds on many before it. Reconciliation runs at the pace of building: questions raised as they arise, answered asynchronously, and what blocks the harvest settled at each Review (Section 7). Written context drifts too — documentation, agent instructions and memories describe the system as it was — so drift is managed for the people and the tools alike.

Understanding is what makes ownership possible. A Steward who does not know why something matters cannot judge a Farmer's output, cannot notice when an automation fails or a schedule silently stops running (Section 4.5), and cannot take responsibility for either; the more the farm automates, the more human understanding matters. Stakeholders extend trust in the team's judgment when they see that understanding, and it shows in the questions Stewards ask: the premise of a question, and the stakeholder's reaction to it — a puzzled or redirecting reaction locates a misunderstanding precisely — are the most direct visible evidence of where understanding stands. The depth required is bounded by what the software must do: the workflows it supports, the outcomes, and the options stakeholders decide between.

## 10. Context Mining

Context mining is the systematic process of extracting actionable intelligence from raw stakeholder interactions. It is the refinery that turns the Sun's energy into soil nutrients.

### The Raw Ore

Every stakeholder interaction produces raw context:

- **Meeting transcripts** — recorded and transcribed automatically
- **Harvest review recordings** — the highest-density context source
- **Email threads and chat conversations** — async stakeholder input
- **Support tickets and user feedback** — the Sun's indirect signals
- **Ad-hoc requests and hallway conversations** — captured via notes or voice memos

None of this is useful in raw form. A ninety-minute meeting transcript contains perhaps ten minutes of actionable context buried in discussion, tangents, and social interaction. The value is in the extraction.

### The Mining Process

*Status: practiced. Extraction is drafted by automation and gated by the Scientist.*

**Step 1: AI-Assisted Extraction**

Raw transcripts are fed to AI tools with structured prompts that extract, for a person to check:

- **Explicit requests** — things the stakeholder directly asked for
- **Implicit priorities** — topics that received disproportionate discussion time or emotional weight
- **Reactions to demos** — positive signals (excitement, follow-up questions) and negative signals (confusion, silence, "that's not what I meant")
- **Business context** — market pressures, competitive mentions, timeline drivers, regulatory concerns
- **Terminology mapping** — how the stakeholder names things versus how the codebase names them
- **Conflicts and tensions** — disagreements between stakeholders that signal competing priorities

**Step 2: Categorization and the Human Gate**

Extracted items are automatically categorized by the same AI pipeline into:

- **Seeds** — new work items ready for the Seedkeeper to evaluate and prioritize
- **Soil amendments** — documentation updates, architectural notes, or context that should be embedded in the codebase
- **Weather forecasts** — emerging risks, shifting priorities, or signals that current plans may need adjustment
- **Backlog refinements** — changes to existing issues based on new context

The Scientist builds and maintains the extraction and categorization tooling, and gates its output. Nothing extracted becomes soil until a person has reconciled it against the source. The full transcript is the source; a summary is only an index into it. Every ruling that leaves the gate carries the speaker's words and where they said them. Transcripts mishear words and domain terms, merge or mislabel speakers, duplicate passages, and record a statement and its reversal later in the same meeting or a later one; extraction pulls items from the wrong meeting into a crop's backlog. The gate resolves contradictions in favor of the later statement and records the correction, the Seedkeeper reconciles the result against the Sun's intent, and Stewards flag misreads at the Retrospective. The Scientist's ongoing work is to push the reading further into automation while keeping the judgment: better prompts, structured capture in the room, tooling that does the first pass, and a gate that gets faster without disappearing.

**Step 3: Integration**

Categorized items are routed to the appropriate role:

- Seeds → Seedkeeper for backlog prioritization
- Soil amendments → Scientist for implementation (or delegation to Farmers)
- Weather forecasts → Weatherkeeper for monitoring adjustments
- Backlog refinements → Seedkeeper and Scientist jointly for evaluation

Integration finishes before the next Planning, a second named owner (the Seedkeeper by default) checks that it did, and it ends in one of two places. Every ruling becomes either a tracked work item or a dated entry in the shared reference of rulings that people and agents read, where a later ruling supersedes an earlier one and a correction is marked as such. A ruling that becomes neither is a mining failure, not a detail: it will be asked again.

### Harvest Review Mining

The cycle Review receives the deepest mining because reactive context is the most valuable context, and the harvest review — the go/no-go that closes a harvest window (Section 5.3) — is its densest instance. When the Sun reacts to working software, it reveals:

- The gap between what they asked for and what they actually wanted
- Features they assumed would exist but never requested
- Priorities that shifted since the harvest was agreed
- Mental models that differ from the team's assumptions

The Scientist should ensure Review transcripts are extracted within 24 hours of the ceremony and gated before the next Planning, while the reactions are still fresh and the team can still recall the nuances that transcripts miss. Extraction is assisted by the tooling; the Scientist reads this highest-value source with particular care, verifying that implicit priorities and stakeholder reactions were captured accurately and that every ruling made aloud reached the record.

### Mining Discipline

Context mining is not a one-time activity — it is a continuous, AI-assisted and human-gated process that follows the ceremony cycle. The cadence:

- **After every stakeholder meeting** — extraction and categorization run on the transcript, and the Scientist gates the output before it moves
- **Routing** — gated items are routed to the appropriate roles (seeds to the Seedkeeper's backlog, soil amendments to the Scientist's queue, weather forecasts to the Weatherkeeper's monitoring rules), and each Review's rulings are integrated before the next Planning
- **Every cycle** — the Scientist reviews the process: what did extraction get wrong, what did the gate catch, which rulings never reached the record?
- **At Planning** — the full context mining backlog is reviewed and prioritized alongside traditional backlog refinement
- **In fallow** — the Scientist tunes the pipeline: adjusts extraction prompts, refines categorization rules, and addresses any systematic misclassifications identified during the cycle reviews

The goal is to never let raw context sit unmined for more than one week. Stale context loses value rapidly — the team's memory of the meeting fades, priorities shift, and the connection between what was said and what should be built becomes harder to trace. Automation is what makes this goal achievable: it does the first pass and points the reader at the passages that matter, and the person keeps the judgment. The gate's cost is real, and a Scientist who feels it is not failing at automation; they are doing the part of mining that the framework asks a human to do.

## 11. One Farm, Multiple Products

AI-accelerated development changes more than velocity — it changes portfolio dynamics. When AI agents can write code across multiple codebases and Stewards can leverage Farmer workflows they have already mastered, the Sun's natural ambition expands. Stakeholders who see one product shipping faster will want two products shipping faster. This is not scope creep — it is the Sun doing what the Sun does. The farm must be structured to serve it.

Traditional Scrum handles multiple products by running multiple Scrums — separate teams, separate ceremonies, separate backlogs, separate overhead. GAIA Scrum handles multiple products by running **one farm with multiple crops**.

### The Structure

A multi-product GAIA Scrum farm shares infrastructure and splits where products diverge:

**Shared across all products:**

- **One Sun** — stakeholders managing a portfolio of products, not isolated projects
- **One Scientist** — the connective tissue who sees across all crops, maintains shared infrastructure, and ensures the Farmer workflows and AI tooling serve every product consistently, and settles claims by two crops on the same Stewards (Section 4.3)
- **One Weatherkeeper** — monitoring all products continuously, classifying severity, generating shift briefs that cover the entire farm

**Per product:**

- **One Seedkeeper** — each product has its own Seedkeeper who owns that crop's backlog, manages its relationship with the Sun, and regulates scope for that product *(Status: proposed.)*
- **Steward teams** — each product has a primary team of Stewards who know that crop's business logic deeply (several Stewards on one crop, as distinct from cross-pollination: the invariants and the open gap are in Section 4.4, Ownership)
- **Farmers** — AI agents work across products based on issue availability, guided by the per-product context in the soil

This structure is why the Scientist is one person, not one per product. The Scientist's value in a multi-product farm is precisely their cross-cutting view — they see the patterns, shared infrastructure, and architectural decisions that span products. A Scientist per product would create silos. A single Scientist who understands both codebases builds shared tooling, shared conventions, and shared soil quality standards that benefit every crop.

### Steward Cross-Pollination

The most powerful consequence of AI-assisted development is that Steward knowledge becomes transferable across products.

In a traditional development environment, a developer who knows Product A's codebase deeply cannot contribute meaningfully to Product B without months of onboarding. The business logic is different. The architecture is different. The conventions are different. Moving a developer between projects is expensive and slow.

In a GAIA Scrum farm, this changes — because the Steward's most critical skill is not product-specific domain knowledge. It is knowing how to guide Farmers effectively. A Steward who has mastered the art of reviewing AI-generated pull requests, structuring issues for Farmer consumption, and evaluating whether Farmer output actually solves the underlying problem carries that skill across any product.

When a Steward who normally tends Product A rotates to Product B:

- They will not know Product B's business logic as deeply — this is expected. They operate at reduced efficiency initially, not zero efficiency.
- They *will* know how to read Farmer output, how to request changes effectively, how to use AI tools to self-discover in an unfamiliar codebase, and how to evaluate whether a PR actually solves the issue it claims to address.
- The Farmers bridge the codebase — the Steward guides the Farmer using the structured context in the soil, and the Farmer's output teaches the Steward the product's patterns as they review it. Farmers do not teach the business domain.
- Over time, the rotating Steward absorbs Product B's business logic cycle by cycle, through active review combined with active teaching from the people who hold the domain, and keeps learning after that (Section 9, Expertise Drift).

This is cross-pollination: Stewards carry Farmer workflow knowledge from one crop to another, the act of tending a new crop teaches them its patterns, and the crop's stakeholders, operators, Seedkeeper and Scientist teach them its domain.

### What Cross-Pollination Requires from the Scientist

Steward rotation only works if the soil is rich enough to support it. A Steward arriving at an unfamiliar product with no documentation, no architectural context, and no business logic explanation will fail — not because they lack skill, but because the soil is too thin for self-discovery.

The Scientist must maintain **per-product business logic documentation** as a core externalization responsibility:

- What the product does, who uses it, and why it exists — in terms a Steward from another product can absorb quickly
- How the product's architecture differs from the farm's other products — where the conventions diverge and why
- Domain-specific terminology that a rotating Steward will encounter in the codebase, issues, and stakeholder conversations
- The product's relationship with the Sun — what the stakeholders care about most, what they are sensitive to, where the known gaps are

This documentation is not a wiki that gets written once and forgotten. It is living soil that the Scientist updates as the product evolves — and one of the most important fallow investments the Scientist can make.

Documentation is the orientation, not the whole. Understanding of the business domain is built by active teaching from the people who hold it — stakeholders, operators, the Seedkeeper and the Scientist — through worked examples, real artifacts and walkthroughs of how users actually work, and the farm budgets time for it in the ceremony cycle and around every rotation. Newcomers and leaders alike need it, because the teachers are often still learning the domain themselves; the questions a Steward asks are how everyone can see it working (Section 9, Expertise Drift).

### Training Stewards in Scientific Thinking

The Scientist should always aspire to train Stewards in scientific thinking — not to create more Scientists, but to raise the quality of tending across every product.

A Steward who thinks scientifically does not just review Farmer output — they ask questions about the system:

- *Is this Farmer output consistent with the patterns we established, or is the Farmer drifting?*
- *Is this bug a one-off, or is it an erosion pattern that signals deeper soil problems?*
- *Would documenting this decision help the next Steward who touches this code — or the next Steward who rotates in from another product?*
- *Am I doing this manually because it genuinely requires human judgment, or because nobody has structured it for AI execution yet?*

A team of Stewards who think this way is a fundamentally different team than one that merely reviews PRs. They actively improve the soil as they tend. They generate context as a byproduct of their judgment. They make cross-pollination easier for the Steward who comes after them.

This is the Scientist's deepest form of knowledge externalization — not just encoding *what* they know into the soil, but encoding *how* they think into the Stewards. The farm becomes self-improving. Every season, the Stewards are better. Every rotation, cross-pollination is smoother. Every product benefits from the scientific discipline that the Scientist instilled. It includes coaching how Stewards direct Farmers (Section 4.4) and the tool learning in Section 4.3, The Bus Factor.

### Why One Farm, Not Two

The alternative to a multi-product GAIA Scrum farm is running separate Scrums — separate Scientists, separate Weatherkeepers, separate ceremonies, separate overhead. This works, but it forfeits the compounding advantages:

- **Shared Farmer workflows** — AI tooling, CI/CD pipelines, and automation built once serve every product. Two separate Scrums build the same infrastructure twice.
- **Shared Weatherkeeper** — one monitoring system sees patterns across the entire portfolio. Separate Weatherkeepers cannot detect when a failure in Product A's infrastructure is about to cascade into Product B.
- **Cross-pollinating Stewards** — a team that can rotate across products is resilient to staffing changes, time zone gaps, and the natural ebb and flow of product demand. Separate Scrums create isolated teams that cannot flex.
- **One Scientist, not two** — the Scientist's cross-cutting view is the most expensive knowledge on the farm. Duplicating it across separate Scrums is wasteful and creates divergence. One Scientist with rich soil and a well-built Weatherkeeper can serve a portfolio. Two Scientists serving isolated products will build inconsistent systems.

The Sun naturally thinks in portfolios, not isolated projects. A farm structured to serve the Sun's full vision — one farm, multiple crops, shared infrastructure, cross-pollinating Stewards — is a farm that serves its Stewards of the Sun commitment.

## 12. Mapping to Traditional Scrum

GAIA Scrum does not replace traditional Scrum — it evolves it. The three traditional roles remain as the underlying structure; the six GAIA roles exist in their overlaps and extensions.

```
Traditional Scrum Roles (the three circles):

┌──────────────────┐  ┌──────────────────┐  ┌──────────────────┐
│  Product Owner   │  │   Scrum Master   │  │    Developer     │
└──────────────────┘  └──────────────────┘  └──────────────────┘

GAIA Roles mapped to the Venn diagram:

  The Sun        → External to the diagram (Stakeholders — the energy source)
  Seedkeeper     → Primarily Product Owner (also the canopy regulating scope)
  Weatherkeeper  → The Scrum Master's operational work, automated
  Stewards       → Primarily Developer (human judgment layer, Stewards of the Sun)
  Farmers        → Subset of Developer (AI execution layer)
  Scientist      → Scrum Master accountability, plus technical lead
```

### Key Differences from Traditional Scrum

| Traditional Scrum | GAIA Scrum |
|---|---|
| Sprint commitment | A dated harvest with tradable scope; the ceremony cycle is the fast loop |
| Ceremonies tied to sprint boundaries | Ceremony cadence (1–2 weeks) runs independently of harvests |
| Daily standup | Async shift brief generated by the Weatherkeeper, plus each Steward's check-in and check-out |
| Scrum Master does the operational work by hand | The Weatherkeeper automates the operational work; the accountability stays with a person, the Scientist |
| Developer writes the code | Farmers write the code; Stewards make judgment calls |
| Product Owner sets priorities | Seedkeeper plans long-term; Scientist bridges vision to AI execution |
| Stakeholders are outside the framework | The Sun is a named role — the energy source the farm depends on |
| Stakeholder access is unstructured | Canopy regulates scope; direct sunlight channels provide ongoing context |
| Bugs are purely negative events | A steady bug flow is healthy; silence is the warning sign |
| Velocity is the key metric | Judgment quality, soil health, and bug patterns are the key metrics (Section 7, Measuring the Farm) |
| Role boundaries are enforced | Roles are a Venn diagram; individuals move fluidly |
| Planning assumes human-speed development | Planning accounts for AI-speed development with human oversight |
| No explicit role for AI tooling infrastructure | Scientist owns the translation layer, farm infrastructure, and context mining |
| Stakeholder meetings are inputs | Stakeholder meetings are mined with AI assistance and a human gate as the richest source of context |
| No mid-sprint checkpoint | Checks at fixed lead times before each harvest |
| Multiple products = multiple Scrums | One farm, multiple crops, shared infrastructure |
| Developers are locked to one product | Stewards cross-pollinate across products |
| Work is assigned to developers | Triage routes settled work to Farmers first; Stewards own the state of their crop |
| Stakeholder questions wait for a meeting | Questions for the Sun are captured continuously and settled inside every cycle |
| Refinement is a meeting with the whole team | The Conveyor: Seedkeeper and Scientist prepare AI-executable seeds mid-cycle |
| Onboarding is documentation plus time | Documentation orients; active teaching by domain holders builds understanding |

## 13. GAIA Scrum for Any Software Team

While GAIA Scrum emerged from a specific context — a distributed team with AI agents, multiple product lines, and a Scientist at the center — its principles generalize to any software team integrating AI tooling into development.

### Foraging vs. Farming

Every team using AI tools is already getting output from them. The question is whether that output is wild growth or cultivated agriculture.

A team without the GAIA Scrum structure is foraging — using AI tools opportunistically, accepting whatever output they produce, and relying on individual developers to figure out how to make AI work for them. This works, the same way gathering wild berries works. You will not starve. But you will never produce predictable, compounding yields.

GAIA Scrum is the decision to farm. It is the deliberate investment in soil quality, in a steady rhythm and dated harvests, in defined roles, and critically, in a Scientist who cultivates the conditions that turn AI tools from unpredictable foraging into systematic agriculture.

### Applying GAIA Scrum to Your Team

**Step 1: Assess your soil.** Before anything else, evaluate your codebase context quality. Is your documentation sufficient for AI tools to navigate? Do your issues have enough detail for AI agents to implement them? Are your tests specific enough to catch regressions? If not, start with fallow.

**Step 2: Identify your Scientist.** This is the most critical hire or role assignment in GAIA Scrum. The Scientist is the person who understands both the architecture and the AI tooling — who can translate human intent into machine-actionable context, design the automations that eliminate repetitive work, and cultivate the soil that everything else depends on. On a small team, this may be your most senior engineer. On a larger team, this should be a dedicated role. What matters is that someone owns the translation layer between what the team wants to build and how AI systems will build it. Without a Scientist, you have tools. With a Scientist, you have a farm.

**Step 3: Name your Sun.** Identify who your stakeholders are and make the relationship explicit. Record and transcribe your meetings with them. Start mining those transcripts — even informally at first. The Sun is your richest source of context, and most teams leave that ore unrefined. A team that systematically mines stakeholder interactions will out-plan a team that relies on written requirements every time. Check that the Sun is invested — that someone holds the vision and will react to working software and rule on what matters — and if nobody does, name that gap on day one (Section 1, Who GAIA Scrum Is For).

**Step 4: Build your Weatherkeeper.** Start with whatever monitoring you have — error logging, CI/CD pipelines, alerting. Add automated context synthesis at shift handoffs. Begin classifying bug severity — even a simple low/medium/high/critical taxonomy helps the team respond proportionally. The Weatherkeeper does not have to be sophisticated on day one; it just has to be consistent.

**Step 5: Establish your rhythm.** Agree on a ceremony cadence with your Sun — one week is recommended for high-efficiency multi-crop farms, two weeks works well for teams with fewer products or stakeholders who prefer less frequent reviews. Agree each crop's first harvest dates with your Sun and record them in the crop's harvest record. A harvest date that moves a second time is the diagnostic signal — investigate whether seeds need better decomposition, soil needs enrichment, or scope needs splitting across crops.

**Step 6: Invest in fallow.** Schedule fallow deliberately. Do not let soil degrade until it forces a crisis. A team that invests in fallow compounds its returns every cycle.

**Step 7: Grow your crops.** If you manage multiple products, resist the urge to run separate Scrums. One farm, multiple crops. Share your Scientist, share your Weatherkeeper, and invest in the cross-product documentation that makes Steward rotation possible. The compounding returns of shared infrastructure and cross-pollinating Stewards will outperform isolated teams within a few seasons.

### Your First Harvest: A Transition Guide

The hardest part of adopting GAIA Scrum is not understanding the framework — it is agreeing the first harvest with a team that has never done it before. Here is a practical sequence for a team transitioning from traditional Scrum or unstructured AI-assisted development.

**Week minus two: Soil assessment.** Before planning anything, the person who will act as Scientist conducts a soil assessment. This is not a philosophical exercise — it is a concrete audit:

- Pick three recent issues that were implemented by AI tools. Were the results good? If not, why? Was the issue description too vague? Was the codebase context insufficient? Were the patterns unclear?
- Review the last month of bugs. Where did they cluster? What does the concentration tell you about which areas need fallow attention?
- Check documentation coverage. Can an AI coding assistant navigate the codebase and answer basic architectural questions accurately? If not, where are the gaps?

Document the findings. This becomes the basis for deciding how much of the first weeks should be fallow versus growth.

**Week minus one: Role assignment and Sun alignment.** Assign the GAIA roles — at minimum, identify the Seedkeeper, the Scientist, and which developers are Stewards. Meet with your stakeholders (the Sun) and explain the new cadence: you will agree a harvest with them: what they will start relying on, the date, and an agreed review date, with scope traded openly when something new comes up. Most stakeholders prefer this — they get a commitment and a date, which is more useful than "we'll see what fits in two weeks."

Record this meeting. Mine the transcript. The Sun's reaction to this conversation will reveal what they actually care about most — and that context should feed directly into your first backlog refinement.

**The first planning ceremony.** Keep it short — two hours maximum. The Seedkeeper presents the top priorities from the Sun. The Scientist evaluates each one for AI-readiness:

- Can this be described specifically enough for a Farmer to implement?
- Does the codebase have sufficient context (documentation, patterns, tests) for AI tools to produce quality output?
- If not, what soil work needs to happen first?

Commit to a first harvest you are confident of: a small piece of real use the Sun will start a few cycles from now, with its dates in the crop's harvest record. It is better to undercommit and deliver a clean harvest than to overcommit and deliver a messy one. Regular ceremony reviews provide ongoing visibility to the Sun — they see progress at every cycle, not just at harvest. But the first harvest review, when the Sun is using what was agreed, sets the tone for the Sun's confidence in the framework — make it a good one.

**Common first-harvest mistakes to avoid:**

- **Skipping the soil assessment.** Teams that jump straight into building without assessing their codebase context will get poor Farmer output and blame the framework instead of the soil.
- **Overloading the Scientist.** The first months are when the Scientist is most tempted to do everything themselves. Resist this. Start externalizing knowledge on day one, even if it slows you down. If the Scientist is crushed by monitoring, triage and alerting, invest in the Weatherkeeper. If the load is facilitation, translation and the mining gate, name seconds for those duties (Section 4.3).
- **Locking out the Sun.** The first instinct of a newly empowered Seedkeeper is often to shield the team from stakeholders entirely. This overcorrects. Keep direct sunlight channels open — the canopy regulates scope, not contact.
- **Treating fallow as optional.** If the soil assessment revealed significant gaps, your first weeks might need to be fallow. That is fine. It is better to invest one to two weeks in soil health than to spend many cycles producing poor harvests and concluding that AI tools do not work.
- **Waiting for questions to arrive on their own.** Stewards new to a domain do not know what to ask, and a question channel with nothing in it reads as calm. Open Questions for the Sun on day one, coach the first questions, and treat an empty channel as a signal, not a success.
- **Sending the Sun a questionnaire.** A list of written questions gets answers for a week or two, then silence, because it reads as homework. Capture questions in writing so they arrive prepared, and ask them in a meeting, where stakeholders talk about them openly and the transcript keeps what they say.
- **Forgetting you are Stewards of the Sun.** The first harvest is exciting — new framework, new roles, new rhythm. It is easy to get absorbed in the mechanics and forget the commitment. Every decision on the way to it should pass the test: does this serve the people the farm exists for?

### How the Framework Changes

GAIA Scrum is revised from its own record. What a Review, a Retrospective, an incident or a training course teaches, and does not fit the current text, is logged as an insight and folded in at the next revision, which arrives as a versioned change with its rationale. A farm that adopts the framework should keep the same log: the framework describes what one farm has learned so far, with each rule marked for how far practice supports it, and it is corrected when a farm learns otherwise.

### The Core Principle, Restated

You reap what you sow.

The teams that thrive with AI tooling are not the ones with the most powerful models or the most automations. They are the ones with the richest soil — the clearest context, the most thorough tests, the most thoughtful architecture, the Scientist who cultivates it all, and the direct connection to the Sun that ensures every season's growth serves the people the farm exists for. We are Stewards of the Sun. AI multiplies what you give it. Give it good soil and your harvest will be extraordinary. Give it poor soil and no amount of automation will save you.

## Appendix: Revision Notes

### v2.3 (draft)

- **Endless Summer was added (Section 5.7).** v2.2 assumed that the Sun would let agreed work finish or accept a trade. That assumption does not always hold. The state is named, the Sun may choose it, and its cost is recorded in a fallow debt ledger. Everything in the section is proposed.
- **Supporting changes** in Sections 2, 3, 4.1, 4.3, 4.5, 5 (introduction), 5.1, 5.4, 5.5 and 7 point to it.

**Why tilt and not distance (v2.3).** "The Sun is too close, so there are no seasons" sounds like the common mistake that distance causes seasons. It does not; axial tilt does. Closeness still matters, because tides from a nearby star erode a planet's tilt and can lock its rotation (Heller, Leconte and Barnes, "Tidal obliquity evolution of potentially habitable planets", Astronomy & Astrophysics, 2011). The metaphor holds as long as it runs through the tilt.

### v2.2

- **Seasons became harvests and fallow (Section 5).** Seasons were tried twice. Seasons called by the Scientist and Seedkeeper lapsed, and dated seasons produced a record that went out of date within weeks while the team stopped using the words. Only the harvest and fallow carried decisions, so they are what remains, and the ceremony cycle is the only rhythm.
- **The canopy became a trade rule (Sections 4.1, 5.2).** The rule that new requests wait for a later season did not hold in practice. The canopy now keeps a request from silently displacing the harvest scope.
- **The Scientist's role is written as practiced (Section 4.3).** The Scientist holds the Scrum Master's accountability and settles capacity between crops. The Weatherkeeper automates the operational work and no longer "replaces the Scrum Master".
- **Farmers have two modes (Section 4.6).** Steward-directed sessions became a mode of their own. Rules were added for agent identity, outside input and what a Farmer cannot reach.
- **Every rule carries a status mark (Section 1).** The framework is presented as a field report from one farm.
- **One team's file names, links and tool names were removed.**

Still open in v2.2 and unchanged in v2.3: the rule that answers to Questions for the Sun come only from meetings (Section 7; Section 9 still says "answered asynchronously"), the auto-approval wording in Section 1, and the definitions of crop lifecycle stages other than maintenance.

### Earlier notes

**Why dates (v2.0).** Earlier versions let the Scientist and Seedkeeper call each transition when the work was done, and expected growing seasons to finish in one to three weeks. In practice the calls lapsed, and the arc the Sun actually planned around was tracked outside the framework as dated milestones. Tying seasons to the dates the Sun already plans around keeps them slow, and makes the current stage something a tool can compute instead of something a person has to announce.

**Why the demonstration anchors the Review (v2.0).** Earlier versions settled the week's stakeholder questions in a block of the Review. Once there is a build to show, that block pulls the Review into theory and away from the state of the crop and what its harvest still lacks. The demonstration is what draws the Sun's reactions and confidence, so it keeps the Review; the questions keep their own channel and a capped share of the room.

**Why answers come from meetings, not writing (v2.1).** The farm tried routing the questions that did not fit the Review to the stakeholders in writing, through a chat tool. That did not last: a stream of written questions reads as homework. People talk about the same questions openly and with conviction in a meeting, and the transcript captures more than anyone would type. So the questions are still captured in writing all week, prepared with options and examples, and then asked in the room, at the Review or in a session booked for them.

**Why a human gate (v2.0).** Earlier versions described mining as a pipeline that runs automatically while the Scientist monitors its quality. In practice the extraction is read against the recording and corrected before it is used — by the Scientist, with the Seedkeeper and Stewards catching misreads — because the raw material is contradictory and the transcripts are imperfect. v2.0 describes that guided synthesis accurately: the automation makes the reading tractable, and the gate is real, recurring work whose cost belongs in the Scientist's load.

**Why teaching (v2.0).** v1.7 expected Farmers and the act of tending to teach a rotating Steward the domain. In practice Farmers taught the codebase's patterns, and domain understanding came from the people who hold it; v2.0 says so.
