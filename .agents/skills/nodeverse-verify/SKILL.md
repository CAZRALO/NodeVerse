---
name: nodeverse-verify
description: >-
  Verification and testing workflow for NodeVerse on Windows PowerShell 5.1.
  Use after editing TypeScript, React, store, DB, or utility files to run
  targeted Vitest suites and full typecheck/test/build checks.
---

# NodeVerse Verification Workflow (PowerShell 5.1)

## 1. Fast Targeted Checks During Iteration

Run only the relevant test file first to save time and output tokens:

```powershell
npx vitest run src/utils/__tests__/graphGeometry.test.ts
```

Store and DB tests (`src/store/__tests__/*.test.ts`, `src/db/cloud/__tests__/*.test.ts`) run in Node using `fake-indexeddb`. Keep `src/utils/` parsers free of browser-only globals like `DOMParser`.

## 2. Final Full Verification (Required Before Finishing)

Run from `d:\AT\project\NodeVerse` using PowerShell 5.1 syntax (no `&&` chaining):

```powershell
npm run typecheck; if ($LASTEXITCODE -eq 0) { npm test }; if ($LASTEXITCODE -eq 0) { npm run build }
```

Confirm all three pass:
1. `npm run typecheck` (`tsc --noEmit`)
2. `npm test` (`vitest run`)
3. `npm run build` (`tsc --noEmit && vite build`)
