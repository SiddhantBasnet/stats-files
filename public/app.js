const config = window.STATS_CONFIG;
const setSelect = document.querySelector("#set-select");
const fileInput = document.querySelector("#file-input");
const uploadButton = document.querySelector("#upload-button");
const selectedFilesList = document.querySelector("#selected-files");
const refreshButton = document.querySelector("#refresh-button");
const downloadButton = document.querySelector("#download-button");
const downloadAllButton = document.querySelector("#download-all-button");
const fileList = document.querySelector("#file-list");
const status = document.querySelector("#upload-status");
let currentFiles = [];
let clickTimer;

const configured = Boolean(config.supabaseUrl && config.supabaseAnonKey);
const headers = () => ({
  apikey: config.supabaseAnonKey,
  Authorization: `Bearer ${config.supabaseAnonKey}`
});

function originalName(storedName) {
  return storedName.replace(/^\d+-[0-9a-f-]+-/, "");
}

function safeName(name) {
  return name.replace(/[^a-zA-Z0-9_.',!&$@=;+?() -]/g, "_");
}

function bytes(value = 0) {
  if (value < 1024) return `${value} B`;
  if (value < 1024 ** 2) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / 1024 ** 2).toFixed(1)} MB`;
}

function renderSelectedFiles() {
  const files = [...fileInput.files];
  selectedFilesList.innerHTML = files.map(file =>
    `<div class="selected-file">${file.name.replaceAll("&", "&amp;").replaceAll("<", "&lt;")} (${bytes(file.size)})</div>`
  ).join("");
}

function objectUrl(file) {
  const path = `${setSelect.value}/${file.name}`.split("/").map(encodeURIComponent).join("/");
  return `${config.supabaseUrl}/storage/v1/object/public/${config.bucket}/${path}`;
}

function renderFiles() {
  if (!currentFiles.length) {
    fileList.innerHTML = '<div class="empty">No files have been uploaded to this set.</div>';
    return;
  }
  fileList.innerHTML = currentFiles.map((file, index) => `
    <label class="file-row">
      <input type="checkbox" data-index="${index}">
      <span class="file-name">${originalName(file.name).replaceAll("&", "&amp;").replaceAll("<", "&lt;")}</span>
      <span class="file-size">${bytes(file.metadata?.size)}</span>
    </label>
  `).join("");
}

async function listFiles() {
  if (!configured) return;
  fileList.innerHTML = '<div class="empty">Loading files…</div>';
  const response = await fetch(`${config.supabaseUrl}/storage/v1/object/list/${config.bucket}`, {
    method: "POST",
    headers: { ...headers(), "Content-Type": "application/json" },
    body: JSON.stringify({ prefix: setSelect.value, limit: 1000, sortBy: { column: "created_at", order: "desc" } })
  });
  if (!response.ok) throw new Error("Could not load this set.");
  currentFiles = (await response.json()).filter(file => file.id);
  renderFiles();
}

async function uploadFiles() {
  const files = [...fileInput.files];
  if (!files.length) return void (status.textContent = "Choose at least one file.");
  if (files.some(file => file.size > 50 * 1024 * 1024)) return void (status.textContent = "Each file must be 50 MB or smaller.");
  uploadButton.disabled = true;
  try {
    for (let index = 0; index < files.length; index++) {
      const file = files[index];
      status.textContent = `Uploading ${index + 1} of ${files.length}: ${file.name}`;
      const storedName = `${Date.now()}-${crypto.randomUUID()}-${safeName(file.name)}`;
      const path = `${setSelect.value}/${storedName}`.split("/").map(encodeURIComponent).join("/");
      const response = await fetch(`${config.supabaseUrl}/storage/v1/object/${config.bucket}/${path}`, {
        method: "POST",
        headers: { ...headers(), "Content-Type": file.type || "application/octet-stream", "x-upsert": "false" },
        body: file
      });
      if (!response.ok) throw new Error(`Upload failed for ${file.name}.`);
    }
    fileInput.value = "";
    renderSelectedFiles();
    status.textContent = `${files.length} file${files.length === 1 ? "" : "s"} uploaded successfully.`;
    await listFiles();
  } catch (error) {
    status.textContent = error.message;
  } finally {
    uploadButton.disabled = false;
  }
}

function selectedFiles() {
  return [...fileList.querySelectorAll("input:checked")].map(input => currentFiles[Number(input.dataset.index)]);
}

async function downloadZip(files) {
  if (!files.length) return void (status.textContent = "Select at least one file.");
  status.textContent = `Preparing ${files.length} file${files.length === 1 ? "" : "s"}…`;
  const zip = new JSZip();
  for (const file of files) {
    const response = await fetch(objectUrl(file));
    if (!response.ok) throw new Error(`Could not download ${originalName(file.name)}.`);
    zip.file(originalName(file.name), await response.blob());
  }
  const blob = await zip.generateAsync({ type: "blob" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `${setSelect.value}.zip`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  status.textContent = "Download ready.";
}

async function runDownload(files) {
  try { await downloadZip(files); } catch (error) { status.textContent = error.message; }
}

setSelect.addEventListener("change", () => listFiles().catch(error => status.textContent = error.message));
fileInput.addEventListener("change", renderSelectedFiles);
refreshButton.addEventListener("click", () => listFiles().catch(error => status.textContent = error.message));
uploadButton.addEventListener("click", uploadFiles);
downloadButton.addEventListener("click", () => {
  clearTimeout(clickTimer);
  clickTimer = setTimeout(() => runDownload(selectedFiles()), 250);
});
downloadButton.addEventListener("dblclick", () => {
  clearTimeout(clickTimer);
  runDownload(currentFiles);
});
downloadAllButton.addEventListener("click", () => runDownload(currentFiles));

window.addEventListener("load", () => {
  setTimeout(() => document.querySelector("#notes-download").click(), 700);
  if (!configured) {
    [setSelect, fileInput, uploadButton, refreshButton, downloadButton, downloadAllButton].forEach(element => element.disabled = true);
    fileList.innerHTML = '<div class="empty">Cloud file exchange is being connected.</div>';
    return;
  }
  listFiles().catch(error => status.textContent = error.message);
});
