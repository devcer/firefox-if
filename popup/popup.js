"use strict";

const STORAGE_KEY = "exif-data";
const NO_DATA_TEXT = "The selected image has no EXIF metadata, or the data could not be read.";
const NO_SELECTION_TEXT = "Right-click an image and choose View image details.";

const els = {};
let currentData = null;
let statusTimer = null;

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function formatValue(value) {
  if (value === null || value === undefined) return "";
  if (typeof value === "object") {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  return String(value);
}

function setStatus(text) {
  els.status.textContent = text || "";
  els.status.hidden = !text;
}

function flashStatus(text) {
  setStatus(text);
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => setStatus(""), 2500);
}

function renderMessage(text) {
  currentData = null;
  els.imageData.textContent = text;
  els.tableBody.replaceChildren();
  const row = document.createElement("tr");
  const cell = document.createElement("td");
  cell.colSpan = 2;
  cell.textContent = text;
  row.appendChild(cell);
  els.tableBody.appendChild(row);
  updateButtons();
}

function renderData(data) {
  const entries = Object.entries(data).filter(([key]) => key !== "thumbnail");
  if (entries.length === 0) {
    renderMessage(NO_DATA_TEXT);
    return;
  }
  currentData = Object.fromEntries(entries);
  els.imageData.textContent = JSON.stringify(currentData, null, 2);
  els.tableBody.replaceChildren();
  for (const [key, value] of entries) {
    const row = document.createElement("tr");
    const keyCell = document.createElement("td");
    const valueCell = document.createElement("td");
    keyCell.textContent = key;
    valueCell.textContent = formatValue(value);
    row.append(keyCell, valueCell);
    els.tableBody.appendChild(row);
  }
  updateButtons();
}

function renderState(state) {
  // Backwards compatibility: older versions stored the tag object directly.
  if (isPlainObject(state) && !("status" in state)) {
    renderData(state);
    return;
  }
  if (!isPlainObject(state)) {
    renderMessage(NO_SELECTION_TEXT);
    return;
  }
  switch (state.status) {
    case "loading":
      renderMessage("Reading image metadata...");
      break;
    case "error":
      renderMessage(state.error ? `Could not read this image. ${state.error}` : NO_DATA_TEXT);
      break;
    case "ready":
      renderData(isPlainObject(state.data) ? state.data : {});
      break;
    default:
      renderMessage(NO_SELECTION_TEXT);
  }
}

function updateButtons() {
  const hasData = currentData !== null;
  els.copy.disabled = !hasData;
  els.download.disabled = !hasData;
}

function showTab(name) {
  els.tableData.style.display = name === "table" ? "block" : "none";
  els.jsonData.style.display = name === "json" ? "block" : "none";
}

async function copyToClipboard() {
  if (!currentData) return;
  const text = JSON.stringify(currentData, null, 2);
  try {
    await navigator.clipboard.writeText(text);
    flashStatus("Copied to clipboard.");
  } catch {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const copied = document.execCommand("copy");
    textarea.remove();
    flashStatus(copied ? "Copied to clipboard." : "Copy failed. Select the JSON and copy it manually.");
  }
}

function downloadData() {
  if (!currentData) return;
  const blob = new Blob([JSON.stringify(currentData, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "exif-data.json";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function loadState() {
  try {
    const stored = await browser.storage.local.get(STORAGE_KEY);
    renderState(stored[STORAGE_KEY]);
  } catch (error) {
    console.error("FirefoxIF: could not load image metadata.", error);
    renderMessage("Could not load the saved metadata. Right-click the image and try again.");
  }
}

document.addEventListener("DOMContentLoaded", () => {
  els.copy = document.getElementById("copy-to-clipboard");
  els.download = document.getElementById("download-data");
  els.status = document.getElementById("status");
  els.tableData = document.getElementById("table-data");
  els.jsonData = document.getElementById("json-data");
  els.tableBody = document.getElementById("table-body");
  els.imageData = document.getElementById("image-data");

  els.copy.addEventListener("click", () => void copyToClipboard());
  els.download.addEventListener("click", downloadData);
  document.getElementById("show-table").addEventListener("click", () => showTab("table"));
  document.getElementById("show-json").addEventListener("click", () => showTab("json"));

  showTab("table");
  renderMessage("Reading image metadata...");
  void loadState();

  browser.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && STORAGE_KEY in changes) {
      renderState(changes[STORAGE_KEY].newValue);
    }
  });
});
