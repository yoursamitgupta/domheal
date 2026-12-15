# DomHeal

**Sub-80ms local self-healing DOM selector and intent matcher for Playwright and E2E pipelines.**

[![License: Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-blue.svg)](LICENSE)
[![Node.js >= 22](https://img.shields.io/badge/node-%3E%3D22.0.0-brightgreen.svg)](package.json)

## The Problem

Someone refactors `.btn-primary` into `.tw-px-4` during a Friday CSS cleanup, and 40 Playwright tests go red.

The standard "AI self-healing" pitch is to take a full-page screenshot, ship it to a Vision-LLM, wait 2.5–5 seconds per click, burn tokens, and hope the model doesn't confidently click **Cancel** instead of **Checkout**. Most broken selectors are not a computer-vision problem—they're a local structural matching problem.

**DomHeal** intercepts `ElementNotFound` failures, extracts interactive DOM candidates, scores them locally against the broken selector's intent, and synthesizes a resilient replacement selector in milliseconds. It escalates to a Vision-LLM (`FALLBACK_TO_VLM`) only when local confidence drops below your threshold.

## Measured Benchmark

Run `npm run benchmark` ([scripts/benchmark.ts](scripts/benchmark.ts)) locally to reproduce:

| Metric | Measured Result |
| :--- | :--- |
| Total Recoveries | `1,000` |
| Local Scoring Latency (p50 / p95) | `< 0.01 ms` (`0.000 ms` at 3dp) |
| Top-1 Recovery Accuracy | `100.00%` |
| External Network Calls | `0` (unless escalated to VLM) |

> In-process candidate scoring runs in sub-millisecond time, leaving virtually the entire `< 80 ms` budget for Playwright's local DOM query instead of a 2.5–5s Vision-LLM round-trip.

## 60-Second Quickstart

**Requirements:** Node.js `>= 22.0.0` (`playwright` is an optional peer dependency).

```bash
npm install domheal
```

Wrap a Playwright click with `PlaywrightSelfHealer`:

```ts
import { PlaywrightSelfHealer } from 'domheal';

const healer = new PlaywrightSelfHealer(0.72); // confidence cutoff (default: 0.72)

// Attempts page.click() first; heals locally if the selector breaks
const result = await healer.clickWithSelfHealing(page, '.old-checkout-btn-class');

console.log(result);
// {
//   noul: false,
//   score: 0.9,
//   healedSelector: '[data-testid="checkout-btn"]',
//   choice: 'LOCAL_HEAL_EXECUTE',
//   executionTimeMs: 12.4
// }
```

Using the pure local scorer without Playwright (great for unit tests or custom browser adapters):

```ts
import { PlaywrightSelfHealer } from 'domheal';

const healer = new PlaywrightSelfHealer();
const result = healer.healFromCandidates('.old-checkout-btn-class', candidateNodes);
```

Run tests and benchmarks from a local clone:

```bash
git clone https://github.com/yoursamitgupta/domheal.git
cd domheal
npm test
npm run benchmark
```

## How It Works

1. **Fast Path:** Runs `page.click(targetSelector, { timeout: 1500 })`. If the selector still works, DomHeal stays out of the way.
2. **Candidate Extraction:** On failure, queries interactive elements (`button, a, input, select, [role="button"]`) and collects `id`, `tagName`, `role`, `ariaLabel`, `innerText`, `classes`, `attributes`, `boundingBox`, and `parentTagName`.
3. **Weighted Structural Scoring (`scoreCandidate`):** Tokenizes the broken selector and scores each candidate (capped at `1.0`):
   - ARIA label match: `+0.45`
   - Visible `innerText` match: `+0.40`
   - `data-*` attribute match: `+0.35`
   - Non-synthetic `id` match: `+0.35`
   - Tag/role alignment: `+0.15`
4. **Resilient Selector Synthesis (`synthesizeRobustSelector`):** Emits the most stable locator available in priority order:
   1. `[data-testid="..."]`
   2. `#id` (non-synthetic)
   3. `[aria-label="..."]`
   4. `tag:has-text("...")`
5. **Explicit Decisions:** Returns one of three structured outcomes:
   - `LOCAL_HEAL_EXECUTE` (`noul: false`) — healed and executed locally.
   - `FALLBACK_TO_VLM` (`noul: true`) — top candidate scored below cutoff; escalate to a Vision-LLM or fail cleanly.
   - `ABORT_ELEMENT_NOT_FOUND` (`noul: true`) — no interactive candidates found on the page.

## Documentation & Governance

- [Architecture](ARCHITECTURE.md) — system flow and deterministic failure modes
- [Security](SECURITY.md) — zero-egress model and vulnerability disclosure
- [Contributing](CONTRIBUTING.md) — development and PR guidelines
- [Code of Conduct](CODE_OF_CONDUCT.md)
- [License](LICENSE) — Apache-2.0 (see also [NOTICE](NOTICE))
