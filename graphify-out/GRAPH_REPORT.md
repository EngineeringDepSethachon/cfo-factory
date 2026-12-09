# Graph Report - CFO  (2026-12-09)

## Corpus Check
- 41 files · ~16,574 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 1, .tsbuildinfo 1)

## Summary
- 283 nodes · 701 edges · 9 communities
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 1 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- PlantSummaryScreen.tsx
- service.ts
- core.test.ts
- package.json
- summary.ts
- graph-check.mjs
- compilerOptions
- CLAUDE.md — CFO Factory WebApp (Autonomous Engineer Loop)
- Dependencies & Impact — CFO Factory WebApp

## God Nodes (most connected - your core abstractions)
1. `PlantSummaryScreen()` - 21 edges
2. `ActivityRecord` - 16 edges
3. `Unit` - 15 edges
4. `buildPlantSummary()` - 15 edges
5. `compilerOptions` - 15 edges
6. `QuickEntryPanel()` - 14 edges
7. `SourceInspector()` - 13 edges
8. `StatusPill()` - 13 edges
9. `useMotionPreset()` - 12 edges
10. `MonthlyScopeChart()` - 12 edges

## Surprising Connections (you probably didn't know these)
- `ActivityRecord` --references--> `Scope`  [EXTRACTED]
  src/domain/activities/types.ts → src/core/ef.ts
- `EmissionFactor` --references--> `Unit`  [EXTRACTED]
  src/core/ef.ts → src/core/units.ts
- `ActivityRecord` --inherits--> `EfSnapshot`  [EXTRACTED]
  src/domain/activities/types.ts → src/core/ef.ts
- `createActivity()` --calls--> `resolveEf()`  [EXTRACTED]
  src/domain/activities/service.ts → src/core/ef.ts
- `EmissionBreakdown` --references--> `Unit`  [EXTRACTED]
  src/core/formulas.ts → src/core/units.ts

## Import Cycles
- None detected.

## Communities (9 total, 0 thin omitted)

### Community 0 - "PlantSummaryScreen.tsx"
Cohesion: 0.09
Nodes (55): motion, react, entriesFor(), auditTrailFor(), scopeLabel(), FAST, MID, NONE (+47 more)

### Community 1 - "service.ts"
Cohesion: 0.09
Nodes (46): loadState(), PersistedState, saveState(), SCHEMA_VERSION, EfVersion, isPeriod(), convert(), baselineOf() (+38 more)

### Community 2 - "core.test.ts"
Cohesion: 0.09
Nodes (30): versions, EfResolutionError, EfSnapshot, EmissionFactor, latestEfVersion(), resolveEf(), calculateEmission(), EmissionBreakdown (+22 more)

### Community 3 - "package.json"
Cohesion: 0.07
Nodes (33): dependencies, @fontsource/ibm-plex-mono@^5.3.2, @fontsource/ibm-plex-sans-thai@^5.3.1, motion@^15.0.2, react@^19.3.1, react-dom@^19.3.1, devDependencies, @types/react@^19.3.3 (+25 more)

### Community 4 - "summary.ts"
Cohesion: 0.17
Nodes (18): Scope, ActivityType, Readiness, readinessOf(), filterByPlantScope(), plantIdsInScope(), PlantScoped, PlantScopeError (+10 more)

### Community 5 - "graph-check.mjs"
Cohesion: 0.10
Nodes (13): declared, edgeKey(), errors, files, GRAPH, nodeIds, real, ROOT (+5 more)

### Community 6 - "compilerOptions"
Cohesion: 0.12
Nodes (16): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+8 more)

### Community 7 - "CLAUDE.md — CFO Factory WebApp (Autonomous Engineer Loop)"
Cohesion: 0.12
Nodes (15): 0. ขอบเขตปัจจุบัน (Scale Stage 1), 1. Execution Mode, 2. Domain & Compliance, 3. UI/UX & Motion, 4. Graphify, 5. Directory Layout, 6. Output Format ท้ายทุกรอบ (ภาษาไทย), Auditability & Calculation Integrity (+7 more)

### Community 8 - "Dependencies & Impact — CFO Factory WebApp"
Cohesion: 0.33
Nodes (5): Dependencies & Impact — CFO Factory WebApp, Impact map — ถ้าแก้ไฟล์นี้ ต้องตรวจอะไร, Node inventory (26), Typed edges ที่สำคัญ, ชั้นสถาปัตยกรรม (ลูกศร = import ได้)

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `PlantSummaryScreen.tsx` to `service.ts`, `package.json`?**
  _High betweenness centrality (0.068) - this node is a cross-community bridge._
- **Should `PlantSummaryScreen.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.08695652173913043 - nodes in this community are weakly interconnected._
- **Why does `motion` connect `PlantSummaryScreen.tsx` to `package.json`?**
  _High betweenness centrality (0.037) - this node is a cross-community bridge._
- **Should `service.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.08583959899749373 - nodes in this community are weakly interconnected._
- **Why does `vitest` connect `package.json` to `service.ts`, `core.test.ts`?**
  _High betweenness centrality (0.036) - this node is a cross-community bridge._
- **Should `core.test.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.09388335704125178 - nodes in this community are weakly interconnected._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.07394957983193277 - nodes in this community are weakly interconnected._