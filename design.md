# Universal Styling Template

This file is a reusable, implementation-level styling guide for building polished, low-noise, modern interfaces in the same visual language as this project.

It is intentionally generic and function-agnostic.
Use it as a design system blueprint for any future site.

## 1. Design Philosophy

Build interfaces that feel focused, premium, and calm under interaction.
The style should look intentional without looking overdesigned.

Core principles:
- Clarity first: primary actions and information should be immediately readable.
- Low visual noise: avoid ornamental clutter; use contrast and spacing as hierarchy tools.
- Tactile depth: rely on subtle translucency, soft borders, and blur instead of heavy shadows.
- Strong rhythm: spacing, typography, and component sizing should use a fixed scale.
- Fast perception: users should understand structure in less than 2 seconds.
- Restraint: one accent color can carry most of the visual energy.

## 2. Aesthetic Signature

The system combines:
- A moody gradient background with soft radial light accents.
- Frosted/translucent surfaces for panels and controls.
- Clean typography pairing: expressive display + technical mono.
- Rounded geometry with controlled radii.
- Minimal, lowercase microcopy for controls.
- High-quality focus rings and subtle transitions.

The final look should be “modern studio tool” rather than “marketing website”.

## 3. Token System (Design Variables)

Always define style as design tokens in `:root` first.
Do not hardcode values across components unless intentionally one-off.

### 3.1 Canonical CSS Token Template

```css
:root {
  --font-display: 'Space Grotesk', 'Segoe UI', sans-serif;
  --font-mono: 'JetBrains Mono', 'SFMono-Regular', Menlo, Consolas, monospace;

  --bg-start: #121314;
  --bg-end: #1f1111;
  --surface: rgba(20, 21, 24, 0.72);
  --surface-strong: rgba(14, 15, 18, 0.9);
  --surface-border: rgba(255, 255, 255, 0.08);

  --accent: #f6b73c;
  --accent-soft: rgba(246, 183, 60, 0.35);

  --text-main: #f4f2eb;
  --text-dim: #ada89c;
  --text-faint: #79756e;

  --radius-sm: 9px;
  --radius-md: 14px;
  --radius-lg: 20px;

  --transition-fast: 0.18s ease;
  --transition-mid: 0.32s ease;

  --ui-scale: 1;
  --text-scale: 1;
}
```

### 3.2 Token Rules

- `--accent` is the only high-energy color in normal mode.
- `--surface-border` should stay in low opacity (`~0.06` to `~0.12`).
- `--text-main` should be warm-off-white, not pure white, for reduced glare.
- Use `--text-dim` and `--text-faint` for hierarchy instead of shrinking everything.
- Keep radii systemized; avoid random corner roundness.

## 4. Color System

Use role-based color naming, not semantic by component.

Roles:
- Background base: page canvas gradient (`--bg-start`, `--bg-end`).
- Surface: containers/cards/controls (`--surface`, `--surface-strong`).
- Border: subtle separators (`--surface-border`).
- Accent: primary emphasis (`--accent`, `--accent-soft`).
- Text hierarchy: `--text-main` > `--text-dim` > `--text-faint`.

### 4.1 Background Construction

Use layered background composition:
- 1 directional gradient for base tone.
- 1–2 radial gradients for atmosphere.
- Optional grain texture at very low opacity.

Recommended structure:
```css
body {
  background:
    radial-gradient(circle at 15% 15%, rgba(255, 188, 87, 0.1), transparent 42%),
    radial-gradient(circle at 84% 78%, rgba(255, 88, 48, 0.08), transparent 45%),
    linear-gradient(160deg, var(--bg-start), var(--bg-end));
}
```

### 4.2 Color Usage Ratios

For balanced results:
- ~70% dark neutrals (background/surfaces)
- ~20% neutral text/borders
- ~10% accent (interactive highlights + key data)

If everything is accent-colored, nothing feels important.

## 5. Typography System

### 5.1 Font Pairing

- Display/UI headers: `Space Grotesk` (or equivalent geometric sans)
- Utility/data text: `JetBrains Mono` (or equivalent technical mono)

This pairing creates a modern “control panel” identity.

### 5.2 Scale

Use a consistent scale; suggested:
- Hero: `clamp(2.1rem, 4.7vw, 3.45rem)`
- Section headings: `1rem` to `1.33rem`
- Body: `0.9rem` to `1rem`
- Secondary/meta labels: `0.68rem` to `0.8rem`
- Micro labels: `0.56rem` to `0.72rem`

### 5.3 Typographic Rules

- Use lowercase in compact control labels for a minimal utility feel.
- Use uppercase only for tiny metadata labels and overlines.
- Keep letter-spacing subtle:
  - Micro metadata: `0.08em` to `0.16em`
  - Normal labels: `0.02em` to `0.03em`
- Maintain line-height around `1.4–1.6` for paragraph text.

## 6. Spacing and Sizing Rhythm

Adopt an 8px baseline rhythm with minor 2px/4px deviations.

