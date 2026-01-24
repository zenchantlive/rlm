# ADR-0001: Use TailwindCSS v4 and PostCSS

**Status**: Accepted  
**Date**: 2026-01-22  
**Deciders**: Zenchant, Antigravity

## Context and Problem Statement
We need a robust, modern styling solution for the RLM Chat System that supports rapid UI development, dark mode, and works seamlessly with Next.js 16 (Turbopack).

## Decision Drivers
*   **Performance**: Need minimal runtime overhead.
*   **Developer Experience**: Fast build times with Turbopack.
*   **Maintenance**: Standard utility classes to avoid CSS code rot.

## Considered Options
1.  **TailwindCSS v4 (Alpha/Beta)**: The cutting-edge version with significant performance improvements.
2.  **TailwindCSS v3**: The stable standard.
3.  **CSS Modules**: Native Next.js support but slower development speed.

## Decision Outcome
Chosen option: **TailwindCSS v4**, because it offers a simplified configuration (CSS-first) and significant performance gains which are critical for a large application.

### Positive Consequences
*   Zero configuration file (`tailwind.config.js` is minimal/optional).
*   Faster compilation times.
*   Native CSS variable support.

### Negative Consequences
*   **Native Binary Requirements**: Requires platform-specific binaries (like `lightningcss`) which can cause cross-platform install issues (as seen with the Windows build error).
*   Ecosystem compatibility lagging slightly behind v3.

## Mitigation Strategy
To address the Windows binary issue, we explicitly document the need for `lightningcss-win32-x64-msvc` in `system_patterns.md` and ensure `package-lock.json` is properly managed.
