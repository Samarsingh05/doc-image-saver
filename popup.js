const qs = (s) => document.querySelector(s);
const grid = qs("#grid");
const statusEl = qs("#status");
const empty = qs("#empty");
const toast = qs("#toast");

let items = [];
let state = {};

const activeTab = () =>
  new Promise((res) =>
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => res(tabs[0]))
  );

const toastMsg = (t) => {
  toast.textContent = t;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 1400);
};

const setBusy = (b) => {
  qs("#downloadSplit").disabled = b || !items.length;
  qs("#downloadExact").disabled = b === true;
};

const getDocIdFromUrl = (url) => {
  const m = (url || "").match(/\/document\/d\/([a-zA-Z0-9-_]+)/);
  return m ? m[1] : null;
};

const render = () => {
  grid.innerHTML = "";
  if (!items.length) {
    empty.classList.add("show");
    statusEl.textContent = "No images";
    setBusy(false);
    return;
  }
  empty.classList.remove("show");
  statusEl.textContent = `${items.length} images`;
  setBusy(false);

  items.forEach((it) => {
    const card = document.createElement("div");
    card.className = "card";

    const img = document.createElement("img");
    img.className = "thumb";
    img.src = it.dataUrl;

    const meta = document.createElement("div");
    meta.className = "meta";
    meta.textContent = it.filename;

    const row = document.createElement("div");
    row.className = "row";

    const b1 = document.createElement("button");
    b1.className = "small";
    b1.textContent = "Download";
    b1.onclick = () => downloadItems([it]);

    row.appendChild(b1);
    card.appendChild(img);
    card.appendChild(meta);
    card.appendChild(row);
    grid.appendChild(card);
  });
};


const loadImagesFromExport = async () => {
  setBusy(true);
  statusEl.textContent = "Loading…";
  const tab = await activeTab();
  const docId = getDocIdFromUrl(tab?.url);
  if (!docId) {
    items = [];
    render();
    toastMsg("Open a Google Doc");
    return;
  }
  const res = await chrome.runtime.sendMessage({ type: "EXPORT_IMAGES_LIST", docId }).catch(() => null);
  if (!res || !res.ok) {
    items = [];
    render();
    toastMsg("Failed to extract images");
    return;
  }
  items = res.items || [];
  state = {};
  render();
  toastMsg("Images ready");
};

const downloadItems = async (list) => {
  if (!list.length) return;
  setBusy(true);
  const payload = list.map((it) => ({ id: it.id, dataUrl: it.dataUrl, filename: it.filename }));
  await chrome.runtime.sendMessage({ type: "DISPATCH_DOWNLOADS", items: payload });
  setBusy(false);
};

qs("#downloadSplit").onclick = () => downloadItems(items);
qs("#downloadExact").onclick = async () => {
  const tab = await activeTab();
  const docId = getDocIdFromUrl(tab?.url);
  if (!docId) { toastMsg("Not a Google Doc"); return; }
  setBusy(true);
  await chrome.runtime.sendMessage({
    type: "DIRECT_DOWNLOAD_URL",
    url: `https://docs.google.com/document/d/${docId}/export?format=zip`,
    filename: `doc-images-${docId}.zip`
  });
  setBusy(false);
  toastMsg("Downloading ZIP…");
};

// Auto-load on popup open
loadImagesFromExport();
