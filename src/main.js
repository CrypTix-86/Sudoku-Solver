import "./style.css";
import { createWorker } from "tesseract.js";

const gridEl = document.querySelector("#sudoku-grid");
const statusEl = document.querySelector("#status");
const hintReasonEl = document.querySelector("#hint-reason");
const filledCountEl = document.querySelector("#filled-count");
const modePillEl = document.querySelector("#mode-pill");
const numberPadEl = document.querySelector("#number-pad");
const speedInput = document.querySelector("#speed");
const speedLabel = document.querySelector("#speed-label");
const hintBtn = document.querySelector("#hint");
const solveBtn = document.querySelector("#solve");
const clearBtn = document.querySelector("#clear");
const eraseBtn = document.querySelector("#erase");
const imageUpload = document.querySelector("#image-upload");
const scanBtn = document.querySelector("#scan");

// 0 = empty; 1-9 = filled
const state = Array(81).fill(0);
// Tracks origin for styling: user, assist (hint), solve, none.
const sources = Array(81).fill("none");
let cells = [];
let activeIndex = null;
let isAnimating = false;
let ocrWorker = null;
let digitTemplates = null;
const TEMPLATE_MASK_SIZE = 56;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const yieldToUi = () => new Promise((resolve) => setTimeout(resolve, 0));

const getOcrWorker = async () => {
  if (ocrWorker) return ocrWorker;
  const logger = (info) => {
    if (info.status === "recognizing text") {
      setStatus(`Scanning image... ${Math.round(info.progress * 100)}%`);
    }
  };
  try {
    ocrWorker = await createWorker("eng", 1, { logger });
  } catch (error) {
    ocrWorker = await createWorker({ logger });
    if (ocrWorker.load) await ocrWorker.load();
    if (ocrWorker.loadLanguage) await ocrWorker.loadLanguage("eng");
    if (ocrWorker.initialize) await ocrWorker.initialize("eng");
  }
  if (ocrWorker.setParameters) {
    await ocrWorker.setParameters({
      tessedit_char_whitelist: "123456789",
      classify_bln_numeric_mode: 1,
      tessedit_pageseg_mode: 10,
      user_defined_dpi: "300",
    });
  }
  return ocrWorker;
};

const setStatus = (text) => {
  statusEl.textContent = text;
};

const updateFilledCount = () => {
  const filled = state.filter((value) => value !== 0).length;
  filledCountEl.textContent = String(filled);
};

const updateSpeedLabel = () => {
  speedLabel.textContent = `${speedInput.value}ms`;
};

const indexToRowCol = (index) => [Math.floor(index / 9), index % 9];

const isValidPlacement = (grid, index, value) => {
  const [row, col] = indexToRowCol(index);
  for (let i = 0; i < 9; i += 1) {
    if (grid[row * 9 + i] === value && i !== col) return false;
    if (grid[i * 9 + col] === value && i !== row) return false;
  }
  const boxRow = Math.floor(row / 3) * 3;
  const boxCol = Math.floor(col / 3) * 3;
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 3; c += 1) {
      const idx = (boxRow + r) * 9 + (boxCol + c);
      if (grid[idx] === value && idx !== index) return false;
    }
  }
  return true;
};

const getConflicts = (grid) => {
  const conflicts = new Set();
  for (let i = 0; i < 81; i += 1) {
    const value = grid[i];
    if (value === 0) continue;
    if (!isValidPlacement(grid, i, value)) {
      conflicts.add(i);
    }
  }
  return conflicts;
};

// Candidate list for a given cell respecting Sudoku constraints.
const getCandidates = (grid, index) => {
  if (grid[index] !== 0) return [];
  const candidates = [];
  for (let value = 1; value <= 9; value += 1) {
    if (isValidPlacement(grid, index, value)) candidates.push(value);
  }
  return candidates;
};

const setActiveCell = (index) => {
  if (activeIndex !== null && cells[activeIndex]) {
    cells[activeIndex].classList.remove("active");
  }
  activeIndex = index;
  if (activeIndex !== null && cells[activeIndex]) {
    cells[activeIndex].classList.add("active");
    cells[activeIndex].focus();
  }
};

const applyCellState = (index) => {
  const cell = cells[index];
  const value = state[index];
  cell.textContent = value === 0 ? "" : String(value);
  cell.classList.toggle("given", sources[index] === "user");
  cell.classList.toggle("assist", sources[index] === "assist");
  cell.classList.toggle("solve", sources[index] === "solve");
};

const refreshConflicts = () => {
  const conflicts = getConflicts(state);
  cells.forEach((cell, index) => {
    cell.classList.toggle("conflict", conflicts.has(index));
  });
  return conflicts.size > 0;
};

const setCellValue = (index, value, source) => {
  state[index] = value;
  sources[index] = value === 0 ? "none" : source;
  applyCellState(index);
  updateFilledCount();
  refreshConflicts();
};


const clearGrid = () => {
  for (let i = 0; i < 81; i += 1) {
    state[i] = 0;
    sources[i] = "none";
    applyCellState(i);
  }
  updateFilledCount();
  refreshConflicts();
  setStatus("Grid cleared. Start entering a new puzzle.");
  hintReasonEl.textContent = "Naked & hidden singles.";
  modePillEl.textContent = "Edit mode";
};

const handleInput = (value) => {
  if (activeIndex === null || isAnimating) return;
  const numericValue = Number(value);
  if (Number.isNaN(numericValue) || numericValue < 0 || numericValue > 9) return;
  setCellValue(activeIndex, numericValue, numericValue === 0 ? "none" : "user");
  modePillEl.textContent = "Edit mode";
};

const createGrid = () => {
  const fragment = document.createDocumentFragment();
  for (let i = 0; i < 81; i += 1) {
    const cell = document.createElement("button");
    cell.type = "button";
    cell.className = "cell";
    cell.setAttribute("aria-label", `Cell ${i + 1}`);
    cell.dataset.index = String(i);
    const [, col] = indexToRowCol(i);
    const row = Math.floor(i / 9);
    if (col === 2 || col === 5) cell.classList.add("border-right");
    if (row === 2 || row === 5) cell.classList.add("border-bottom");
    cell.addEventListener("click", () => setActiveCell(i));
    fragment.appendChild(cell);
  }
  gridEl.appendChild(fragment);
  cells = Array.from(document.querySelectorAll(".cell"));
};

const createNumberPad = () => {
  const fragment = document.createDocumentFragment();
  for (let value = 1; value <= 9; value += 1) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = String(value);
    button.addEventListener("click", () => handleInput(value));
    fragment.appendChild(button);
  }
  numberPadEl.appendChild(fragment);
};

