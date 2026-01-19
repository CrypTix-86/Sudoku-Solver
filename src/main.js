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
      tessedit_pageseg_mode: "10",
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
  const confidence = new Map();
  for (const entry of observations) {
    counts.set(entry.digit, (counts.get(entry.digit) ?? 0) + 1);
    confidence.set(entry.digit, (confidence.get(entry.digit) ?? 0) + entry.confidence);
  }
  const candidates = [];
  for (const [digit, count] of counts.entries()) {
    const avgConfidence = confidence.get(digit) / count;
    const score = avgConfidence + count * 4;
    candidates.push({ digit, score, confidence: avgConfidence, count });
  }
  candidates.sort((a, b) => b.score - a.score);
  return candidates;
};

const detectDigitInCell = async (
  worker,
  cellCanvas,
  workCanvas,
  workCtx,
  workSize,
  aggressive
) => {
  const observations = [];
  const variants = [
    { binarize: false },
    { binarize: true, invert: false, minInk: 0.01, maxInk: 0.35 },
    { binarize: true, invert: true, minInk: 0.01, maxInk: 0.35 },
  ];
  if (aggressive) {
    variants.push({ binarize: true, invert: false, minInk: 0.006, maxInk: 0.45, thresholdOffset: -18 });
    variants.push({ binarize: true, invert: true, minInk: 0.006, maxInk: 0.45, thresholdOffset: 18 });
  }
  for (const variant of variants) {
    const result = prepareWorkCanvas(cellCanvas, workCtx, workSize, variant);
    if (result.skipped) continue;
    const {
      data: { text, confidence },
    } = await worker.recognize(workCanvas);
    const matches = text.match(/[1-9]/g);
    if (!matches || matches.length !== 1) continue;
    const digit = Number.parseInt(matches[0], 10);
    observations.push({ digit, confidence });
    if (confidence > 90) break;
  }
  return buildCandidateList(observations);
};

const estimateDigitPresence = (cellCtx, cellSize) => {
  const imageData = cellCtx.getImageData(0, 0, cellSize, cellSize);
  let darkPixels = 0;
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
  }
  const threshold = min + (max - min) * 0.6;
  const total = cellSize * cellSize;
  for (let i = 0; i < imageData.data.length; i += 4) {
    const gray = Math.round(
      0.299 * imageData.data[i] +
        0.587 * imageData.data[i + 1] +
        0.114 * imageData.data[i + 2]
    );
    if (gray < threshold) darkPixels += 1;
  }
  return darkPixels / total;
};

// Try alternate OCR candidates to reduce obvious conflicts.
const resolveScanConflicts = (grid, candidates) => {
  let conflicts = getConflicts(grid);
  let rounds = 0;
  while (conflicts.size > 0 && rounds < 4) {
    let improved = false;
    for (const index of conflicts) {
      const options = candidates[index] ?? [];
      if (options.length < 2) continue;
      const original = grid[index];
      let bestDigit = original;
      let bestConflictCount = conflicts.size;
      for (const option of options) {
        if (option.digit === original) continue;
        grid[index] = option.digit;
        const conflictCount = getConflicts(grid).size;
        if (conflictCount < bestConflictCount) {
          bestConflictCount = conflictCount;
          bestDigit = option.digit;
        }
      }
      grid[index] = bestDigit;
      if (bestDigit !== original) {
        improved = true;
      }
    }
    const nextConflicts = getConflicts(grid);
    if (!improved || nextConflicts.size >= conflicts.size) break;
    conflicts = nextConflicts;
    rounds += 1;
  }
};

