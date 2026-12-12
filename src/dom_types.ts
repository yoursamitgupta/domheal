export interface DOMNodeFeatures {
  id: string;
  tagName: string;
  role: string | null;
  ariaLabel: string | null;
  innerText: string;
  classes: string[];
  attributes: Record<string, string>;
  boundingBox: { x: number; y: number; width: number; height: number };
  parentTagName: string;
}

export type HealingChoice =
  | 'LOCAL_HEAL_EXECUTE'
  | 'FALLBACK_TO_VLM'
  | 'ABORT_ELEMENT_NOT_FOUND';

export interface SelectorHealingResult {
  /** True if local healing failed and escalation/abort is required. */
  noul: boolean;
  /** Top candidate calibrated confidence score (0.0000 - 1.0000). */
  score: number;
  healedSelector: string | null;
  choice: HealingChoice;
  executionTimeMs: number;
}

/**
 * Minimal structural interface compatible with Playwright's `Page`.
 */
export interface PageLike {
  click(selector: string, options?: { timeout?: number }): Promise<void>;
  evaluate<R>(fn: () => R): Promise<R>;
}
