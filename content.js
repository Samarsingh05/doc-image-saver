const collectImages = async () => {
  const out = [];
  let idCounter = 0;

  // Main editor area
  const docArea = document.querySelector('.kix-appview-editor');
  if (!docArea) return out;

  // 1) Real <img> tags (rare in Docs, but keep support)
  const imgs = docArea.querySelectorAll("img");
  for (const el of imgs) {
    if (el.naturalWidth < 60 || el.naturalHeight < 60) continue;
    out.push({
      id: `img-${idCounter++}`,
      src: el.src,
      dataUrl: null,
      width: el.naturalWidth,
      height: el.naturalHeight
    });
  }

  // 2) Real images drawn on Google Docs editable canvas
  const canvases = docArea.querySelectorAll("canvas");

  for (const cv of canvases) {
    const w = cv.width;
    const h = cv.height;

    // Ignore full-page preview canvases (too large)
    if (w > 2000 || h > 2000) continue;

    const dataUrl = cv.toDataURL("image/png");

    // Ignore empty/white canvases (page background)
    if (dataUrl.length < 2000) continue;

    out.push({
      id: `canvas-${idCounter++}`,
      src: null,
      dataUrl,
      width: w,
      height: h
    });
  }

  return out;
};

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "COLLECT_IMAGES") {
    collectImages()
      .then((items) => sendResponse({ ok: true, items }))
      .catch((e) => sendResponse({ ok: false, error: String(e) }));
    return true;
  }
});
