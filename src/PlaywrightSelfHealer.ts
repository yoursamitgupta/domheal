import type { DOMNodeFeatures, PageLike, SelectorHealingResult } from './dom_types.ts';

/**
 * Sub-80ms System-1 Self-Healing DOM Selector & Intent Matcher.
 * Intercepts selector failures in Playwright/E2E pipelines, extracts interactive DOM
 * candidate features, scores them locally, and synthesizes a resilient selector.
 */
export class PlaywrightSelfHealer {
  private readonly confidenceCutoff: number;

  public constructor(confidenceCutoff = 0.72) {
    this.confidenceCutoff = confidenceCutoff;
  }

  public async clickWithSelfHealing(page: PageLike, targetSelector: string): Promise<SelectorHealingResult> {
    const startTime = performance.now();

    try {
      await page.click(targetSelector, { timeout: 1500 });
      return {
        noul: false,
        score: 1.0,
        healedSelector: targetSelector,
        choice: 'LOCAL_HEAL_EXECUTE',
        executionTimeMs: parseFloat((performance.now() - startTime).toFixed(2)),
      };
    } catch {
      return await this.healAndExecute(page, targetSelector, startTime);
    }
  }

  /**
   * Pure local candidate scoring helper (useful for unit tests, benchmarks, and non-Playwright adapters).
   */
  public healFromCandidates(brokenSelector: string, candidateNodes: DOMNodeFeatures[]): SelectorHealingResult {
    const startTime = performance.now();
    if (candidateNodes.length === 0) {
      return {
        noul: true,
        score: 0.0,
        healedSelector: null,
        choice: 'ABORT_ELEMENT_NOT_FOUND',
        executionTimeMs: parseFloat((performance.now() - startTime).toFixed(2)),
      };
    }

    const scoredCandidates = candidateNodes
      .map((node) => ({
        node,
        score: this.scoreCandidate(brokenSelector, node),
      }))
      .sort((a, b) => b.score - a.score);

    const topMatch = scoredCandidates[0];
    const duration = parseFloat((performance.now() - startTime).toFixed(2));

    if (topMatch && topMatch.score >= this.confidenceCutoff) {
      return {
        noul: false,
        score: parseFloat(topMatch.score.toFixed(4)),
        healedSelector: this.synthesizeRobustSelector(topMatch.node),
        choice: 'LOCAL_HEAL_EXECUTE',
        executionTimeMs: duration,
      };
    }

    return {
      noul: true,
      score: topMatch ? parseFloat(topMatch.score.toFixed(4)) : 0.0,
      healedSelector: null,
      choice: 'FALLBACK_TO_VLM',
      executionTimeMs: duration,
    };
  }

  private async healAndExecute(
    page: PageLike,
    brokenSelector: string,
    startTime: number,
  ): Promise<SelectorHealingResult> {
    const candidateNodes = await page.evaluate((): DOMNodeFeatures[] => {
      const elements = Array.from(document.querySelectorAll('button, a, input, select, [role="button"]'));
      return elements.map((el, index) => {
        const rect = el.getBoundingClientRect();
        return {
          id: el.id || `node-${index}`,
          tagName: el.tagName.toLowerCase(),
          role: el.getAttribute('role'),
          ariaLabel: el.getAttribute('aria-label'),
          innerText: (el as HTMLElement).innerText || '',
          classes: Array.from(el.classList),
          attributes: Array.from(el.attributes).reduce((acc, attr) => {
            acc[attr.name] = attr.value;
            return acc;
          }, {} as Record<string, string>),
          boundingBox: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
          parentTagName: el.parentElement ? el.parentElement.tagName.toLowerCase() : '',
        };
      });
    });

    const result = this.healFromCandidates(brokenSelector, candidateNodes);
    if (!result.noul && result.healedSelector) {
      await page.click(result.healedSelector);
    }
    return {
      ...result,
      executionTimeMs: parseFloat((performance.now() - startTime).toFixed(2)),
    };
  }

  public scoreCandidate(brokenSelector: string, node: DOMNodeFeatures): number {
    let score = 0.0;
    const cleanTokens = brokenSelector
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim()
      .split(/\s+/)
      .filter((t) => t.length > 1);
    const cleanSelectorStr = cleanTokens.join(' ');

    // Feature Match 1: ARIA label & visible text overlap
    if (node.ariaLabel) {
      const ariaLower = node.ariaLabel.toLowerCase();
      if (cleanSelectorStr.includes(ariaLower) || cleanTokens.some((t) => ariaLower.includes(t))) {
        score += 0.45;
      }
    }

    if (node.innerText) {
      const textLower = node.innerText.toLowerCase().trim();
      if (textLower.length > 0 && (cleanSelectorStr.includes(textLower) || cleanTokens.some((t) => textLower.includes(t)))) {
        score += 0.40;
      }
    }

    // Feature Match 2: Data attributes & non-synthetic ID overlap
    for (const [key, val] of Object.entries(node.attributes)) {
      if (key.startsWith('data-') && val) {
        const valLower = val.toLowerCase();
        if (cleanSelectorStr.includes(valLower) || cleanTokens.some((t) => valLower.includes(t))) {
          score += 0.35;
          break;
        }
      }
    }

    if (node.id && !node.id.startsWith('node-')) {
      const idLower = node.id.toLowerCase();
      if (cleanTokens.some((t) => idLower.includes(t))) {
        score += 0.35;
      }
    }

    // Feature Match 3: Tag/role structural alignment
    if (cleanTokens.includes(node.tagName) || (node.role && cleanTokens.includes(node.role.toLowerCase()))) {
      score += 0.15;
    }

    return Math.min(score, 1.0);
  }

  public synthesizeRobustSelector(node: DOMNodeFeatures): string {
    if (node.attributes['data-testid']) {
      return `[data-testid="${node.attributes['data-testid']}"]`;
    }
    if (node.id && !node.id.startsWith('node-')) {
      return `#${node.id}`;
    }
    if (node.ariaLabel) {
      return `[aria-label="${node.ariaLabel}"]`;
    }
    return `${node.tagName}:has-text("${node.innerText.trim().slice(0, 20)}")`;
  }
}
