# Architecture — DomHeal

## System Flow

```mermaid
flowchart LR
    Playwright_Click -->|ElementNotFound| DOM_Extractor --> Structural_Scorer --> Synthesized_Selector
```

## Deterministic Execution & Failure Modes
- Designed for local-first, low-latency deterministic execution with zero hidden network dependencies.
- Invalid inputs fail closed or return explicit structured error states without crashing the host pipeline.
