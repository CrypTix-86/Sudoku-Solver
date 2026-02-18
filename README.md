# Sudoku Solver Studio

A polished, interactive Sudoku workspace that lets you design a puzzle, request strategic hints, or watch a full step-by-step solve with visual flair.

## Features
- Click or type to fill the 9x9 grid
- Hint button uses classic Sudoku singles (naked + hidden)
- Full solve animates only valid placements (no visible backtracking)
- Import a Sudoku image to auto-fill the grid, including partially completed puzzles
- Responsive layout with a focused, professional aesthetic

## Getting Started

```bash
npm install
npm run dev
```

Then open the local URL printed in the terminal.

## Project Structure
- `index.html` - main layout
- `src/main.js` - grid logic, hinting, and solving
- `src/style.css` - visual styling and animations

## Notes
- If a grid has conflicts, the app will highlight the cells and block hints/solve.
- Solve speed can be adjusted using the slider beneath the grid.
- For image import, use a clear, front-facing photo of the grid for best OCR accuracy.