// Basic strategy: naked singles + hidden singles.
const findHint = (grid) => {
  for (let i = 0; i < 81; i += 1) {
    if (grid[i] !== 0) continue;
    const candidates = getCandidates(grid, i);
    if (candidates.length === 1) {
      return {
        type: "deduce",
        index: i,
        value: candidates[0],
        reason: "Naked single",
      };
    }
  }

  for (let row = 0; row < 9; row += 1) {
    for (let value = 1; value <= 9; value += 1) {
      let foundIndex = null;
      for (let col = 0; col < 9; col += 1) {
        const index = row * 9 + col;
        if (grid[index] !== 0) continue;
        if (isValidPlacement(grid, index, value)) {
          if (foundIndex !== null) {
            foundIndex = null;
            break;
          }
          foundIndex = index;
        }
      }
      if (foundIndex !== null) {
        return {
          type: "deduce",
          index: foundIndex,
          value,
          reason: "Hidden single in row",
        };
      }
    }
  }

  for (let col = 0; col < 9; col += 1) {
    for (let value = 1; value <= 9; value += 1) {
      let foundIndex = null;
      for (let row = 0; row < 9; row += 1) {
        const index = row * 9 + col;
        if (grid[index] !== 0) continue;
        if (isValidPlacement(grid, index, value)) {
          if (foundIndex !== null) {
            foundIndex = null;
            break;
          }
          foundIndex = index;
        }
      }
      if (foundIndex !== null) {
        return {
          type: "deduce",
          index: foundIndex,
          value,
          reason: "Hidden single in column",
        };
      }
    }
  }

  for (let boxRow = 0; boxRow < 3; boxRow += 1) {
    for (let boxCol = 0; boxCol < 3; boxCol += 1) {
      for (let value = 1; value <= 9; value += 1) {
        let foundIndex = null;
        for (let r = 0; r < 3; r += 1) {
          for (let c = 0; c < 3; c += 1) {
            const row = boxRow * 3 + r;
            const col = boxCol * 3 + c;
            const index = row * 9 + col;
            if (grid[index] !== 0) continue;
            if (isValidPlacement(grid, index, value)) {
              if (foundIndex !== null) {
                foundIndex = null;
                r = 3;
                c = 3;
                break;
              }
              foundIndex = index;
            }
          }
        }
        if (foundIndex !== null) {
          return {
            type: "deduce",
            index: foundIndex,
            value,
            reason: "Hidden single in box",
          };
        }
      }
    }
  }

  return null;
};

const applyHint = () => {
  if (isAnimating) return;
  if (refreshConflicts()) {
    setStatus("Resolve conflicts before asking for a hint.");
    return;
  }
  const hint = findHint(state);
  if (!hint) {
    setStatus("No logical hint found. Try full solve.");
    hintReasonEl.textContent = "No singles available.";
    return;
  }
  setCellValue(hint.index, hint.value, "assist");
  highlightCell(hint.index, "step-deduce");
  setStatus(`Hint: ${hint.reason}.`);
  hintReasonEl.textContent = hint.reason;
  modePillEl.textContent = "Hint mode";
};

const highlightCell = (index, className) => {
  const cell = cells[index];
  cell.classList.add(className);
  setTimeout(() => cell.classList.remove(className), 320);
};

const findBestCell = (grid) => {
  let bestIndex = null;
  let bestCandidates = null;
  for (let i = 0; i < 81; i += 1) {
    if (grid[i] !== 0) continue;
    const candidates = getCandidates(grid, i);
    if (bestCandidates === null || candidates.length < bestCandidates.length) {
      bestCandidates = candidates;
      bestIndex = i;
      if (candidates.length === 1) break;
    }
  }
  return { index: bestIndex, candidates: bestCandidates };
};

// Backtracking solver used to produce a valid final grid.
const solveGrid = (grid) => {
  const solve = () => {
    const { index, candidates } = findBestCell(grid);
    if (index === null) return true;
    if (!candidates || candidates.length === 0) return false;
    for (const value of candidates) {
      grid[index] = value;
      if (solve()) return true;
    }
    grid[index] = 0;
    return false;
  };
  return solve();
};

const countSolutions = (grid, limit = 2) => {
  let solutions = 0;
  const search = () => {
    if (solutions >= limit) return;
    const { index, candidates } = findBestCell(grid);
    if (index === null) {
      solutions += 1;
      return;
    }
    if (!candidates || !candidates.length) return;
    for (const value of candidates) {
      grid[index] = value;
      search();
      if (solutions >= limit) break;
    }
    grid[index] = 0;
  };
  search();
  return solutions;
};

// Generates a deterministic step list that follows the solved grid.
const generateSolveSteps = (startGrid, solutionGrid) => {
  const steps = [];
  const working = startGrid.slice();
  while (true) {
    const hint = findHint(working);
    if (hint && solutionGrid[hint.index] === hint.value) {
      working[hint.index] = hint.value;
      steps.push({ ...hint, source: "assist" });
      continue;
    }
    const { index, candidates } = findBestCell(working);
    if (index === null) break;
    const value = solutionGrid[index];
    if (!candidates || !candidates.includes(value)) return null;
    working[index] = value;
    steps.push({
      type: "advance",
      index,
      value,
      reason: "Strategic placement",
    });
  }
  return steps;
};

const applyStep = (step) => {
  setCellValue(step.index, step.value, "solve");

  if (step.type === "deduce") {
    highlightCell(step.index, "step-deduce");
  }
  if (step.type === "advance") {
    highlightCell(step.index, "step-advance");
  }
};

const runSolve = async () => {
  if (isAnimating) return;
  if (refreshConflicts()) {
    setStatus("Resolve conflicts before solving.");
    return;
  }
  isAnimating = true;
  modePillEl.textContent = "Solving";
  hintBtn.disabled = true;
  solveBtn.disabled = true;
  clearBtn.disabled = true;
  eraseBtn.disabled = true;
  scanBtn.disabled = true;
  imageUpload.disabled = true;

  const workingGrid = state.slice();
  const solved = solveGrid(workingGrid);

  if (!solved) {
    setStatus("No solution found for this grid.");
    modePillEl.textContent = "Edit mode";
    isAnimating = false;
    hintBtn.disabled = false;
    solveBtn.disabled = false;
    clearBtn.disabled = false;
    eraseBtn.disabled = false;
    scanBtn.disabled = false;
    imageUpload.disabled = false;
    return;
  }

  const steps = generateSolveSteps(state, workingGrid);
  if (!steps) {
    setStatus("Unable to animate steps for this grid.");
    modePillEl.textContent = "Edit mode";
    isAnimating = false;
    hintBtn.disabled = false;
    solveBtn.disabled = false;
    clearBtn.disabled = false;
    eraseBtn.disabled = false;
    scanBtn.disabled = false;
    imageUpload.disabled = false;
    return;
  }

  setStatus("Solving step-by-step...");
  for (const step of steps) {
    applyStep(step);
    if (step.reason) {
      hintReasonEl.textContent = step.reason;
    }
    await sleep(Number(speedInput.value));
  }
  setStatus("Solved! You can keep editing or clear the grid.");
  modePillEl.textContent = "Solved";
  isAnimating = false;
  hintBtn.disabled = false;
  solveBtn.disabled = false;
  clearBtn.disabled = false;
  eraseBtn.disabled = false;
  scanBtn.disabled = false;
  imageUpload.disabled = false;
};

const loadImageFromFile = (file) =>
  new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (error) => {
      URL.revokeObjectURL(url);
      reject(error);
    };
    img.src = url;
  });

const applyContrastStretch = (imageData) => {
  let min = 255;
  let max = 0;
  for (let i = 0; i < imageData.data.length; i += 4) {
    const gray = Math.round(
      0.299 * imageData.data[i] +
        0.587 * imageData.data[i + 1] +
        0.114 * imageData.data[i + 2]
    );
    if (gray < min) min = gray;
    if (gray > max) max = gray;
    imageData.data[i] = gray;
    imageData.data[i + 1] = gray;
    imageData.data[i + 2] = gray;
  }
  const range = Math.max(10, max - min);
  for (let i = 0; i < imageData.data.length; i += 4) {
    const stretched = Math.min(255, Math.max(0, ((imageData.data[i] - min) / range) * 255));
    imageData.data[i] = stretched;
    imageData.data[i + 1] = stretched;
    imageData.data[i + 2] = stretched;
  }
};

