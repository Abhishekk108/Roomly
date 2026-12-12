# UI_GUIDELINES.md

## Design Philosophy

Roomly's interface is built around three principles: **clarity**, **calm**, and **speed**. The product deals with a lot of simultaneous information — video tiles, live transcript, chat, AI summaries — so the UI must stay visually quiet and let content breathe rather than compete for attention.

The visual language borrows from **Linear** (precision, restraint, dark-first), **Notion** (structured content, generous whitespace), and **Google Meet** (frictionless real-time controls). Every screen should feel fast, intentional, and premium — never cluttered or "dashboard-heavy."

Core tenets:

- Dark-first, not dark-only
- One primary accent color, used sparingly and purposefully
- Generous spacing over dense information packing
- Motion is subtle and functional, never decorative
- AI-generated content is visually distinct from human-generated content

## Color Palette

| Token | Hex | Usage |
|---|---|---|
| `bg-primary` | `#0B0D12` | App background (dark mode base) |
| `bg-surface` | `#13161D` | Card / panel surfaces |
| `bg-surface-raised` | `#1B1F29` | Modals, popovers, elevated surfaces |
| `border-subtle` | `#242832` | Default borders/dividers |
| `text-foreground` | `#F5F6F8` | Primary text |
| `text-secondary` | `#9CA3AF` | Secondary/muted text |
| `text-tertiary` | `#6B7280` | Placeholder/disabled text |
| `accent-primary` | `#6366F1` | Primary indigo accent (buttons, links, active states) |
| `accent-primary-hover` | `#818CF8` | Hover state for accent elements |
| `accent-secondary` | `#3B82F6` | Secondary blue accent (AI-related elements) |
| `success` | `#22C55E` | Success states, "done" indicators |
| `warning` | `#F59E0B` | Warnings, pending states |
| `danger` | `#EF4444` | Destructive actions, errors |
| `ai-highlight` | `#818CF8` | Used to visually mark AI-generated content |

Light mode uses the same accent values against a `#FFFFFF` / `#F7F8FA` background, but dark mode is the primary, default experience.

In Tailwind, `bg-primary` is the dark app background and `text-foreground` is
the light primary text color. Keep these separate: a single Tailwind color key
is used by both background and text utilities, so `text-primary` would resolve
to the dark background color.

## Typography

**Typeface:** Inter (all weights), used for both UI and content text.

### Type Scale

| Token | Size | Line Height | Usage |
|---|---|---|---|
| `text-xs` | 12px | 16px | Timestamps, meta labels |
| `text-sm` | 14px | 20px | Secondary UI text, chat messages |
| `text-base` | 16px | 24px | Body text, default UI |
| `text-lg` | 18px | 28px | Section headers, card titles |
| `text-xl` | 22px | 30px | Page subheadings |
| `text-2xl` | 28px | 36px | Page titles |
| `text-3xl` | 36px | 44px | Hero/marketing headings only |

### Font Weights

| Token | Weight | Usage |
|---|---|---|
| `regular` | 400 | Body text |
| `medium` | 500 | UI labels, buttons |
| `semibold` | 600 | Headings, card titles |
| `bold` | 700 | Emphasis, hero text |

## Spacing System

An 4px base unit scale is used throughout:

| Token | Value |
|---|---|
| `space-1` | 4px |
| `space-2` | 8px |
| `space-3` | 12px |
| `space-4` | 16px |
| `space-5` | 20px |
| `space-6` | 24px |
| `space-8` | 32px |
| `space-10` | 40px |
| `space-12` | 48px |
| `space-16` | 64px |

## Border Radius

| Token | Value | Usage |
|---|---|---|
| `radius-sm` | 6px | Inputs, small buttons |
| `radius-md` | 10px | Buttons, chat bubbles |
| `radius-lg` | 16px | Cards, panels |
| `radius-xl` | 24px | Modals, large surfaces |
| `radius-full` | 9999px | Avatars, pills, badges |

## Shadows

| Token | Value | Usage |
|---|---|---|
| `shadow-sm` | `0 1px 2px rgba(0,0,0,0.24)` | Subtle card elevation |
| `shadow-md` | `0 4px 12px rgba(0,0,0,0.32)` | Dropdowns, popovers |
| `shadow-lg` | `0 12px 32px rgba(0,0,0,0.40)` | Modals |
| `shadow-glow-accent` | `0 0 0 3px rgba(99,102,241,0.24)` | Focus rings on interactive elements |

## Grid System

- 12-column responsive grid with a max content width of `1440px`
- Standard page gutter: `space-6` (24px) on desktop, `space-4` (16px) on mobile
- Meeting room layout uses a flexible video grid (CSS grid, auto-fit tiles) rather than a fixed column count, since participant count varies

