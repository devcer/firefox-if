"use strict";

const STORAGE_KEY = "exif-data";
const READ_TIMEOUT_MS = 15000;

let latestRequestId = 0;

async function saveState(state) {
  try {
    await browser.storage.local.set({ [STORAGE_KEY]: state });
  } catch (error) {
    console.error("FirefoxIF: could not save image metadata.", error);
  }
}

function readExif(image) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (fn, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      fn(value);
    };
    const timer = setTimeout(() => {
      finish(reject, new Error("Timed out while reading the image. The site may block cross-origin image reads."));
    }, READ_TIMEOUT_MS);

    try {
      const started = EXIF.getData(image, function () {
        try {
          if (this.exifError) throw new Error(this.exifError);
          finish(resolve, EXIF.getAllTags(this) || {});
        } catch (error) {
          finish(reject, error);
        }
      });
      if (started === false) {
        finish(reject, new Error("The image has not finished loading yet. Try again in a moment."));
      }
    } catch (error) {
      finish(reject, error);
    }
  });
}

document.addEventListener("contextmenu", (event) => {
  const image = event.target instanceof HTMLImageElement ? event.target : null;
  if (!image) return;

  const src = image.currentSrc || image.src || "";
  const requestId = ++latestRequestId;

  void (async () => {
    await saveState({ status: "loading", src, data: null, error: null, updatedAt: Date.now() });
    try {
      if (!src) throw new Error("This image has no readable source URL.");
      const data = await readExif(image);
      if (requestId !== latestRequestId) return;
      await saveState({ status: "ready", src, data, error: null, updatedAt: Date.now() });
    } catch (error) {
      if (requestId !== latestRequestId) return;
      await saveState({
        status: "error",
        src,
        data: null,
        error: error instanceof Error ? error.message : String(error),
        updatedAt: Date.now(),
      });
    }
  })();
}, true);