const smoothSums = (sums, radius) => {
  const size = sums.length;
  const smoothed = Array(size).fill(0);
  for (let i = 0; i < size; i += 1) {
    const start = Math.max(0, i - radius);
    const end = Math.min(size - 1, i + radius);
    let total = 0;
    for (let j = start; j <= end; j += 1) total += sums[j];
    smoothed[i] = total / (end - start + 1);
  }
  return smoothed;
};

const clampValue = (value, min, max) => Math.min(max, Math.max(min, value));

const buildProjectionScores = (imageData, width, height, threshold) => {
  const rowInk = Array(height).fill(0);
  const colInk = Array(width).fill(0);
  const rowLongestRun = Array(height).fill(0);
  const colLongestRun = Array(width).fill(0);
  const mask = new Uint8Array(width * height);
  const { data } = imageData;

  for (let y = 0; y < height; y += 1) {
    let run = 0;
    let longest = 0;
    for (let x = 0; x < width; x += 1) {
      const idx = (y * width + x) * 4;
      const isDark = data[idx] < threshold;
      if (isDark) {
        mask[y * width + x] = 1;
        rowInk[y] += 1;
        colInk[x] += 1;
        run += 1;
      } else {
        if (run > longest) longest = run;
        run = 0;
      }
    }
    if (run > longest) longest = run;
    rowLongestRun[y] = longest;
  }

  for (let x = 0; x < width; x += 1) {
    let run = 0;
    let longest = 0;
    for (let y = 0; y < height; y += 1) {
      if (mask[y * width + x]) {
        run += 1;
      } else {
        if (run > longest) longest = run;
        run = 0;
      }
    }
    if (run > longest) longest = run;
    colLongestRun[x] = longest;
  }

  const rowScores = rowInk.map((value, index) => value * 0.42 + rowLongestRun[index] * 0.58);
  const colScores = colInk.map((value, index) => value * 0.42 + colLongestRun[index] * 0.58);
  return { rowScores, colScores };
};

const findPeaksOverThreshold = (values, threshold) => {
  const peaks = [];
  let start = null;
  for (let i = 0; i < values.length; i += 1) {
    if (values[i] >= threshold) {
      if (start === null) start = i;
    } else if (start !== null) {
      let bestPosition = start;
      let bestValue = values[start];
      for (let j = start + 1; j < i; j += 1) {
        if (values[j] > bestValue) {
          bestValue = values[j];
          bestPosition = j;
        }
      }
      peaks.push({ position: bestPosition, value: bestValue });
      start = null;
    }
  }
  if (start !== null) {
    let bestPosition = start;
    let bestValue = values[start];
    for (let j = start + 1; j < values.length; j += 1) {
      if (values[j] > bestValue) {
        bestValue = values[j];
        bestPosition = j;
      }
    }
    peaks.push({ position: bestPosition, value: bestValue });
  }
  return peaks;
};

const collectLinePeaks = (scores) => {
  const radius = Math.max(2, Math.round(scores.length / 220));
  const smoothed = smoothSums(scores, radius);
  const maxValue = Math.max(...smoothed);
  if (maxValue <= 0) {
    return { smoothed, peaks: [] };
  }

  const meanValue = smoothed.reduce((sum, value) => sum + value, 0) / smoothed.length;
  const levels = [0.78, 0.66, 0.54, 0.44, 0.34];
  const mergeDistance = Math.max(2, Math.round(scores.length / 90));
  const peaks = [];

  for (const level of levels) {
    const threshold = meanValue + (maxValue - meanValue) * level;
    const bandPeaks = findPeaksOverThreshold(smoothed, threshold);
    for (const peak of bandPeaks) {
      const existingIndex = peaks.findIndex(
        (entry) => Math.abs(entry.position - peak.position) <= mergeDistance
      );
      if (existingIndex === -1) {
        peaks.push(peak);
      } else if (peak.value > peaks[existingIndex].value) {
        peaks[existingIndex] = peak;
      }
    }
    if (peaks.length >= 42) break;
  }

  peaks.sort((a, b) => a.position - b.position);
  return { smoothed, peaks };
};

const samplePeak = (values, center, radius) => {
  const start = clampValue(center - radius, 0, values.length - 1);
  const end = clampValue(center + radius, 0, values.length - 1);
  let bestPosition = start;
  let bestValue = values[start];
  for (let i = start + 1; i <= end; i += 1) {
    if (values[i] > bestValue) {
      bestValue = values[i];
      bestPosition = i;
    }
  }
  return { position: bestPosition, value: bestValue };
};

const normalizeLines = (lines, size, spacingHint = (size - 1) / 9) => {
  if (lines.length !== 10) {
    return Array.from({ length: 10 }, (_, i) => Math.round((i * (size - 1)) / 9));
  }
  const sorted = lines.slice().sort((a, b) => a - b).map((value) => Math.round(value));
  const minGap = Math.max(1, Math.round(spacingHint * 0.32));

  const normalized = [
    clampValue(sorted[0], 0, Math.max(0, size - 1 - minGap * 9)),
  ];
  for (let i = 1; i < sorted.length; i += 1) {
    const minAllowed = normalized[i - 1] + minGap;
    const maxAllowed = Math.max(minAllowed, size - 1 - minGap * (9 - i));
    normalized.push(clampValue(sorted[i], minAllowed, maxAllowed));
  }
  return normalized;
};