Suggested spacing set:
- 4, 6, 8, 10, 12, 14, 16, 20, 24, 32, 40, 52

Rules:
- Related controls: gap `4–8px`
- Component internals: `8–12px`
- Component-to-component: `12–16px`
- Section-level breathing room: `24–52px`

Avoid ad-hoc spacing values unless compensating for typography optical alignment.

## 7. Surface and Depth Rules

### 7.1 Panel Recipe

A standard panel should use:
- background: translucent dark
- border: low-opacity light
- subtle blur (`backdrop-filter`)
- medium radius (`--radius-md`)

```css
.panel {
  background: var(--surface);
  border: 1px solid var(--surface-border);
  border-radius: var(--radius-md);
  backdrop-filter: blur(14px);
}
```

### 7.2 Depth Hierarchy

Use depth tiers:
- Tier 0: page background
- Tier 1: standard surface (`--surface`)
- Tier 2: emphasized overlays/drawers (`--surface-strong`)
- Tier 3: transient overlays (toasts, popovers, modals)

Raise hierarchy with opacity/blurring and z-index, not oversized shadows.

## 8. Layout Framework

### 8.1 App Shell

Pattern:
- A single absolute shell filling viewport.
- Background layer separated from interaction layer.
- Content layer with max-width constraints for readability.

### 8.2 Horizontal Alignment

Use `min(...)` widths to avoid overexpansion on very large screens.
Example:
- top-level container width: `min(1360px, 100% - 40px)`

### 8.3 Grid Strategy

For desktop:
- 3-column summary panels
- 2-column detailed content grid

For tablet/mobile:
- collapse to 1 column at defined breakpoints
- reduce control density and preserve touch targets

## 9. Component Styling Rules

### 9.1 Navigation Clusters

Chip-like segmented clusters:
- fully rounded container (`999px`)
- tightly grouped mini buttons
- active state is accent-tinted background + accent text

```css
.nav-cluster {
  border-radius: 999px;
  padding: 5px;
  gap: 4px;
}
```

### 9.2 Buttons

Use two baseline button styles:
- Primary: accent tint background + accent border influence
- Ghost: neutral translucent background + subtle border

Rules:
- lowercase labels
- small consistent padding
- no large drop shadows
- clear hover + focus-visible states

### 9.3 Data Cards

For compact stat cards:
- tiny uppercase label (`0.56rem–0.7rem`)
- larger value (`0.9rem–1.1rem`)
- low-noise background
- small border radius

### 9.4 Lists/Rows

Row style:
- 3 columns (`rank`, `label`, `value`)
- slight translucent background
- text truncation on label column
- accent on right-aligned value

### 9.5 Forms

Input/select color style:
- translucent background
- subtle border
- visible focus ring
- no heavy inset shadows

Range controls:
- accent-colored track/thumb
- always pair with numeric value label

### 9.6 Overlays/Drawers

Drawer style:
- high z-index panel with stronger surface opacity
- full-height or near-full-height side sheet
- internal groups separated by subtle borders
- top and bottom fixed utility regions (header/footer)

### 9.7 Toasts and Status

Toast style:
- centered or corner anchored
- compact pill shape
- translucent dark background
- soft border
- short lifespan

## 10. Interaction and State Rules

Define states for all interactive components:
- default
- hover
- active/pressed
- focus-visible
- disabled
- selected

### 10.1 Focus Visibility

Always provide keyboard-visible outline:
```css
:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--accent) 70%, white 30%);
  outline-offset: 2px;
}
```

### 10.2 Transition Timing

- Small controls: `--transition-fast` (`~180ms`)
- Panel/section visibility: `--transition-mid` (`~320ms`)
- Avoid easing that feels springy unless motion is intentional.

## 11. Motion Guidelines

Motion should clarify, not entertain.

Use motion for:
- element entrance/exit
- hover/focus response
- progressive bar/value updates

Avoid:
- constant animation loops on core UI
- large transforms on primary text
- flashy attention-grabbing effects in dense UIs

### 11.1 Ambient Motion

If decorative animation exists (e.g., soft background drift), keep it:
- slow (`>10s` loops)
- low amplitude
- low opacity
- removable via reduced-motion settings

## 12. Accessibility Baseline

### 12.1 Contrast

- Primary text contrast should meet WCAG AA on surface backgrounds.
- Secondary text should remain readable without strain.
- Accent text used on dark backgrounds should avoid low-luminance color values.

### 12.2 Keyboard Support

Requirements:
- all key actions reachable via keyboard
- visible focus for all interactives
- escape hatch for overlays/modals
- avoid keyboard traps

### 12.3 Reduced Motion

Implement both:
- explicit class-driven reduced motion mode
- `prefers-reduced-motion` media query fallback

```css
body.reduced-motion * {
  animation-duration: 0.001ms !important;
  animation-iteration-count: 1 !important;
  transition-duration: 0.001ms !important;
}

@media (prefers-reduced-motion: reduce) {
  * {
    animation-duration: 0.001ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.001ms !important;
  }
}
```