## Button Variants

| Variant | Background | Text | Usage |
|---|---|---|---|
| Primary | `accent-primary` | White | Main call-to-action (Join, Create Room, Ask AI) |
| Secondary | `bg-surface-raised` with `border-subtle` | `text-primary` | Secondary actions |
| Ghost | Transparent | `text-secondary` | Low-emphasis actions, toolbar buttons |
| Destructive | `danger` | White | Leave meeting, delete, remove participant |
| Icon | Transparent, circular | `text-secondary` | Meeting controls (mute, camera, screen share) |

## Inputs

- Default state: `bg-surface`, `border-subtle`, `radius-sm`
- Focus state: `accent-primary` border + `shadow-glow-accent`
- Error state: `danger` border with helper text below in `danger` color
- Placeholder text uses `text-tertiary`
- All inputs use `text-base` with `space-3` internal padding

## Cards

- Background: `bg-surface`
- Border: 1px `border-subtle`
- Radius: `radius-lg`
- Padding: `space-6`
- Hover (interactive cards only): background shifts to `bg-surface-raised`, subtle `shadow-sm`

## Modals

- Background: `bg-surface-raised`
- Radius: `radius-xl`
- Shadow: `shadow-lg`
- Backdrop: `rgba(11,13,18,0.72)` with blur
- Max width: 480px for confirmation modals, 720px for content-heavy modals
- Always dismissible via `Esc` and an explicit close control

## Sidebar

- Fixed width: 280px on desktop, collapsible to icon-only rail (72px) on smaller viewports
- Background: `bg-primary` (slightly darker than main surfaces to recede visually)
- Active nav item: `accent-primary` left border indicator + `bg-surface` background
- Sections separated with `border-subtle` dividers and `text-xs` uppercase labels

## Meeting Controls

- Persistent bottom control bar, centered, floating above the video grid
- Background: `bg-surface-raised` with `shadow-lg`, `radius-full`
- Icon-only circular buttons (`radius-full`) for mute, camera, screen share, chat toggle, AI panel toggle
- Active/enabled state (e.g., camera on): `text-primary` icon
- Disabled/muted state: `danger`-tinted icon background at low opacity

## Chat Panel

- Slide-in panel, fixed width 360px, docked right
- Message bubbles: sender's own messages right-aligned with `accent-primary` background at 16% opacity; others left-aligned with `bg-surface`
- Timestamps in `text-xs`, `text-tertiary`, shown on hover per message group
- Input pinned to bottom of panel with send button as `accent-primary` icon button

## AI Assistant Sidebar

- Visually distinct from the chat panel using the `ai-highlight` accent color and a subtle gradient border to signal "this content is AI-generated"
- Contains: live summary, action items list, decisions log, and the "Ask AI" query input
- Every AI-generated answer includes a source citation chip (meeting name + timestamp) styled as a small `radius-full` pill in `accent-secondary`
- Streaming AI responses use a soft pulsing indicator rather than a traditional spinner

## Empty States

- Centered illustration or icon (monochrome, `text-tertiary`)
- `text-lg` headline + `text-sm` supporting copy in `text-secondary`
- Optional primary button below (e.g., "Create your first meeting")
- Used for: no meetings yet, no transcript yet, no action items detected, no search results

## Loading Skeletons

- Skeleton blocks use `bg-surface-raised` with a subtle shimmer animation
- Match the exact shape/size of the content they're replacing (video tiles, chat bubbles, summary text blocks)
- Never show a blank screen during initial load — skeletons appear immediately

## Responsive Breakpoints

| Breakpoint | Width | Behavior |
|---|---|---|
| `sm` | ≥ 640px | Single-column layout, bottom nav for key actions |
| `md` | ≥ 768px | Sidebar collapses to icon rail, chat/AI panels become full-width overlays |
| `lg` | ≥ 1024px | Full sidebar, video grid + one side panel visible |
| `xl` | ≥ 1280px | Full layout: sidebar + video grid + chat/AI panel simultaneously |
| `2xl` | ≥ 1536px | Max content width enforced (1440px), extra margin added |

## Accessibility

- Minimum contrast ratio of 4.5:1 for body text against its background (verified against the dark palette above)
- All interactive elements have a visible focus state (`shadow-glow-accent`)
- Meeting controls are fully operable via keyboard shortcuts (mute: `M`, camera: `V`, leave: `Ctrl+Shift+L`)
- Live transcript and captions provide an accessible alternative to audio-only communication
- All icon-only buttons include `aria-label` attributes
- Color is never the sole indicator of state (e.g., muted state uses both color and an icon change)
- Respects `prefers-reduced-motion` for all transitions and streaming/pulsing indicators
