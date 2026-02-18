# Sudoku Solver Studio: Complete Project Context

This document is the working-context source of truth for this repository.
It is written so a new engineer can read it once and start contributing with minimal ramp-up.

---

## 1) What this project is

Sudoku Solver Studio is a client-side web app that lets users:

1. Manually enter a Sudoku puzzle.
2. Request a hint based on basic human-solvable logic (naked/hidden singles).
3. Run a full solve animation that fills only valid placements.
4. Import an image of a Sudoku grid (including partially filled puzzles) and map detected digits into the app grid.

The app intentionally balances two goals:

1. Practical utility (you can solve puzzles).
2. A polished “modern studio tool” visual language (defined by `design.md` and reflected in current `src/style.css`).

---

## 2) Tech stack and runtime model

### Core stack

1. **Vite** for dev server and bundling.
2. **Vanilla JavaScript** (single module: `src/main.js`).
3. **Plain CSS** with tokenized design system (`src/style.css`).
4. **Tesseract.js** (`tesseract.js`) for OCR.
5. **Single HTML entrypoint** (`index.html`).

### Runtime characteristics

1. Entire app runs in the browser.
2. No backend/API/database.
3. All state is ephemeral and in-memory.
4. OCR runs locally in-browser via Tesseract worker.

---

## 3) How to run and build

### Commands

1. `npm install`
2. `npm run dev`
3. `npm run build`
4. `npm run preview`

### Scripts source

Defined in `package.json`:

1. `dev`: `vite`
2. `build`: `vite build`
3. `preview`: `vite preview`

---

## 4) Repository map and file responsibilities

### Top-level files

1. `index.html`
   - Full DOM scaffold.
   - Defines required IDs/classes that `src/main.js` binds to.
   - Imports web fonts and module script.

2. `src/main.js`
   - All app logic:
     - State model.
     - Grid creation/render.
     - Input handling.
     - Validation/conflict detection.
     - Hint logic.
     - Full-solve logic and animation.
     - OCR worker setup.
     - Image preprocessing.
     - Grid-line detection and mapping.
     - OCR candidate scoring and conflict correction.

3. `src/style.css`
   - Tokenized design system and component styles.
   - Responsive breakpoints (`1180px`, `760px`).
   - Focus-visible and reduced-motion rules.

4. `design.md`
   - Reusable style-system playbook.
   - Serves as the aesthetic and implementation guideline for visual consistency.

5. `README.md`
   - Short product overview and basic commands.

---

## 5) DOM contract between HTML and JS

The JS relies on these exact IDs:

1. `#sudoku-grid`
2. `#status`
3. `#hint-reason`
4. `#filled-count`
5. `#mode-pill`
6. `#number-pad`
7. `#speed`
8. `#speed-label`
9. `#hint`
10. `#solve`
11. `#clear`
12. `#erase`
13. `#image-upload`
14. `#scan`

If any of these IDs are changed/removed in `index.html`, `src/main.js` will break unless updated accordingly.

---

## 6) State model and rendering architecture

### Primary state

1. `state` (`Array(81)`):
   - Integer values.
   - `0` means empty cell.
   - `1-9` are filled digits.

2. `sources` (`Array(81)`):
   - Tracks where each non-empty value came from.
   - Values: `"none"`, `"user"`, `"assist"`, `"solve"`.
   - Used purely for styling classes.

3. UI-control state:
   - `cells`: DOM cell buttons (created at runtime).
   - `activeIndex`: currently selected grid index (`0-80` or `null`).
   - `isAnimating`: lock flag for long-running actions (solve/scan).
   - `ocrWorker`: lazily initialized Tesseract worker.

### Render/update behavior

1. `setCellValue(index, value, source)` is the core mutator:
   - Updates `state`.
   - Updates `sources`.
   - Re-renders cell text/classes.
   - Updates filled counter.
   - Recomputes conflicts.

2. `applyCellState(index)` maps state to cell-level classes:
   - `.given`, `.assist`, `.solve`, plus text content.

3. `refreshConflicts()`:
   - Re-evaluates entire grid with `getConflicts`.
   - Applies `.conflict` class to all invalid cells.

---

## 7) Sudoku logic internals

### Validation helpers