const fitRegularGridLines = (scores, size) => {
  const fallback = Array.from({ length: 10 }, (_, i) => Math.round((i * (size - 1)) / 9));
  const { smoothed, peaks } = collectLinePeaks(scores);
  if (peaks.length < 2) {
    return { lines: fallback, confidence: 0 };
  }

  let bestModel = null;
  for (let i = 0; i < peaks.length - 1; i += 1) {
    for (let j = i + 1; j < peaks.length; j += 1) {
      const start = peaks[i].position;
      const end = peaks[j].position;
      const span = end - start;
      if (span < size * 0.48 || span > size * 0.98) continue;

      const spacing = span / 9;
      if (spacing < size / 18 || spacing > size / 5) continue;

      const tolerance = Math.max(2, Math.round(spacing * 0.34));
      const sampleRadius = Math.max(1, Math.round(spacing * 0.1));
      const lines = [];
      let score = 0;
      let hits = 0;

      for (let k = 0; k < 10; k += 1) {
        const target = start + spacing * k;
        const nearest = peaks.reduce((best, peak) => {
          const distance = Math.abs(peak.position - target);
          if (distance > tolerance) return best;
          if (!best || distance < best.distance) {
            return { peak, distance };
          }
          return best;
        }, null);

        const sampled = samplePeak(smoothed, Math.round(target), sampleRadius);
        const linePosition = nearest ? nearest.peak.position : sampled.position;
        const lineStrength = nearest ? Math.max(sampled.value, nearest.peak.value) : sampled.value;
        if (nearest) hits += 1;
        score += lineStrength;
        score -= Math.abs(linePosition - target) / Math.max(1, spacing);
        if (!nearest) score -= 0.12;
        lines.push(linePosition);
      }

      score += hits * 0.12;
      score += samplePeak(smoothed, Math.round(start), sampleRadius).value * 0.35;
      score += samplePeak(smoothed, Math.round(end), sampleRadius).value * 0.35;

      if (!bestModel || score > bestModel.score) {
        bestModel = { score, lines, spacing, hits, span };
      }
    }
  }

  if (!bestModel) {
    return { lines: fallback, confidence: 0 };
  }

  const sorted = bestModel.lines.slice().sort((a, b) => a - b);
  const refined = [];
  const searchRadius = Math.max(2, Math.round(bestModel.spacing * 0.22));
  for (let i = 0; i < sorted.length; i += 1) {
    const lowerBound = i === 0 ? 0 : refined[i - 1] + 1;
    const upperBound = i === sorted.length - 1 ? size - 1 : Math.round(sorted[i + 1] - 1);
    const start = clampValue(Math.round(sorted[i] - searchRadius), lowerBound, size - 1);
    const end = clampValue(Math.round(sorted[i] + searchRadius), lowerBound, upperBound);
    if (end < start) {
      refined.push(clampValue(Math.round(sorted[i]), lowerBound, size - 1));
      continue;
    }
    let bestPosition = start;
    let bestValue = smoothed[start];
    for (let position = start + 1; position <= end; position += 1) {
      if (smoothed[position] > bestValue) {
        bestValue = smoothed[position];
        bestPosition = position;
      }
    }
    refined.push(bestPosition);
  }

  const normalized = normalizeLines(refined, size, bestModel.spacing);
  const gaps = [];
  for (let i = 1; i < normalized.length; i += 1) {
    gaps.push(normalized[i] - normalized[i - 1]);
  }
  const meanGap = gaps.reduce((sum, value) => sum + value, 0) / gaps.length;
  const variance =
    gaps.reduce((sum, value) => sum + (value - meanGap) * (value - meanGap), 0) /
    gaps.length;
  const gapScore = Math.max(0, 1 - variance / Math.max(1, meanGap * meanGap * 0.45));
  const spanScore = clampValue(bestModel.span / (size * 0.82), 0, 1);
  const confidence = clampValue(bestModel.hits / 10 * 0.55 + gapScore * 0.35 + spanScore * 0.1, 0, 1);

  return { lines: normalized, confidence };
};

const stabilizeGridLines = (lines, size, confidence) => {
  const normalized = normalizeLines(lines, size);
  const start = normalized[0];
  const end = normalized[9];
  const span = Math.max(size * 0.42, end - start);
  const spacing = span / 9;
  const ideal = Array.from({ length: 10 }, (_, index) =>
    Math.round(start + spacing * index)
  );
  const blend = clampValue(0.28 + (1 - confidence) * 0.5, 0.28, 0.78);
  const blended = ideal.map((value, index) =>
    Math.round(value * blend + normalized[index] * (1 - blend))
  );
  return normalizeLines(blended, size, spacing);
};

const getCenteredSquareCrop = (image) => {
  const size = Math.min(image.width, image.height);
  return {
    sx: (image.width - size) / 2,
    sy: (image.height - size) / 2,
    size,
    confidence: 0,
  };
};

const detectSudokuSquare = (image) => {
  const probeMaxSide = 780;
  const scale = probeMaxSide / Math.max(image.width, image.height);
  const probeWidth = Math.max(220, Math.round(image.width * scale));
  const probeHeight = Math.max(220, Math.round(image.height * scale));

  const probeCanvas = document.createElement("canvas");
  probeCanvas.width = probeWidth;
  probeCanvas.height = probeHeight;
  const probeCtx = probeCanvas.getContext("2d", { willReadFrequently: true });
  if (!probeCtx) return getCenteredSquareCrop(image);

  probeCtx.drawImage(image, 0, 0, probeWidth, probeHeight);
  const probeImage = probeCtx.getImageData(0, 0, probeWidth, probeHeight);
  applyContrastStretch(probeImage);
  const probeThreshold = getOtsuThreshold(probeImage);
  const { rowScores, colScores } = buildProjectionScores(
    probeImage,
    probeWidth,
    probeHeight,
    probeThreshold
  );
  const rowModel = fitRegularGridLines(rowScores, probeHeight);
  const colModel = fitRegularGridLines(colScores, probeWidth);

  if (rowModel.confidence < 0.34 || colModel.confidence < 0.34) {
    return getCenteredSquareCrop(image);
  }

  const rawTop = rowModel.lines[0];
  const rawBottom = rowModel.lines[9];
  const rawLeft = colModel.lines[0];
  const rawRight = colModel.lines[9];
  const spanX = rawRight - rawLeft;
  const spanY = rawBottom - rawTop;
  const aspectRatio = spanX / Math.max(1, spanY);
  if (
    spanX < probeWidth * 0.32 ||
    spanY < probeHeight * 0.32 ||
    aspectRatio < 0.72 ||
    aspectRatio > 1.38
  ) {
    return getCenteredSquareCrop(image);
  }

  const marginX = spanX * 0.06;
  const marginY = spanY * 0.06;
  const scaleX = image.width / probeWidth;
  const scaleY = image.height / probeHeight;

  const left = clampValue((rawLeft - marginX) * scaleX, 0, image.width - 1);
  const right = clampValue((rawRight + marginX) * scaleX, 0, image.width - 1);
  const top = clampValue((rawTop - marginY) * scaleY, 0, image.height - 1);
  const bottom = clampValue((rawBottom + marginY) * scaleY, 0, image.height - 1);

  const detectedWidth = right - left;
  const detectedHeight = bottom - top;
  if (detectedWidth <= 0 || detectedHeight <= 0) {
    return getCenteredSquareCrop(image);
  }

  const maxSquare = Math.min(image.width, image.height);
  const minSquare = maxSquare * 0.45;
  const side = clampValue(Math.max(detectedWidth, detectedHeight), minSquare, maxSquare);
  const centerX = (left + right) / 2;
  const centerY = (top + bottom) / 2;
  const maxSx = Math.max(0, image.width - side);
  const maxSy = Math.max(0, image.height - side);

  return {
    sx: clampValue(centerX - side / 2, 0, maxSx),
    sy: clampValue(centerY - side / 2, 0, maxSy),
    size: side,
    confidence: (rowModel.confidence + colModel.confidence) / 2,
  };
};

const getOtsuThreshold = (imageData) => {
  const histogram = Array(256).fill(0);
  const total = imageData.data.length / 4;
  for (let i = 0; i < imageData.data.length; i += 4) {
    histogram[imageData.data[i]] += 1;
  }
  let sum = 0;
  for (let i = 0; i < 256; i += 1) sum += i * histogram[i];
  let sumB = 0;
  let wB = 0;
  let wF = 0;
  let maxVariance = 0;
  let threshold = 128;
  for (let i = 0; i < 256; i += 1) {
    wB += histogram[i];
    if (wB === 0) continue;
    wF = total - wB;
    if (wF === 0) break;
    sumB += i * histogram[i];
    const mB = sumB / wB;
    const mF = (sum - sumB) / wF;
    const variance = wB * wF * (mB - mF) * (mB - mF);
    if (variance > maxVariance) {
      maxVariance = variance;
      threshold = i;
    }
  }
  return threshold;
};

