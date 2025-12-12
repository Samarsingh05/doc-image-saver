// Must point to a REAL file ~90KB (see notes below)
self.importScripts(chrome.runtime.getURL('vendor/jszip.min.js'));

const EXT_MIME = {
  png:  "image/png",
  jpg:  "image/jpeg",
  jpeg: "image/jpeg",
  gif:  "image/gif",
  webp: "image/webp",
  bmp:  "image/bmp",
  svg:  "image/svg+xml"
};

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  const extFromType = (t) => {
    const v = (t || "").split("/")[1] || "png";
    return v.split(";")[0];
  };

  const dispatchDownloads = async (queue) => {
    for (let i = 0; i < queue.length; i++) {
      const it = queue[i];
      try {
        if (it.dataUrl) {
          await chrome.downloads.download({
            url: it.dataUrl,
            filename: it.filename || `doc-image-${String(i + 1).padStart(2, "0")}.png`,
            saveAs: false
          });
        } else if (it.src) {
          const res = await fetch(it.src, { credentials: "include" });
          const blob = await res.blob();
          const url = URL.createObjectURL(blob);
          const ext = extFromType(blob.type);
          await chrome.downloads.download({
            url,
            filename: it.filename || `doc-image-${String(i + 1).padStart(2, "0")}.${ext}`,
            saveAs: false
          });
          setTimeout(() => URL.revokeObjectURL(url), 3000);
        }
        chrome.runtime.sendMessage({ type: "ITEM_DONE", id: it.id, ok: true });
      } catch (e) {
        chrome.runtime.sendMessage({ type: "ITEM_DONE", id: it.id, ok: false, error: String(e) });
      }
    }
  };

  if (msg.type === "DISPATCH_DOWNLOADS") {
    dispatchDownloads(msg.items || []).then(() => sendResponse({ ok: true }));
    return true;
  }

  if (msg.type === "DIRECT_DOWNLOAD_URL" && msg.url) {
    chrome.downloads.download({
      url: msg.url,
      filename: msg.filename || "doc-images.zip",
      saveAs: false
    }).then(() => sendResponse({ ok: true }))
     .catch((e) => sendResponse({ ok: false, error: String(e) }));
    return true;
  }

  // New: return an array of images as data URLs for display + per-item downloads
  if (msg.type === "EXPORT_IMAGES_LIST" && msg.docId) {
    (async () => {
      try {
        const url = `https://docs.google.com/document/d/${msg.docId}/export?format=zip`;
        const res = await fetch(url, { credentials: "include" });
        if (!res.ok) throw new Error(`Export failed: ${res.status}`);
        const zipBlob = await res.blob();

        const zip = await JSZip.loadAsync(zipBlob);
        const names = Object.keys(zip.files)
          .filter((n) => /(^|\/)images\/.+\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(n));

        const items = [];
        let idx = 1;
        for (const name of names) {
          const file = zip.files[name];
          const ext = (name.split('.').pop() || 'png').toLowerCase();
          const mime = EXT_MIME[ext] || "application/octet-stream";
          const base64 = await file.async("base64");
          const dataUrl = `data:${mime};base64,${base64}`;
          items.push({
            id: `exp-${idx}`,
            filename: `doc-image-${String(idx++).padStart(2, "0")}.${ext}`,
            dataUrl
          });
        }

        sendResponse({ ok: true, items });
      } catch (e) {
        sendResponse({ ok: false, error: String(e) });
      }
    })();
    return true;
  }

  return false;
});