1. `indexToRowCol(index)`: converts linear index to row/col.
2. `isValidPlacement(grid, index, value)`:
   - Checks row uniqueness.
   - Checks column uniqueness.
   - Checks 3x3 box uniqueness.
3. `getConflicts(grid)`:
   - Returns a `Set` of indices where current filled value violates constraints.

### Candidate generation

1. `getCandidates(grid, index)`:
   - For empty cell only.
   - Tests values `1..9` through `isValidPlacement`.

### Hint engine

`findHint(grid)` implements:

1. Naked singles.
2. Hidden singles in rows.
3. Hidden singles in columns.
4. Hidden singles in boxes.

Returns either:

1. `null` (no hint found).
2. Hint object: `{ type, index, value, reason }`.

`applyHint()`:

1. Blocks if grid has conflicts.
2. Applies hint as source `"assist"`.
3. Highlights cell and updates status/mode.

### Full solve engine

1. `findBestCell(grid)`:
   - Selects empty cell with minimum candidate count (MRV heuristic).

2. `solveGrid(grid)`:
   - Recursive backtracking solver.
   - Mutates passed grid in-place.
   - Returns boolean solved flag.

3. `generateSolveSteps(startGrid, solutionGrid)`:
   - Builds deterministic, user-friendly step sequence from start to solved state.
   - Prefers hint-style deductions where possible.
   - Falls back to “Strategic placement” steps aligned to solved grid.
   - Returns `null` if the generated path is inconsistent.

4. `runSolve()`:
   - Handles locking/disabling controls.
   - Solves copy of state.
   - Applies steps with delay from speed slider.
   - Restores controls at end/failure.

---

## 8) Input and keyboard behavior

### Mouse/UI controls

1. Click grid cell to focus.
2. Number-pad buttons insert digits.
3. `Erase` sets selected cell to `0`.
4. `Hint`, `Full Solve`, `Clear Grid`, `Scan Image` perform respective actions.

### Keyboard support

1. `1-9` inserts value.
2. `0`, `Backspace`, `Delete` clears value.
3. Arrow keys move active cell:
   - Up/Down: `-9/+9`
   - Left/Right: `-1/+1`

All keyboard editing is blocked while `isAnimating === true`.

---

## 9) OCR/image-import pipeline (critical subsystem)

This is the most complex subsystem and the area most likely to require future tuning.

## 9.1 Worker setup

`getOcrWorker()`:

1. Lazily initializes worker once.
2. Uses English language.
3. Applies numeric-only constraints:
   - `tessedit_char_whitelist: "123456789"`
   - Numeric mode enabled.
   - Page segmentation mode `"10"` (single character bias).
4. Updates status while OCR is processing.

## 9.2 Image loading and base preprocessing

1. User selects file in `#image-upload`.
2. `loadImageFromFile(file)` creates `<img>` from blob URL.
3. App clears current grid and enters scanning mode.
4. Source image is cropped to detected Sudoku square (`detectSudokuSquare`) then rendered into fixed 1080x1080 canvas.

## 9.3 Sudoku-square detection

`detectSudokuSquare(image)`:

1. Builds a downscaled probe canvas.
2. Converts probe image to grayscale + contrast-stretched values.
3. Computes Otsu threshold.
4. Computes projection scores (rows/columns) via:
   - dark-pixel counts
   - longest contiguous dark-run lengths
5. Fits regular 10-line models (`fitRegularGridLines`) for rows and columns.
6. Validates confidence and plausible geometry:
   - minimum span checks
   - rough aspect ratio sanity check (`0.72..1.38`)
7. Expands detected bounds by margin, rescales to original image coordinates.
8. Produces square crop centered on detected region.
9. Falls back to simple centered square crop if confidence is too low.

## 9.4 Grid-line fitting for cell mapping

Key functions:

1. `buildProjectionScores`
2. `collectLinePeaks`
3. `fitRegularGridLines`
4. `normalizeLines`

Design intent:

1. Get 10 row boundaries and 10 column boundaries.
2. Keep spacing regular enough for Sudoku structure.
3. Remain resilient to partial fills and uneven lighting.

Result:

1. `rowLines` and `colLines` arrays of length 10.
2. `mappingConfidence` computed from row/col model confidence plus crop confidence.

## 9.5 Per-cell extraction and digit presence gating

