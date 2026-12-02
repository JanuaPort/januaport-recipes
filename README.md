# januaport-recipes

**English** · [Deutsch](README.de.md)

Recipes for JanuaPort: use-case patterns that an AI and a human build together on a JanuaPort installation.

JanuaPort is a self-hosted MCP gateway. It connects AI assistants to a company's existing systems with
fine-grained permissions and records access in an append-only audit log. The core of JanuaPort is
proprietary software of JanuaPort GmbH and is not part of this repository. This repository is one of the
open edges around it.

- **License:** Apache License 2.0 ([`LICENSE`](LICENSE), [`NOTICE`](NOTICE))
- **Links:** [januaport.ai](https://januaport.ai) · [Security policy](SECURITY.md) · [Contributing](CONTRIBUTING.md)
- **Language:** The recipes and the format description are currently written in German.

No customer data, no keys, no operator values in this repository.

---

## What lives here

A **recipe** describes what an AI working together with a human needs in order to build a use case on a
JanuaPort installation: integrations, Kartei record types (structured records), access rights, an agent
instruction, scripts and checkpoints. Structure and rules: [`REZEPT-FORMAT.md`](REZEPT-FORMAT.md).

App recipes include readable browser sources and instructions for importing an
uncompressed TAR with `jnpt app import`. Imports are always stopped; the operator
assigns the carrier, teams and pins, checks open items and explicitly takes the app live.
See the [app recipe format](REZEPT-FORMAT.md#app-rezept) and [checks](pruefung/app-rezepte/README.md).

Every recipe states its status honestly, in three levels: **thought through** (worked out, not run),
**tried** (ran against an installation) and **proven** (in operation at a customer).

| Recipe | Goal | Status |
|---|---|---|
| [`rezepte/steuer-app`](rezepte/steuer-app/REZEPT.md) | View schedules, enable or disable them, and trigger an existing device setup through the control tools. | **Thought through.** Core load and import checks passed; installation evidence pending. |
| [`rezepte/monitor-app`](rezepte/monitor-app/REZEPT.md) | Read the curated use-case monitor in a browser. | **Thought through.** Core load and import checks passed; installation evidence pending. |
| [`rezepte/orderdesk-app`](rezepte/orderdesk-app/REZEPT.md) | A small PC app with an English interface for demos: look at open orders, mark one for follow-up in the Kartei and start a device setup on this PC. Demo data only. | **Thought through.** Source checks and a headless-browser run against synthetic answers passed; native PC-window check and installation evidence pending. |
| [`rezepte/drehbuch-desktop-schritt`](rezepte/drehbuch-desktop-schritt/REZEPT.md) | An AI agent prepares work in the Kartei, a pinned Python script performs the desktop step, and the AI evaluates the Kartei result. | **Thought through.** Stage 2; joint live acceptance with the installation pending. |
| [`rezepte/geo-stichprobe`](rezepte/geo-stichprobe/README.md) | Measure mentions and citations of januaport.ai across 13 fixed questions in two AI search tools; store only a trend signal. | **Tried.** Stage 2; ran on an installation (2026-11-03, 13 × 2 questions, 26 records). |
| [`rezepte/pvs-desktop-rpa`](rezepte/pvs-desktop-rpa/README.md) | Prepare PVS reception and two monitor views with a Python core, synthetic mock and offline tests. | **Thought through.** Real adapter and runner result handoff pending. |
| [`rezepte/python-bibliotheken-bauen`](rezepte/python-bibliotheken-bauen/README.md) | Build Python 3.12 wheels and a hash lock from a short requirements.in, check them and propose a PR in the operator repository. | **Tried.** Stage 2; proven on Linux server pins (showcase, 29.10.); Windows desktop pins thought through. |
| [`rezepte/zahlungseingang`](rezepte/zahlungseingang/REZEPT.md) | The AI matches incoming payments from the bank statement to documents, a human approves each case, a robot books them in a business system that has no interface. | **Tried.** Ran at a pilot customer against real operations; acceptance is pending. The published record type, instruction and robot scripts were rewritten for publication. |
