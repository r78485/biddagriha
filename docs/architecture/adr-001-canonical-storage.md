# ADR 001: Canonical Storage and Durable Commands

## Status
Accepted

## Context
Biddalok initially relied on a massive JSON blob (`biddalok_offline_database.json`) persisted via Zustand, `idb-keyval`, and generic IPC file writes. This approach led to:
1. **Data Loss (D01, D02)**: Concurrent writes overwrote entire databases due to non-atomic replace semantics.
2. **Memory Exhaustion**: The entire database was held in renderer RAM.
3. **Lack of Relational Integrity**: No foreign keys or transaction boundaries across entities.
4. **Race Conditions**: Network operations were treated as success immediately (optimistic update without rollback).

## Decision
1. **Canonical Engine**: We adopt **SQLite** (`better-sqlite3`) in the Electron main process for the Desktop target. IndexedDB (Dexie) serves as the local offline store for the browser client target. A future hosted service will utilize PostgreSQL.
2. **Schema & Integrity**: We will maintain standard relational tables in SQLite. Connection-level foreign-key checks (`PRAGMA foreign_keys = ON;`) will be enabled and strictly enforced on every connection.
3. **Transaction Boundary**: The IPC layer will accept discrete typed commands (CRUD operations) wrapped in database transactions, moving away from whole-domain JSON replacement.
4. **UI as a Cache**: Zustand will serve strictly as a query-derived cache for optimistic UI rendering, rather than the source of truth. Mutations must await durable database commits before confirming success.

## Consequences
- Requires a one-time migration adapter to parse legacy JSON blobs and seed the SQLite tables.
- Introduces IPC payload overhead for granular queries, but vastly reduces memory footprint by avoiding full-tree serialization.
- Requires explicit startup hydration stages (open, migrate, reconcile, hydrate, ready).