For each of 81 cells:

1. Crop sub-image using detected line boundaries.
2. Retry with multiple internal paddings (`0.1`, `0.16`, `0.22`) to avoid line bleed.
3. Estimate whether a digit is visually present (`estimateDigitPresence`).
4. OCR using `detectDigitInCell` with multiple variants:
   - raw grayscale
   - binarized normal
   - binarized inverted
5. Keep best candidate list based on score.
6. Accept a digit if:
   - presence is above threshold, or
   - OCR confidence is strong.

## 9.6 Aggressive retry pass for missing digits

If detected digits are lower than “digit-presence” cells:

1. Retry only unresolved cells.
2. Use more aggressive OCR variants and additional paddings.
3. Accept lower-confidence candidates (still gated).

## 9.7 Conflict correction pass

`resolveScanConflicts(detected, candidates)`:

1. Iteratively targets cells currently in Sudoku conflict.
2. Tries alternate OCR candidates for those cells.
3. Keeps replacements only when conflict count drops.
4. Stops after no improvement or max rounds.

## 9.8 Final mapping and status logic

After OCR:

1. Writes detected digits into app grid with source `"user"`.
2. Re-checks conflicts.
3. Chooses status message based on:
   - mapped digit count
   - conflicts
   - mapping confidence
   - unresolved presence cells

Important behavior:

1. Partial puzzle images are allowed.
2. App no longer requires perfect “expected == detected == mapped” equality to be considered usable.

---

## 10) Styling and design system context

`src/style.css` is now built as a token-first system consistent with `design.md`.

### Token categories

1. Font tokens:
   - `--font-display`
   - `--font-mono`
2. Color tokens:
   - background (`--bg-start`, `--bg-end`)
   - surfaces (`--surface`, `--surface-strong`, `--surface-border`)
   - accent (`--accent`, `--accent-soft`, `--accent-strong`)
   - text hierarchy (`--text-main`, `--text-dim`, `--text-faint`)
3. Radius and transition tokens.
4. Scaling tokens:
   - `--ui-scale`
   - `--text-scale`

### Layout system

1. App shell container: `.app-shell > .app-frame`.
2. Hero panel + utility cluster.
3. 3-card stats strip.
4. Main workspace split:
   - left: board panel
   - right: control stack
5. Breakpoint collapse:
   - `<=1180px`: workspace stacks, controls become 2-column.
   - `<=760px`: single-column touch-first layout.

### Interaction/accessibility styling

1. Focus-visible ring uses accent mix.
2. Hover states are subtle and consistent.
3. Disabled buttons lower opacity and disable movement.
4. Reduced-motion is supported with:
   - explicit `.reduced-motion` body class.
   - `prefers-reduced-motion` media query.

---

## 11) `design.md` relationship and non-negotiables

`design.md` is the project’s visual doctrine. The current UI implements its major rules:

1. Token-first styling.
2. One energetic accent color strategy.
3. Layered atmospheric backgrounds.
4. Frosted/translucent panels.
5. Display + mono font pairing.
6. Lowercase utility/control labels.
7. Structured spacing rhythm.
8. Explicit interactive states.
9. Keyboard-visible focus.
10. Reduced-motion support.
11. Responsive behavior at the documented breakpoint tiers.

If future styling changes drift, use `design.md` sections as the correction checklist.

---

## 12) Current UX behavior summary (from user perspective)

1. User enters digits manually or via image scan.
2. Conflicts immediately highlight in red-tinted cells.
3. Hint gives one logical step when available.
4. Full solve animates from current puzzle state.
5. Solve speed is user-controlled by slider.
6. Image scan tries to auto-map filled cells from photo.

---

## 13) Performance notes

1. Sudoku operations are cheap (81 cells).
2. OCR is expensive; pipeline uses:
   - small canvas sizes for per-cell OCR.
   - async yielding (`yieldToUi`) during scan loops.
3. Worker is reused after first initialization to avoid repeat startup cost.

Potential bottleneck:

1. `worker.recognize` called many times (multiple variants x up to 81 cells).

---

## 14) Known limitations and realistic expectations

1. No perspective correction / homography:
   - strongly skewed angled photos may still map poorly.
2. OCR confidence and thresholds are heuristic:
   - handwriting, unusual fonts, glare, thick borders can degrade accuracy.
