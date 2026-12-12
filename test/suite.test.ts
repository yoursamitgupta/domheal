import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PlaywrightSelfHealer } from '../src/index.ts';
import type { DOMNodeFeatures, PageLike } from '../src/index.ts';

const SAMPLE_CANDIDATES: DOMNodeFeatures[] = [
  {
    id: 'node-0',
    tagName: 'button',
    role: 'button',
    ariaLabel: 'Cancel order',
    innerText: 'Cancel',
    classes: ['btn-ghost'],
    attributes: {},
    boundingBox: { x: 100, y: 500, width: 90, height: 40 },
    parentTagName: 'div',
  },
  {
    id: 'submit-payment-btn',
    tagName: 'button',
    role: 'button',
    ariaLabel: 'Pay and submit order',
    innerText: 'Submit Payment',
    classes: ['tw-bg-indigo-600'],
    attributes: { 'data-testid': 'submit-payment' },
    boundingBox: { x: 220, y: 500, width: 150, height: 40 },
    parentTagName: 'form',
  },
];

describe('dom-heal-sys1', () => {
  const healer = new PlaywrightSelfHealer();

  it('heals mutated CSS selector locally under 80ms', async () => {
    let clickedSelector = '';
    const mockPage: PageLike = {
      async click(selector: string) {
        if (selector === '.legacy-payment-submit') {
          throw new Error('ElementNotFound');
        }
        clickedSelector = selector;
      },
      async evaluate<R>(): Promise<R> {
        return SAMPLE_CANDIDATES as unknown as R;
      },
    };

    const res = await healer.clickWithSelfHealing(mockPage, '.legacy-payment-submit');
    assert.equal(res.noul, false);
    assert.equal(res.choice, 'LOCAL_HEAL_EXECUTE');
    assert.equal(res.healedSelector, '[data-testid="submit-payment"]');
    assert.equal(clickedSelector, '[data-testid="submit-payment"]');
    assert.ok(res.executionTimeMs < 80);
  });

  it('escalates to FALLBACK_TO_VLM when no candidate meets confidence cutoff', () => {
    const res = healer.healFromCandidates('.completely-unrelated-widget-xyz', SAMPLE_CANDIDATES);
    assert.equal(res.noul, true);
    assert.equal(res.choice, 'FALLBACK_TO_VLM');
    assert.equal(res.healedSelector, null);
  });

  it('returns ABORT_ELEMENT_NOT_FOUND when DOM has zero candidates', () => {
    const res = healer.healFromCandidates('.btn-submit', []);
    assert.equal(res.noul, true);
    assert.equal(res.choice, 'ABORT_ELEMENT_NOT_FOUND');
  });
});
