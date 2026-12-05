---
name: nodeverse-architecture
description: >-
  Fast codebase map and token-saving file-lookup guide for NodeVerse. Use at the
  start of feature, bugfix, or refactor tasks in NodeVerse to locate exact
  files, data models, stores, and flows without scanning the entire repository.
---

# NodeVerse Architecture & Fast File Map

Use this map to jump directly to the relevant file instead of listing or reading whole directories.

## Token-Saving Reading Rules

- **Large files — never read in full:** Search first with `Select-String` / `rg -n`, then read only the target line range:
  - `src/i18n/translations.ts` (~1,555 lines)
  - `src/db/localDb.ts` (~527 lines)
  - `src/index.css` (~499 lines)
- **Skip generated/native folders:** Covered by `.agentignore` (`node_modules/`, `dist/`, `src-tauri/target/`, `android/app/build/`, `android/.gradle/`, `package-lock.json`).

## Core Data Model (`src/types/`)

- `src/types/graph.ts` — `ViewMode` (`'2d' | '3d' | 'forum'`), `BoardData`, `NodeData`, `EdgeData`, `GroupData`, `NodeStatus`, `EdgeType`, `EdgeDirection`, `DEFAULT_BOARD_ID`
- `src/types/cloud.ts` — Cloud drive provider & sync snapshot types
- `src/types/community.ts` — Forum posts/comments, local user records, shared mindmap records

## State & Persistence (`src/store/`, `src/db/`)

- `src/store/useGraphStore.ts` — Active board, nodes, edges, groups, selection, undo/history, CRUD actions
- `src/store/useSettingsStore.ts` — Theme, `Locale` (`'vi' | 'en'`), AI connector settings, UI preferences
- `src/store/useSyncStore.ts` — Sync status & cloud provider coordination
- `src/store/useAuthStore.ts` & `src/store/useCommunityStore.ts` — Auth & forum state
- `src/db/localDb.ts` — `NexusMindDB` (Dexie IndexedDB `nexus_mind_db`: `boards`, `nodes`, `edges`, `groups`, `meta`, `users`, `forumPosts`, `forumComments`, `sharedMindmaps`)
- `src/db/syncService.ts` — Local-to-Supabase sync
- `src/db/cloud/` — `cloudDriveSync.ts`, `snapshotParser.ts`, `oauthPkce.ts`, and providers (`googleDriveProvider.ts`, `oneDriveProvider.ts`, `dropboxProvider.ts`, `wpsDriveProvider.ts`)

## UI & Canvases (`src/components/`)

- `src/App.tsx` — Root shell, global shortcuts, lazy-loaded modals, custom events (e.g. `nv-open-ai`)
- `src/components/canvas2d/` — `Canvas2D.tsx` (`@xyflow/react`), `MindNode.tsx`, `GroupNode.tsx`, `RelationEdge.tsx`, `CanvasContextMenu.tsx`, `MultiSelectBar.tsx`
- `src/components/canvas3d/` — `Canvas3D.tsx` (`3d-force-graph` + `three`), `spriteHelper.ts`
- `src/components/forum/ForumView.tsx` — Community forum view
- `src/components/layout/` — `TopBar.tsx`, `DesktopSidebar.tsx`, `TabletFloatingBar.tsx`, `MobileBottomBar.tsx`
- `src/components/ui/` — Modals (`NativeModal.tsx`, `AiAssistantModal.tsx`, `ExportImportModal.tsx`, `CommandPalette.tsx`, `SyncModal.tsx`, `ShareModal.tsx`, `IncomingShareModal.tsx`, `AuthModal.tsx`, `ShortcutsModal.tsx`), Inspectors (`InspectorPanel.tsx`, `NodeInspector.tsx`, `EdgeInspector.tsx`, `GroupInspector.tsx`), `WorkspaceSwitcher.tsx`, `PresentationHud.tsx`, `ErrorBoundary.tsx`

## Pure Utilities (`src/utils/`)

- `src/utils/aiService.ts` — 10-connector AI engine (Claude, ChatGPT, Gemini, Grok, DeepSeek, Kimi, Ollama, Antigravity, NotebookLM, Local heuristic)
- `src/utils/mindmapConnectors.ts` — Regex/stack parsers & exporters for OPML, FreeMind (`.mm`), Mermaid (`.mmd`), NotebookLM notes (Node-safe, no `DOMParser`)
- `src/utils/exportImport.ts` — JSON, SVG, PNG, Markdown, Mermaid export/import
- `src/utils/graphGeometry.ts` — Subtree collapse, presentation order, 3D group spheres, cross-board bridges (`linkedBoardId`, wikilinks, tags)
- `src/utils/autoLayout.ts` — `@dagrejs/dagre` auto-layout
- `src/utils/validation.ts`, `src/utils/shareCodec.ts`, `src/utils/markdown.tsx`