// OCR-based scan (currently unreliable for all inputs).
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
    const squareSize = Math.min(image.width, image.height);
    const sx = (image.width - squareSize) / 2;
    const sy = (image.height - squareSize) / 2;

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const targetSize = 1080;
    canvas.width = targetSize;
    canvas.height = targetSize;
    ctx.drawImage(image, sx, sy, squareSize, squareSize, 0, 0, targetSize, targetSize);

    const cellSize = Math.floor(targetSize / 9);
    const cellCanvas = document.createElement("canvas");
    const cellCtx = cellCanvas.getContext("2d", { willReadFrequently: true });
    cellCanvas.width = cellSize;
    cellCanvas.height = cellSize;
    const workCanvas = document.createElement("canvas");
    const workSize = 140;
    workCanvas.width = workSize;
    workCanvas.height = workSize;
    const workCtx = workCanvas.getContext("2d", { willReadFrequently: true });

    const worker = await getOcrWorker();
    let scanned = 0;
    let detectedDigits = 0;
    let expectedDigits = 0;
    const detected = Array(81).fill(0);
    const candidates = Array(81).fill(null);
    const expected = Array(81).fill(false);

    for (let row = 0; row < 9; row += 1) {
      for (let col = 0; col < 9; col += 1) {
        const paddingOptions = [0.1, 0.18];
        let hasPresence = false;
        let bestOptions = [];
        let bestScore = 0;
        for (const paddingRatio of paddingOptions) {
          const padding = Math.floor(cellSize * paddingRatio);
          cellCtx.clearRect(0, 0, cellSize, cellSize);
          cellCtx.drawImage(
            canvas,
            col * cellSize + padding,
            row * cellSize + padding,
            cellSize - padding * 2,
            cellSize - padding * 2,
            0,
            0,
            cellSize,
            cellSize
          );
          const presence = estimateDigitPresence(cellCtx, cellSize);
          if (presence > 0.018) {
            hasPresence = true;
          }
          const options = await detectDigitInCell(
            worker,
            cellCanvas,
            workCanvas,
            workCtx,
            workSize,
            false
          );
          const score = options[0]?.score ?? 0;
          if (score > bestScore) {
            bestScore = score;
            bestOptions = options;
          }
          if (score > 92) break;
        }
        const index = row * 9 + col;
        if (hasPresence) {
          expected[index] = true;
          expectedDigits += 1;
        }
        candidates[index] = bestOptions;
        if (bestOptions.length) {
          detected[index] = bestOptions[0].digit;
          detectedDigits += 1;
        }
        scanned += 1;
        setStatus(`Scanning cells... ${scanned}/81`);
        if (scanned % 2 === 0) {
          await yieldToUi();
        }
      }
    }

    if (detectedDigits < expectedDigits) {
      for (let i = 0; i < 81; i += 1) {
        if (!expected[i] || detected[i]) continue;
        const row = Math.floor(i / 9);
        const col = i % 9;
        const paddingOptions = [0.1, 0.18];
        let retryOptions = [];
        let bestScore = 0;
        for (const paddingRatio of paddingOptions) {
          const padding = Math.floor(cellSize * paddingRatio);
          cellCtx.clearRect(0, 0, cellSize, cellSize);
          cellCtx.drawImage(
            canvas,
            col * cellSize + padding,
            row * cellSize + padding,
            cellSize - padding * 2,
            cellSize - padding * 2,
            0,
            0,
            cellSize,
            cellSize
          );
          const options = await detectDigitInCell(
            worker,
            cellCanvas,
            workCanvas,
            workCtx,
            workSize,
            true
          );
          const score = options[0]?.score ?? 0;
          if (score > bestScore) {
            bestScore = score;
            retryOptions = options;
          }
          if (score > 92) break;
        }
        if (retryOptions.length) {
          candidates[i] = retryOptions;
          detected[i] = retryOptions[0].digit;
          detectedDigits += 1;
        }
        if (i % 3 === 0) {
          await yieldToUi();
        }
      }
    }

    resolveScanConflicts(detected, candidates);
    detectedDigits = detected.filter((value) => value !== 0).length;

    let mappedDigits = 0;
    for (let i = 0; i < 81; i += 1) {
      if (detected[i]) {
        setCellValue(i, detected[i], "user");
        mappedDigits += 1;
      }
    }

    if (mappedDigits !== detectedDigits || mappedDigits !== expectedDigits) {
      setStatus("Scan mismatch detected. Please try again with a clearer image.");
    }

    const hasConflicts = refreshConflicts();
    if (hasConflicts) {
      setStatus("Scan complete. Conflicts detected, please review.");
    } else if (mappedDigits === detectedDigits && mappedDigits === expectedDigits) {
      setStatus("Scan complete. Review and adjust any mistakes.");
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