3. No unit/integration tests currently.
4. State is not persisted; refresh loses puzzle.
5. No explicit user-visible debug overlay for detected grid lines yet.

---

## 15) High-leverage future improvements

If you continue development, these are the highest-impact next steps:

1. Add a visual scan-debug mode:
   - overlay detected crop and row/col lines onto the image canvas.
2. Add optional perspective unwarping:
   - corner detection + transform for angled photos.
3. Add test coverage:
   - pure Sudoku logic tests (`isValidPlacement`, `findHint`, `solveGrid`).
   - projection/line-fit tests with fixture images.
4. Add state persistence:
   - URL encoding or localStorage snapshot.
5. Add richer hint strategies:
   - pairs, pointing pairs, box-line interactions.

---

## 16) Contributor onboarding checklist

Read this section if you are starting work immediately.

1. Run app locally:
   - `npm install`
   - `npm run dev`
2. Verify core flows:
   - manual entry
   - hint
   - full solve
   - clear
   - scan image
3. Read these files in order:
   - `index.html`
   - `src/style.css`
   - `src/main.js`
   - `design.md`
4. Treat `index.html` IDs as a JS contract.
5. Keep style changes tokenized; avoid hardcoded one-off colors/sizes.
6. When touching OCR logic:
   - test with at least one sparse puzzle photo and one dense puzzle photo.

---

## 17) Safe editing guidance by area

### If editing visuals

1. Prefer changing root tokens first.
2. Keep component names role-based (`panel`, `stat-card`, etc.).
3. Preserve focus-visible and reduced-motion behavior.

### If editing Sudoku logic

1. Ensure conflict checks still gate hints and solve.
2. Preserve MRV behavior in `findBestCell`.
3. Ensure animations still disable controls and restore on all exits.

### If editing OCR logic

1. Preserve fallback behavior when detection confidence is low.
2. Keep mapping robust for partially filled grids.
3. Maintain status messaging that communicates uncertainty.
4. Avoid introducing assumptions that require fully complete puzzles.

---

## 18) Function-level quick reference (`src/main.js`)

Core gameplay:

1. `isValidPlacement`
2. `getConflicts`
3. `getCandidates`
4. `findHint`
5. `solveGrid`
6. `generateSolveSteps`
7. `runSolve`

OCR/mapping:

1. `getOcrWorker`
2. `applyContrastStretch`
3. `getOtsuThreshold`
4. `buildProjectionScores`
5. `fitRegularGridLines`
6. `detectSudokuSquare`
7. `detectDigitInCell`
8. `drawCellToCanvas`
9. `resolveScanConflicts`
10. `scanImageToGrid`

---

## 19) Practical debugging playbook

If something breaks, use this order:

1. If grid interaction is broken:
   - check ID mismatch in `index.html`.
   - check JS selector returns (`querySelector`) in `main.js`.
2. If hints/solve misbehave:
   - inspect conflicts via `refreshConflicts`.
   - verify input values remain `0..9`.
3. If scan maps wrong cells:
   - inspect `mappingConfidence`.
   - verify row/col line arrays are length 10 and monotonic.
   - test alternate image quality/angle.
4. If OCR misses digits:
   - inspect `estimateDigitPresence` thresholds.
   - tune variant `minInk/maxInk` and confidence gates.
5. If UI drifts from intended style:
   - compare against token rules in `design.md`.

---

## 20) What “done” means for this project style

A change is high quality when:

1. Product behavior is still correct.
2. Accessibility states remain intact.
3. Styling still matches `design.md` tone and token architecture.
4. OCR import remains robust for partial grids.
5. Build passes (`npm run build`).

---

## 21) Final mental model

Think of the app as three coordinated layers:

1. **Presentation layer** (`index.html` + `src/style.css`):
   - tokenized modern control-panel UI.
2. **Puzzle engine layer** (`src/main.js`, Sudoku functions):
   - strict rule validation + deterministic solving/hints.
3. **Image-ingestion layer** (`src/main.js`, OCR pipeline):
   - probabilistic detection pipeline that tries to map real-world images into deterministic Sudoku state.

Most future work will touch one layer but can impact the others through shared state and UI status.
When in doubt, preserve the DOM contract and state invariants first, then tune heuristics.