const binarizeImageData = (imageData, threshold, invert) => {
  let ink = 0;
  const total = imageData.data.length / 4;
  for (let i = 0; i < imageData.data.length; i += 4) {
    const isInk = invert ? imageData.data[i] > threshold : imageData.data[i] < threshold;
    const value = isInk ? 0 : 255;
    imageData.data[i] = value;
    imageData.data[i + 1] = value;
    imageData.data[i + 2] = value;
    if (isInk) ink += 1;
  }
  return ink / total;
};

const prepareWorkCanvas = (sourceCanvas, workCtx, workSize, variant) => {
  workCtx.clearRect(0, 0, workSize, workSize);
  workCtx.drawImage(sourceCanvas, 0, 0, workSize, workSize);
  const imageData = workCtx.getImageData(0, 0, workSize, workSize);
  applyContrastStretch(imageData);
  if (variant.binarize) {
    const threshold = getOtsuThreshold(imageData) + (variant.thresholdOffset ?? 0);
    const inkRatio = binarizeImageData(imageData, threshold, variant.invert);
    if (inkRatio < variant.minInk || inkRatio > variant.maxInk) {
      return { skipped: true };
    }
  }
  workCtx.putImageData(imageData, 0, 0);
  return { skipped: false };
};

const buildCandidateList = (observations) => {
  if (!observations.length) return [];
  const counts = new Map();
  const weightedConfidence = new Map();
  const maxConfidence = new Map();
  for (const entry of observations) {
    if (!Number.isInteger(entry.digit) || entry.digit < 1 || entry.digit > 9) continue;
    const weight = Number.isFinite(entry.weight) ? entry.weight : 1;
    const confidence = Number.isFinite(entry.confidence) ? entry.confidence : 0;
    counts.set(entry.digit, (counts.get(entry.digit) ?? 0) + weight);
    weightedConfidence.set(
      entry.digit,
      (weightedConfidence.get(entry.digit) ?? 0) + confidence * weight
    );
    maxConfidence.set(
      entry.digit,
      Math.max(maxConfidence.get(entry.digit) ?? 0, confidence)
    );
  }
  const candidates = [];
  for (const [digit, count] of counts.entries()) {
    const avgConfidence = weightedConfidence.get(digit) / count;
    const peak = maxConfidence.get(digit) ?? avgConfidence;
    const score = avgConfidence * 0.72 + peak * 0.2 + count * 7;
    candidates.push({ digit, score, confidence: avgConfidence, peak, count });
  }
  candidates.sort((a, b) => b.score - a.score);
  return candidates;
};

const extractDigitCandidatesFromOcrData = (ocrData) => {
  const observations = [];

  const collectFromText = (text, confidence, weight) => {
    const normalized = String(text ?? "").replace(/\s+/g, "");
    if (!normalized) return;
    const digits = normalized.match(/[1-9]/g);
    if (!digits || !digits.length) return;
    const confidenceScale = Math.max(12, Math.min(99, Number.isFinite(confidence) ? confidence : 0));
    for (const char of digits) {
      observations.push({
        digit: Number.parseInt(char, 10),
        confidence: confidenceScale,
        weight,
      });
    }
  };

  for (const symbol of ocrData.symbols ?? []) {
    const baseConfidence = Number.isFinite(symbol.confidence)
      ? symbol.confidence
      : ocrData.confidence ?? 0;
    collectFromText(symbol.text, baseConfidence, 1.6);
  }

  for (const word of ocrData.words ?? []) {
    const baseConfidence = Number.isFinite(word.confidence)
      ? word.confidence
      : ocrData.confidence ?? 0;
    collectFromText(word.text, baseConfidence, 1.2);
  }

  collectFromText(ocrData.text, ocrData.confidence ?? 0, 0.8);
  return observations;
};

