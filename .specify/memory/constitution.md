<!--
Sync Impact Report
Version change: 1.0.0 -> 2.0.0 (MAJOR: Principle I redefined, offline rule removed)
Rationale: Sona moves from a desktop app to a private web app on the learner's
own server (decided 2026-12-25, Phases 7 to 10).
Modified principles:
- I. Local-First Learning -> I. Learner-Owned Server
Unchanged principles: II, III, IV, V
Modified sections:
- Product Boundaries
- Delivery Workflow
Added sections: None
Removed sections: None
Templates and guidance:
- ✅ .specify/templates/plan-template.md
- ✅ .specify/templates/spec-template.md
- ✅ .specify/templates/tasks-template.md
- ✅ .github/copilot-instructions.md
- ⚠ README.md (update when the web server exists, Phase 7)
- ⚠ DESIGN.md (still says "desktop app" and "keys stay on your device";
  the look does not change in Phase 7)
Follow-up TODOs: None
-->
# Sona Constitution

## Core Principles

### I. Learner-Owned Server
Sona MUST store learner content, schedules, progress, generated study material,
audio, and settings on a server that the learner controls. Learner data MUST NOT
be kept on third-party storage, except for backups that the learner sets up.
Sona MUST NOT send telemetry. Outside services, such as language models and
voice, MAY receive only the text needed for the request. When such a service is
down or not set up, saved lessons and review MUST keep working. Using Sona
without a connection to its server is not required. API keys MUST stay on the
server: they MUST NOT be sent to the browser or committed to the repository.
The server MUST listen only on the local machine until it requires a password.

Rationale: privacy and ownership are product promises. They depend on who
controls the data, not on which machine shows it.

### II. Learner-Owned Content Pipeline
Every learning loop MUST begin from learner-supplied or learner-approved
material, such as articles, drama subtitles, or generated sentences saved
locally. Derived notes, cards, and listening drills MUST preserve source
provenance and remain editable by the learner. Features MUST NOT hide study
value inside opaque automation that the learner cannot inspect or correct.

Rationale: Sona exists to turn unlimited personal content into durable study
material without replacing the learner's agency.

### III. Bounded Review Load
Features that create vocabulary cards, listening drills, or any scheduled work
MUST declare how new items are introduced, capped, deferred, and recovered after
missed days. Default behavior MUST optimize for a calm, sustainable workload
instead of maximum throughput. Backlog recovery MUST avoid forcing a learner
through an unbounded catch-up session.

Rationale: review must stay useful at scale, or the product fails its core
purpose.

### IV. Listening and Reading Reinforce Each Other
Study flows MUST treat text, audio, and review state as one connected learning
system. Features that add listening practice MUST keep the underlying text and
vocabulary context accessible. Features that derive text study material MUST
retain a path into pronunciation or listening practice whenever the source and
tooling permit it, including clear fallback behavior when TTS is unavailable.

Rationale: Korean acquisition improves faster when reading, pronunciation, and
review are designed together rather than as isolated tools.

### V. Personal-Use Simplicity, Public-Ready Architecture
Sona MUST stay simple enough for single-user maintenance while remaining ready
for public sharing without architectural rewrites. New dependencies, services,
background processes, or vendor lock-in require explicit justification in the
plan, especially if they raise install complexity or operating burden. Data
formats, configuration, and migration paths MUST assume future public release
even while the product is built first for personal use.

Rationale: the app is personal-first, but the architecture must not trap future
distribution behind a redesign.

## Product Boundaries

- Sona MUST run in a web browser and optimize for self-directed Korean language
	study on desktop-class screens first.
- The product MUST support learner-provided source material as the primary path
	to new study content; generated material may supplement that flow but MUST NOT
	become the only meaningful path.
- The product MUST NOT need subscriptions, user accounts, or multi-tenant
	infrastructure. One password for the learner is allowed.
- Paid outside services MUST NOT be required to study saved content.
- Changes to persistence MUST preserve existing learner data through explicit
	migrations, import/export compatibility, or documented recovery steps.

## Delivery Workflow

- Every specification MUST document the local data it creates or mutates, the
	source provenance it preserves, the review-load impact it introduces, and any
	fallback behavior when TTS or another outside service is not available.
- Every implementation plan MUST pass a Constitution Check covering
	learner-owned server operation, learner-owned content, bounded review load, listening and reading
	integration, and complexity justification for any new dependency.
- Any feature that changes scheduling, persistence, content derivation,
	import/export, or TTS orchestration MUST include automated regression coverage
	plus a manual acceptance path from import to study to review.
- Release readiness MUST verify that saved content works without outside
	services, that existing learner data survives the upgrade, and that no new
	flow sends learner data to third-party storage.

## Governance

- This constitution supersedes conflicting project habits, ad hoc preferences,
	and temporary implementation shortcuts.
- Amendments MUST be made in the same change as any required template or process
	updates, with a short rationale and impact statement recorded in the Sync
	Impact Report.
- Compliance MUST be reviewed at specification, planning, task generation, and
	code review time. A change that fails a constitution gate MUST either be
	revised or carry an explicit, time-bounded exception approved in writing.
- Versioning follows semantic versioning for governance documents: MAJOR for
	incompatible principle changes or removals, MINOR for new principles or
	materially expanded guidance, and PATCH for clarifications that do not change
	meaning.
- Operational guidance may evolve in other files, but those files MUST remain
	consistent with this constitution.

**Version**: 2.0.0 | **Ratified**: 2026-04-18 | **Last Amended**: 2026-12-25
