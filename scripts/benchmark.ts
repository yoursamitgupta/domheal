import { PlaywrightSelfHealer } from '../src/index.ts';
import type { DOMNodeFeatures } from '../src/index.ts';

const CANDIDATES: DOMNodeFeatures[] = [
  {
    id: 'node-0',
    tagName: 'a',
    role: 'link',
    ariaLabel: 'Home navigation',
    innerText: 'Home',
    classes: ['nav-link'],
    attributes: {},
    boundingBox: { x: 10, y: 10, width: 60, height: 30 },
    parentTagName: 'nav',
  },
  {
    id: 'checkout-submit-v2',
    tagName: 'button',
    role: 'button',
    ariaLabel: 'Complete Checkout',
    innerText: 'Checkout Now',
    classes: ['btn-primary', 'tw-px-4'],
    attributes: { 'data-testid': 'checkout-btn' },
    boundingBox: { x: 400, y: 600, width: 140, height: 44 },
    parentTagName: 'form',
  },
];

const healer = new PlaywrightSelfHealer();
const latencies: number[] = [];
let healed = 0;
const iterations = 1000;

for (let i = 0; i < iterations; i++) {
  const res = healer.healFromCandidates('.old-checkout-btn-class', CANDIDATES);
  latencies.push(res.executionTimeMs);
  if (!res.noul && res.healedSelector === '[data-testid="checkout-btn"]') {
    healed++;
  }
}

latencies.sort((a, b) => a - b);
console.log('=== dom-heal-sys1 Benchmark ===');
console.log(`Total Recoveries  : ${latencies.length}`);
console.log(`p50 Latency       : ${latencies[Math.floor(latencies.length * 0.5)].toFixed(3)} ms`);
console.log(`p95 Latency       : ${latencies[Math.floor(latencies.length * 0.95)].toFixed(3)} ms`);
console.log(`Top-1 Accuracy    : ${((healed / latencies.length) * 100).toFixed(2)}%`);
