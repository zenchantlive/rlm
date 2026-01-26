# Frontend Design Specification: The "Refined Industrial" Workspace

**Date:** 2026-01-24
**Status:** DRAFT
**Author:** Designer Agent
**Mode:** SYSTEM (Design Tokens & Component Specs)

## 1. Aesthetic Direction: "Refined Industrial"

The interface mimics a precision tool found in a high-end workshop. It is dark, structured, and prioritizes content (code/chat) over chrome.

### 1.1 Color Palette (Tailwind Tokens)

| Token | Value | Tailwind Class | Usage |
|-------|-------|----------------|-------|
| **Surface 1** | `#0A0A0A` | `bg-neutral-950` | Main App Background |
| **Surface 2** | `#111111` | `bg-neutral-900` | Panel Backgrounds |
| **Surface 3** | `#1A1A1A` | `bg-neutral-800` | Active States / Hover |
| **Border** | `#333333` | `border-neutral-800` | Dividers, Panel Edges |
| **Text Primary** | `#EDEDED` | `text-neutral-100` | High contrast text |
| **Text Muted** | `#A3A3A3` | `text-neutral-400` | Labels, metadata |

**Accents (The "Pulse" System):**
*   🔵 **Thinking:** `#3B82F6` (`blue-500`) - Planning, Reasoning
*   🟠 **Searching:** `#F59E0B` (`amber-500`) - Retrieval, Context Search
*   🟢 **Writing:** `#10B981` (`emerald-500`) - Coding, File I/O

### 1.2 Typography

*   **Headings:** *Space Grotesk* (or system-ui if unavailable). Tight tracking (`-0.02em`).
*   **Body:** *Inter* (or system-ui). Neutral, legible.
*   **Code:** *JetBrains Mono* (or monospace). 
    *   *Scale:* `text-sm` (14px) for UI, `text-xs` (12px) for metadata.

### 1.3 Spacing & Radius
*   **Grid:** 4px base unit.
*   **Radius:** `rounded-lg` (8px) for containers, `rounded-sm` (4px) for buttons.
*   **Borders:** `1px` solid. No shadows except for the "Pulse" glow.

---

## 2. Component Specifications

### 2.1 The "Pulse" Indicator (Chat)
A minimal status pill that communicates agent activity without noise.

```tsx
// Variant: 'thinking'
<div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-500/10 border border-blue-500/20">
  <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse shadow-[0_0_8px_rgba(59,130,246,0.5)]" />
  <span className="text-xs font-medium text-blue-400">Thinking...</span>
</div>
```

*   **Animation:** The dot pulses (opacity 50% -> 100%).
*   **Shadow:** Colored glow matches the state color.

### 2.2 Workspace Panels (The "Workshop")
The heavy-duty environment for code.

*   **Header:** Height `40px` (`h-10`). Flex row. `border-b`.
*   **Background:** `bg-[#111]`.
*   **File Tree:**
    *   Item Height: `28px`.
    *   Hover: `bg-white/5`.
    *   Active: `bg-blue-500/10 text-blue-400`.
    *   Icon: `w-4 h-4` (Lucide React).

### 2.3 The "Open Workspace" Trigger
A button that bridges the Lobby (Chat) and Workshop.

*   **Placement:** Top-right of Chat or floated bottom-center.
*   **Style:** Ghost button with icon.
*   **Label:** "Open Workspace" -> "Close Workspace".
*   **Icon:** `LayoutTemplate` (Lucide).

---

## 3. Layout & Responsiveness

### 3.1 Split Pane Behavior
We use `react-resizable-panels`.

*   **Default State (Closed):**
    *   Chat: 100% width.
    *   Workspace: 0% (Hidden/Unmounted).
*   **Open State:**
    *   Chat: 40% (Min 300px).
    *   Workspace: 60%.
*   **Resize Handle:**
    *   Width: `4px` (`w-1`).
    *   Color: `bg-transparent` (invisible target).
    *   Hover/Active: `bg-blue-500` (visible feedback).

### 3.2 Mobile Responsiveness
*   **Mobile (<768px):** 
    *   Split View is **disabled**.
    *   Workspace opens as a **Full Screen Modal/Drawer**.
    *   "Back to Chat" button appears in Workspace header.

---

## 4. Interaction Model

### 4.1 Transitions
*   **Drawer Open:** `transform translate-x-full` -> `translate-x-0`. Duration `300ms`. Ease `out-expo`.
*   **Hover States:** Immediate feedback (`duration-75`).

### 4.2 Editor Behavior
*   **Read-Only Mode:** Default for historical files.
*   **Edit Mode:** Triggered by clicking into the editor. "Unsaved Changes" indicator (dot) appears in tab.

---

## 5. Accessibility (Audit)

*   [ ] **Contrast:** Ensure `#A3A3A3` text on `#111` background meets AA (4.5:1). *Correction: Might need lightening to `#B5B5B5`.*
*   [ ] **Focus Rings:** All interactive elements must have `focus-visible:ring-2 ring-blue-500`.
*   [ ] **Keyboard:** Panel resizing must be accessible via Arrow Keys (supported by `react-resizable-panels`).