### 12.4 Scalable UI

Support global scale tokens:
- `--ui-scale`
- `--text-scale`

This allows controlled zoom-like adjustments without layout collapse.

## 13. Responsive Strategy

Use at least two breakpoints:
- `<=1180px`: collapse complex horizontal compositions
- `<=760px`: single-column and touch-first spacing

Responsive rules:
- convert multi-column grids to 1 column
- reduce horizontal paddings
- preserve minimum button hit area (`>=36px` recommended)
- keep form controls full-width on narrow screens

## 14. Implementation Recipe for New Projects

When starting a fresh site, follow this order:

1. Create token layer in `:root`.
2. Implement base reset + typography defaults.
3. Implement page shell + background layers.
4. Build shared component primitives:
   - button
   - panel
   - input
   - row/list item
5. Build responsive grid utilities.
6. Add focus-visible and reduced-motion rules.
7. Add theme switching by mutating token values only.
8. Build feature-specific components using primitives.

This order prevents style drift and keeps the system maintainable.

## 15. Theming Framework (Generic)

Define themes as token maps, not separate CSS files.

Theme object should set at minimum:
- `bgStart`
- `bgEnd`
- `accent`
- `surface` or `surface-strong` tuning
- optional `crosshair`/special accent analog for your domain

Rules:
- theme changes should not alter spacing/typography scales
- keep semantic token names stable across themes

## 16. Naming Conventions

Use naming that encodes role, not implementation details.

Good:
- `.panel`
- `.row-item`
- `.ghost-btn`
- `.primary-btn`
- `.overline`

Avoid:
- `.bluePanel`
- `.bigCard2`
- `.leftThing`

Token naming rules:
- use `--role-purpose` naming
- keep names short and composable
- avoid hardcoded color names in token names unless truly brand-fixed

## 17. Quality Bar Checklist

Before shipping, verify:

Visual:
- consistent corner radii
- consistent border opacity language
- no accidental bright white blocks
- accent usage is selective and meaningful

Interaction:
- all controls have hover/focus states
- keyboard navigation is complete
- transitions are smooth and subtle

Responsive:
- no clipped text at breakpoints
- no overlapping cards/panels
- controls remain tappable on mobile

Accessibility:
- focus rings visible
- reduced motion works
- readable text hierarchy

Maintainability:
- no repeated magic values where tokens should be used
- no major component style hardcoded inline

## 18. Common Anti-Patterns to Avoid

- Overusing accent color for all text.
- Mixing many unrelated border radii.
- Creating too many one-off component variants.
- Using pure black + pure white everywhere (high strain).
- Relying on giant drop shadows for hierarchy.
- Adding animation to every element.
- Ignoring focus-visible because mouse interactions look fine.
- Hardcoding spacing values that break rhythm.

## 19. Reusable Base Snippets

### 19.1 Minimal Base Reset

```css
* { box-sizing: border-box; }
html, body { margin: 0; width: 100%; height: 100%; }
body {
  font-family: var(--font-mono);
  color: var(--text-main);
  font-size: calc(16px * var(--text-scale));
}
```

### 19.2 Shared Button Styles

```css
.primary-btn,
.ghost-btn {
  border-radius: 999px;
  padding: 9px 14px;
  font-size: 0.82rem;
  text-transform: lowercase;
  letter-spacing: 0.03em;
  transition: all var(--transition-fast);
}
```

### 19.3 Generic Panel

```css
.panel {
  background: var(--surface);
  border: 1px solid var(--surface-border);
  border-radius: var(--radius-md);
  backdrop-filter: blur(14px);
  padding: 16px;
}
```

## 20. How to Mirror This Style on Any Future Site

For any new product domain:

1. Keep the same token architecture and spacing rhythm.
2. Keep the same typography pairing strategy (display + mono).
3. Keep translucent panel language and subtle borders.
4. Keep control styling pattern (chip clusters + primary/ghost buttons).
5. Keep restrained motion and strong focus accessibility.
6. Adjust only domain-specific pieces:
   - content structure
   - iconography
   - accent hue and theme maps
7. Avoid changing 6+ visual axes at once.

If this process is followed, the new site will feel stylistically consistent with this system while still fitting different content and functionality.

## 21. Optional Advanced Extensions

If you want to evolve this template:
- Add a tokenized light theme with equivalent contrast logic.
- Add semantic elevation tokens (`--elevation-1`, `--elevation-2`) instead of ad-hoc shadows.
- Add typography tokens (`--type-h1`, `--type-body-sm`) to reduce repeated font declarations.
- Add CSS utility classes for spacing and alignment if project scale grows.
- Add visual regression snapshots to keep styling consistency through refactors.

## 22. Maintenance Rule

Whenever the style evolves in a real project:
- update tokens first
- update this design guide second
- then update component recipes

Treat this document as living system documentation, not a one-time note.