const normalizeGlyphForRecognition = (
  workCanvas,
  workCtx,
  workSize,
  glyphCanvas,
  glyphCtx
) => {
  const imageData = workCtx.getImageData(0, 0, workSize, workSize);
  const threshold = clampValue(getOtsuThreshold(imageData) - 4, 0, 255);
  const margin = Math.round(workSize * 0.12);

  let minX = workSize;
  let maxX = -1;
  let minY = workSize;
  let maxY = -1;
  let darkPixels = 0;
  const innerStart = margin;
  const innerEnd = workSize - margin;

  for (let y = innerStart; y < innerEnd; y += 1) {
    for (let x = innerStart; x < innerEnd; x += 1) {
      const idx = (y * workSize + x) * 4;
      if (imageData.data[idx] < threshold) {
        darkPixels += 1;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  const innerArea = Math.max(1, (innerEnd - innerStart) * (innerEnd - innerStart));
  const inkRatio = darkPixels / innerArea;
  if (darkPixels < innerArea * 0.003 || maxX < minX || maxY < minY) {
    return { hasGlyph: false, inkRatio };
  }

  const width = maxX - minX + 1;
  const height = maxY - minY + 1;
  const widthRatio = width / workSize;
  const heightRatio = height / workSize;

  if (
    heightRatio < 0.2 ||
    widthRatio < 0.045 ||
    (heightRatio < 0.26 && widthRatio > 0.7)
  ) {
    return { hasGlyph: false, inkRatio };
  }

  glyphCtx.clearRect(0, 0, workSize, workSize);
  glyphCtx.fillStyle = "#fff";
  glyphCtx.fillRect(0, 0, workSize, workSize);
  const targetSpan = Math.round(workSize * 0.72);
  const scale = Math.min(targetSpan / width, targetSpan / height);
  const drawW = Math.max(2, Math.round(width * scale));
  const drawH = Math.max(2, Math.round(height * scale));
  const dx = Math.round((workSize - drawW) / 2);
  const dy = Math.round((workSize - drawH) / 2);
  glyphCtx.drawImage(workCanvas, minX, minY, width, height, dx, dy, drawW, drawH);

  workCtx.clearRect(0, 0, workSize, workSize);
  workCtx.drawImage(glyphCanvas, 0, 0, workSize, workSize);
  return { hasGlyph: true, inkRatio };
};

const detectDigitInCell = async (
  worker,
  cellCanvas,
  workCanvas,
  workCtx,
  workSize,
  glyphCanvas,
  glyphCtx,
  aggressive
) => {
  const observations = [];
  const variants = [
    { binarize: false, weight: 1 },
    { binarize: true, invert: false, minInk: 0.0025, maxInk: 0.62, weight: 1.2 },
    { binarize: true, invert: false, minInk: 0.0025, maxInk: 0.62, thresholdOffset: -16, weight: 1.08 },
    { binarize: true, invert: false, minInk: 0.0025, maxInk: 0.62, thresholdOffset: 16, weight: 1.08 },
    { binarize: true, invert: true, minInk: 0.0025, maxInk: 0.62, weight: 0.75 },
  ];
  if (aggressive) {
    variants.push({
      binarize: true,
      invert: false,
      minInk: 0.0018,
      maxInk: 0.68,
      thresholdOffset: -24,
      weight: 0.94,
    });
    variants.push({
      binarize: true,
      invert: false,
      minInk: 0.0018,
      maxInk: 0.68,
      thresholdOffset: 24,
      weight: 0.94,
    });
    variants.push({
      binarize: true,
      invert: true,
      minInk: 0.0018,
      maxInk: 0.68,
      thresholdOffset: -22,
      weight: 0.7,
    });
    variants.push({
      binarize: true,
      invert: true,
      minInk: 0.0018,
      maxInk: 0.68,
      thresholdOffset: 22,
      weight: 0.7,
    });
  }
  for (const variant of variants) {
    const result = prepareWorkCanvas(cellCanvas, workCtx, workSize, variant);
    if (result.skipped) continue;
    const normalized = normalizeGlyphForRecognition(
      workCanvas,
      workCtx,
      workSize,
      glyphCanvas,
      glyphCtx
    );
    if (!normalized.hasGlyph) continue;
    const { data } = await worker.recognize(workCanvas);
    const extractedObservations = extractDigitCandidatesFromOcrData(data);
    if (!extractedObservations.length) continue;
    for (const entry of extractedObservations) {
      observations.push({
        digit: entry.digit,
        confidence: entry.confidence,
        weight: entry.weight * variant.weight,
      });
    }
    if ((data.confidence ?? 0) > 95) break;
  }
  return buildCandidateList(observations);
};

const drawCellToCanvas = (
  sourceCanvas,
  cellCtx,
  cellSize,
  rowLines,
  colLines,
  row,
  col,
  paddingRatio
) => {
  const x0 = colLines[col];
  const x1 = colLines[col + 1];
  const y0 = rowLines[row];
  const y1 = rowLines[row + 1];
  const padX = Math.max(2, (x1 - x0) * paddingRatio);
  const padY = Math.max(2, (y1 - y0) * paddingRatio);
  const sx = x0 + padX;
  const sy = y0 + padY;
  const sw = Math.max(2, x1 - x0 - padX * 2);
  const sh = Math.max(2, y1 - y0 - padY * 2);
  cellCtx.clearRect(0, 0, cellSize, cellSize);
  cellCtx.drawImage(sourceCanvas, sx, sy, sw, sh, 0, 0, cellSize, cellSize);
};

const analyzeCellPresence = (cellCtx, cellSize) => {
  const imageData = cellCtx.getImageData(0, 0, cellSize, cellSize);
  applyContrastStretch(imageData);
  const threshold = clampValue(getOtsuThreshold(imageData) - 6, 0, 255);
  const margin = Math.round(cellSize * 0.14);
  const innerStart = margin;
  const innerEnd = cellSize - margin;
  const innerArea = Math.max(1, (innerEnd - innerStart) * (innerEnd - innerStart));

  let darkPixels = 0;
  let minX = cellSize;
  let maxX = -1;
  let minY = cellSize;
  let maxY = -1;

  for (let y = innerStart; y < innerEnd; y += 1) {
    for (let x = innerStart; x < innerEnd; x += 1) {
      const idx = (y * cellSize + x) * 4;
      if (imageData.data[idx] < threshold) {
        darkPixels += 1;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  const inkRatio = darkPixels / innerArea;
  if (darkPixels === 0 || maxX < minX || maxY < minY) {
    return { hasDigit: false, presenceScore: 0, inkRatio };
  }

  const width = maxX - minX + 1;
  const height = maxY - minY + 1;
  const widthRatio = width / cellSize;
  const heightRatio = height / cellSize;
  const bboxAreaRatio = (width * height) / innerArea;
  const aspectRatio = width / Math.max(1, height);

  const likelyDigitShape =
    heightRatio > 0.17 &&
    widthRatio > 0.03 &&
    aspectRatio > 0.08 &&
    aspectRatio < 2.15 &&
    !(heightRatio < 0.22 && widthRatio > 0.82);

  const presenceScore = inkRatio * 3.2 + bboxAreaRatio * 1.8 + heightRatio * 0.9;
  const hasDigit = likelyDigitShape && presenceScore > 0.08 && inkRatio > 0.0022;

  return { hasDigit, presenceScore, inkRatio, widthRatio, heightRatio };
};

const inferPresenceGridFromAnchors = (candidates, presenceMask) => {
  const thresholds = [90, 84, 76, 68, 60, 54];
  for (const threshold of thresholds) {
    const anchorGrid = Array(81).fill(0);
    const rankedIndices = Array.from({ length: 81 }, (_, index) => index)
      .filter((index) => presenceMask[index])
      .sort((a, b) => {
        const aScore = candidates[a]?.[0]?.score ?? Number.NEGATIVE_INFINITY;
        const bScore = candidates[b]?.[0]?.score ?? Number.NEGATIVE_INFINITY;
        return bScore - aScore;
      });

    let anchors = 0;
    for (const index of rankedIndices) {
      const options = (candidates[index] ?? [])
        .filter((entry) => entry.confidence >= threshold)
        .slice(0, 3);
      for (const option of options) {
        if (isValidPlacement(anchorGrid, index, option.digit)) {
          anchorGrid[index] = option.digit;
          anchors += 1;
          break;
        }
      }
    }
    if (anchors < 8 || getConflicts(anchorGrid).size > 0) continue;

    const solution = anchorGrid.slice();
    if (!solveGrid(solution)) continue;
    if (countSolutions(anchorGrid.slice(), 2) !== 1) continue;

    let compared = 0;
    let matches = 0;
    for (let index = 0; index < 81; index += 1) {
      if (!presenceMask[index]) continue;
      const top = candidates[index]?.[0];
      if (!top || top.confidence < 58) continue;
      compared += 1;
      if (top.digit === solution[index]) matches += 1;
    }
    const agreement = compared ? matches / compared : 1;
    if (compared >= 6 && agreement < 0.38) continue;

    const detected = Array(81).fill(0);
    for (let index = 0; index < 81; index += 1) {
      if (presenceMask[index]) detected[index] = solution[index];
    }
    return { detected, anchors, threshold, agreement };
  }
  return null;
};

// Converts per-cell OCR candidates into assignment options scored for global Sudoku consistency.
const buildAssignmentOptions = (candidates, hasDigitPresence) => {
  const optionsByIndex = Array.from({ length: 81 }, () => []);
  for (let index = 0; index < 81; index += 1) {
    const ranked = (candidates[index] ?? []).slice(0, 4);
    const scoreByDigit = new Map();
    const addOption = (digit, score) => {
      const current = scoreByDigit.get(digit);
      if (current === undefined || score > current) {
        scoreByDigit.set(digit, score);
      }
    };

    if (hasDigitPresence[index]) {
      for (const candidate of ranked) {
        if (candidate.confidence < 24) continue;
        addOption(candidate.digit, candidate.score + 12);
      }
      const top = ranked[0];
      for (let digit = 1; digit <= 9; digit += 1) {
        addOption(digit, -24);
      }
      const emptyPenalty = top ? Math.min(-8, top.score - 48) : -14;
      addOption(0, emptyPenalty);
    } else {
      addOption(0, 16);
      for (const candidate of ranked) {
        if (candidate.confidence >= 95) {
          addOption(candidate.digit, candidate.score - 10);
        } else if (candidate.confidence >= 88) {
          addOption(candidate.digit, candidate.score - 16);
        }
      }
    }

    if (!scoreByDigit.size) {
      addOption(0, 0);
    }
    const options = Array.from(scoreByDigit.entries())
      .map(([digit, score]) => ({ digit, score }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
    optionsByIndex[index] = options;
  }
  return optionsByIndex;
};

const assignSudokuConsistentGrid = (optionsByIndex) => {
  const rowMask = Array(9).fill(0);
  const colMask = Array(9).fill(0);
  const boxMask = Array(9).fill(0);
  const workingGrid = Array(81).fill(0);
  const workingScores = Array(81).fill(0);

  const order = Array.from({ length: 81 }, (_, index) => index).sort((a, b) => {
    const aDigits = optionsByIndex[a].filter((option) => option.digit !== 0).length;
    const bDigits = optionsByIndex[b].filter((option) => option.digit !== 0).length;
    if (aDigits !== bDigits) return aDigits - bDigits;
    if (optionsByIndex[a].length !== optionsByIndex[b].length) {
      return optionsByIndex[a].length - optionsByIndex[b].length;
    }
    return (optionsByIndex[b][0]?.score ?? 0) - (optionsByIndex[a][0]?.score ?? 0);
  });

  const maxTail = Array(order.length + 1).fill(0);
  for (let i = order.length - 1; i >= 0; i -= 1) {
    maxTail[i] = maxTail[i + 1] + (optionsByIndex[order[i]][0]?.score ?? 0);
  }

  let bestScore = Number.NEGATIVE_INFINITY;
  let bestGrid = Array(81).fill(0);
  let bestSelectionScores = Array(81).fill(0);
  const startedAt = Date.now();
  const timeBudgetMs = 300;

  const search = (depth, score) => {
    if (Date.now() - startedAt > timeBudgetMs) return;
    if (score + maxTail[depth] <= bestScore) return;

    if (depth === order.length) {
      if (score > bestScore) {
        bestScore = score;
        bestGrid = workingGrid.slice();
        bestSelectionScores = workingScores.slice();
      }
      return;
    }

    const index = order[depth];
    const options = optionsByIndex[index];
    const [row, col] = indexToRowCol(index);
    const box = Math.floor(row / 3) * 3 + Math.floor(col / 3);

    for (const option of options) {
      if (option.digit === 0) {
        workingGrid[index] = 0;
        workingScores[index] = option.score;
        search(depth + 1, score + option.score);
        continue;
      }
      const bit = 1 << option.digit;
      if (rowMask[row] & bit || colMask[col] & bit || boxMask[box] & bit) {
        continue;
      }
      rowMask[row] |= bit;
      colMask[col] |= bit;
      boxMask[box] |= bit;
      workingGrid[index] = option.digit;
      workingScores[index] = option.score;

      search(depth + 1, score + option.score);

      rowMask[row] &= ~bit;
      colMask[col] &= ~bit;
      boxMask[box] &= ~bit;
    }
  };

  search(0, 0);

  if (bestScore === Number.NEGATIVE_INFINITY) {
    const fallback = Array(81).fill(0);
    const fallbackScores = Array(81).fill(0);
    for (const index of order) {
      const [row, col] = indexToRowCol(index);
      const box = Math.floor(row / 3) * 3 + Math.floor(col / 3);
      for (const option of optionsByIndex[index]) {
        if (option.digit === 0) {
          fallback[index] = 0;
          fallbackScores[index] = option.score;
          break;
        }
        const bit = 1 << option.digit;
        if (rowMask[row] & bit || colMask[col] & bit || boxMask[box] & bit) continue;
        fallback[index] = option.digit;
        fallbackScores[index] = option.score;
        rowMask[row] |= bit;
        colMask[col] |= bit;
        boxMask[box] |= bit;
        break;
      }
    }
    return { grid: fallback, selectionScores: fallbackScores };
  }

  return { grid: bestGrid, selectionScores: bestSelectionScores };
};

const makeGridSudokuSolvable = (grid, selectionScores) => {
  const working = grid.slice();
  const removed = [];
  const isSolvable = (candidateGrid) => solveGrid(candidateGrid.slice());

  if (isSolvable(working)) {
    return { grid: working, removedIndices: removed, solvable: true };
  }

  const rankedFilled = Array.from({ length: 81 }, (_, index) => index)
    .filter((index) => working[index] !== 0)
    .sort((a, b) => (selectionScores[a] ?? 0) - (selectionScores[b] ?? 0));

  for (const index of rankedFilled) {
    const original = working[index];
    working[index] = 0;
    removed.push(index);
    if (isSolvable(working)) {
      return { grid: working, removedIndices: removed, solvable: true };
    }
    if (original === 0) continue;
  }

  return { grid: working, removedIndices: removed, solvable: false };
};

// OCR-based scan with grid-line mapping tuned for partial puzzles.
const scanImageToGrid = async () => {
  if (isAnimating) return;
  const file = imageUpload.files?.[0];
  if (!file) {
    setStatus("Upload an image before scanning.");
    return;
  }

  isAnimating = true;
  hintBtn.disabled = true;
  solveBtn.disabled = true;
  clearBtn.disabled = true;
  eraseBtn.disabled = true;
  scanBtn.disabled = true;
  imageUpload.disabled = true;

  try {
    clearGrid();
    modePillEl.textContent = "Scanning";
    setStatus("Preparing image...");

    const image = await loadImageFromFile(file);
    const crop = detectSudokuSquare(image);

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const targetSize = 1080;
    canvas.width = targetSize;
    canvas.height = targetSize;
    ctx.drawImage(image, crop.sx, crop.sy, crop.size, crop.size, 0, 0, targetSize, targetSize);

    const gridImage = ctx.getImageData(0, 0, targetSize, targetSize);
    applyContrastStretch(gridImage);
    const gridThreshold = getOtsuThreshold(gridImage);
    const { rowScores, colScores } = buildProjectionScores(
      gridImage,
      targetSize,
      targetSize,
      gridThreshold
    );
    const rowModel = fitRegularGridLines(rowScores, targetSize);
    const colModel = fitRegularGridLines(colScores, targetSize);
    const rowLines = rowModel.lines;
    const colLines = colModel.lines;
    const cropConfidence = crop.confidence > 0 ? crop.confidence : 0.32;
    const mappingConfidence = (rowModel.confidence + colModel.confidence + cropConfidence) / 3;

    const cellCanvas = document.createElement("canvas");
    const cellCtx = cellCanvas.getContext("2d", { willReadFrequently: true });
    const cellCanvasSize = 96;
    cellCanvas.width = cellCanvasSize;
    cellCanvas.height = cellCanvasSize;
    const workCanvas = document.createElement("canvas");
    const workSize = 140;
    workCanvas.width = workSize;
    workCanvas.height = workSize;
    const workCtx = workCanvas.getContext("2d", { willReadFrequently: true });
    const glyphCanvas = document.createElement("canvas");
    glyphCanvas.width = workSize;
    glyphCanvas.height = workSize;
    const glyphCtx = glyphCanvas.getContext("2d", { willReadFrequently: true });

    const worker = await getOcrWorker();
    let scanned = 0;
    const candidates = Array.from({ length: 81 }, () => []);
    const hasDigitPresence = Array(81).fill(false);

    for (let row = 0; row < 9; row += 1) {
      for (let col = 0; col < 9; col += 1) {
        const paddingOptions = [0.07, 0.12, 0.17, 0.22];
        let bestPresence = { hasDigit: false, presenceScore: 0 };
        const observations = [];
        for (const paddingRatio of paddingOptions) {
          drawCellToCanvas(
            canvas,
            cellCtx,
            cellCanvasSize,
            rowLines,
            colLines,
            row,
            col,
            paddingRatio
          );
          const presence = analyzeCellPresence(cellCtx, cellCanvasSize);
          if (presence.presenceScore > bestPresence.presenceScore) {
            bestPresence = presence;
          }
          const cellOptions = await detectDigitInCell(
            worker,
            cellCanvas,
            workCanvas,
            workCtx,
            workSize,
            glyphCanvas,
            glyphCtx,
            false
          );
          for (let rank = 0; rank < Math.min(3, cellOptions.length); rank += 1) {
            const option = cellOptions[rank];
            observations.push({
              digit: option.digit,
              confidence: option.confidence,
              weight: Math.max(0.3, 1.15 - rank * 0.22),
            });
          }
        }
        const index = row * 9 + col;
        const mergedCandidates = buildCandidateList(observations).slice(0, 6);
        const bestCandidate = mergedCandidates[0];
        const hasReliableOcr = Boolean(
          bestCandidate && bestCandidate.confidence >= 90 && bestCandidate.count >= 1.3
        );
        hasDigitPresence[index] = bestPresence.hasDigit || hasReliableOcr;
        candidates[index] = mergedCandidates;

        scanned += 1;
        setStatus(`Scanning cells... ${scanned}/81`);
        if (scanned % 2 === 0) {
          await yieldToUi();
        }
      }
    }

    for (let i = 0; i < 81; i += 1) {
      const top = candidates[i]?.[0];
      if (!hasDigitPresence[i] && (!top || top.confidence < 95)) continue;
      if (top && top.confidence >= 95) {
        hasDigitPresence[i] = true;
      }
      if (!hasDigitPresence[i]) continue;
      if (top && top.confidence >= 78 && top.count >= 1.55) continue;

      const row = Math.floor(i / 9);
      const col = i % 9;
      const retryObservations = [];
      for (const paddingRatio of [0.05, 0.1, 0.15, 0.2, 0.24]) {
        drawCellToCanvas(
          canvas,
          cellCtx,
          cellCanvasSize,
          rowLines,
          colLines,
          row,
          col,
          paddingRatio
        );
        const options = await detectDigitInCell(
          worker,
          cellCanvas,
          workCanvas,
          workCtx,
          workSize,
          glyphCanvas,
          glyphCtx,
          true
        );
        for (let rank = 0; rank < Math.min(4, options.length); rank += 1) {
          const option = options[rank];
          retryObservations.push({
            digit: option.digit,
            confidence: option.confidence,
            weight: Math.max(0.28, 1.1 - rank * 0.2),
          });
        }
      }

      const prior = (candidates[i] ?? []).slice(0, 4).map((entry, rank) => ({
        digit: entry.digit,
        confidence: entry.confidence,
        weight: Math.max(0.25, 0.95 - rank * 0.18),
      }));
      candidates[i] = buildCandidateList([...prior, ...retryObservations]).slice(0, 6);
      if (i % 3 === 0) {
        await yieldToUi();
      }
    }

    const effectivePresence = hasDigitPresence.slice();
    for (let i = 0; i < 81; i += 1) {
      const top = candidates[i]?.[0];
      if (!effectivePresence[i] && top && top.confidence >= 95 && top.count >= 1.3) {
        effectivePresence[i] = true;
      }
    }

    let detected = null;
    let usedAnchorInference = false;
    const inferredFromAnchors = inferPresenceGridFromAnchors(candidates, effectivePresence);
    if (inferredFromAnchors) {
      detected = inferredFromAnchors.detected;
      usedAnchorInference = true;
    } else {
      const assignmentOptions = buildAssignmentOptions(candidates, effectivePresence);
      const assigned = assignSudokuConsistentGrid(assignmentOptions);
      const solvableAdjustment = makeGridSudokuSolvable(
        assigned.grid,
        assigned.selectionScores
      );
      detected = solvableAdjustment.grid;
      if (solvableAdjustment.removedIndices.length > 0) {
        setStatus(
          `Scan reconciliation removed ${solvableAdjustment.removedIndices.length} low-confidence digits...`
        );
      }
    }

    const residualConflicts = getConflicts(detected);
    if (residualConflicts.size > 0) {
      for (const index of residualConflicts) {
        detected[index] = 0;
      }
    }

    let mappedDigits = 0;
    for (let i = 0; i < 81; i += 1) {
      if (detected[i]) {
        setCellValue(i, detected[i], "user");
        mappedDigits += 1;
      }
    }

    const unresolvedPresence = effectivePresence.reduce(
      (total, hasDigit, index) => total + (hasDigit && detected[index] === 0 ? 1 : 0),
      0
    );
    const hasConflicts = refreshConflicts();
    if (mappedDigits === 0) {
      setStatus("No digits detected. Try a clearer, front-facing image.");
    } else if (hasConflicts) {
      setStatus("Scan complete. Conflicts remain, so low-confidence digits were removed.");
    } else if (usedAnchorInference) {
      setStatus("Scan complete. OCR was reconstructed using Sudoku-consistent anchor solving.");
    } else if (mappingConfidence < 0.43) {
      setStatus("Scan complete with low mapping confidence. Review all mapped digits.");
    } else if (unresolvedPresence > 0) {
      setStatus(`Scan complete. ${unresolvedPresence} cells may still need manual entry.`);
    } else {
      setStatus("Scan complete. Grid mapping validated against Sudoku constraints.");
    }
    modePillEl.textContent = "Edit mode";
  } catch (error) {
    setStatus("Scan failed. Try a clearer, cropped image.");
    modePillEl.textContent = "Edit mode";
  } finally {
    isAnimating = false;
    hintBtn.disabled = false;
    solveBtn.disabled = false;
    clearBtn.disabled = false;
    eraseBtn.disabled = false;
    scanBtn.disabled = false;
    imageUpload.disabled = false;
  }
};

createGrid();
createNumberPad();
updateFilledCount();
updateSpeedLabel();

speedInput.addEventListener("input", updateSpeedLabel);

hintBtn.addEventListener("click", applyHint);
solveBtn.addEventListener("click", runSolve);
clearBtn.addEventListener("click", clearGrid);
eraseBtn.addEventListener("click", () => handleInput(0));
scanBtn.addEventListener("click", scanImageToGrid);
imageUpload.addEventListener("change", () => {
  if (imageUpload.files?.length) {
    setStatus("Image ready. Click scan to import.");
  }
});

document.addEventListener("keydown", (event) => {
  if (isAnimating) return;
  if (event.key >= "1" && event.key <= "9") {
    event.preventDefault();
    handleInput(Number(event.key));
  } else if (event.key === "Backspace" || event.key === "Delete" || event.key === "0") {
    event.preventDefault();
    handleInput(0);
  } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
    if (activeIndex === null) return;
    event.preventDefault();
    const delta = event.key === "ArrowUp" ? -9 : 9;
    const next = activeIndex + delta;
    if (next >= 0 && next < 81) setActiveCell(next);
  } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    if (activeIndex === null) return;
    event.preventDefault();
    const delta = event.key === "ArrowLeft" ? -1 : 1;
    const next = activeIndex + delta;
    if (next >= 0 && next < 81) setActiveCell(next);
  }
});

setStatus("Enter numbers to begin.");
