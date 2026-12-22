// Reusable FileDropzone Component: floating gradient cloud, drag-and-drop, progress bar & chip
window.UI = window.UI || {};

window.UI.FileDropzone = function ({
  id = "ui-dropzone",
  accept = "application/pdf,.pdf,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg,.webp,.txt",
  label = "Drag & drop your file here",
  hint = "PDF, DOCX, PPTX, Images or TXT up to 20 MB",
  currentFileName = "",
  currentFileSize = "",
  onFileSelected = null,
  onRemove = null
} = {}) {
  const html = `
    <div id="${id}-wrap" class="stack-2">
      <label for="${id}-input" id="${id}-zone" class="ui-dropzone" style="display:block;">
        <input id="${id}-input" type="file" accept="${accept}" class="sr-only" />
        <div class="flex flex-col items-center gap-2.5">
          <svg width="56" height="44" viewBox="0 0 110 84" fill="none" aria-hidden="true" style="filter:drop-shadow(0 8px 14px rgba(59,91,255,0.28));">
            <defs>
              <linearGradient id="${id}-cgrad" x1="15" y1="8" x2="95" y2="76" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stop-color="#3B82F6"/>
                <stop offset="100%" stop-color="#4F46E5"/>
              </linearGradient>
            </defs>
            <path d="M84.5 34.5C82.4 20.4 70.3 9.5 55.6 9.5C43.8 9.5 33.7 16.5 29.2 26.6C16.8 27.6 7 38 7 50.7C7 64 17.8 74.8 31.1 74.8H81.6C92.8 74.8 102 65.6 102 54.4C102 44.1 94.3 35.6 84.5 34.5Z" fill="url(#${id}-cgrad)"/>
            <path d="M54.5 60V35M54.5 35L44.5 45M54.5 35L64.5 45" stroke="#FFFFFF" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          <div class="stack-1 items-center">
            <div class="text-sm font-bold">${label}</div>
            <div class="text-xs text-muted">${hint}</div>
          </div>
          <span class="ui-btn ui-btn-secondary ui-btn-sm mt-1" style="pointer-events:none;">
            ${window.UI.icon("paperclip", { size: 14 })}
            <span>Browse File</span>
          </span>
        </div>
      </label>

      <div id="${id}-progress-wrap" class="hidden stack-1">
        <div class="flex justify-between text-xs text-muted">
          <span>Preparing file...</span>
          <span id="${id}-progress-pct">0%</span>
        </div>
        <div class="progress-track">
          <div id="${id}-progress-bar" class="progress-fill" style="width:0%;"></div>
        </div>
      </div>

      <div id="${id}-chip" class="${currentFileName ? "flex" : "hidden"} items-center justify-between gap-3 px-3 py-2.5 rounded-xl bg-subtle" style="border:1px solid var(--border-color);">
        <div class="flex items-center gap-2.5 min-w-0">
          <span class="inline-flex animate-check" style="color:var(--color-success-text);">${window.UI.icon("check-circle-2", { size: 18 })}</span>
          <div class="min-w-0">
            <div id="${id}-chip-name" class="text-sm font-semibold truncate">${currentFileName}</div>
            <div id="${id}-chip-size" class="text-xs text-muted">${currentFileSize}</div>
          </div>
        </div>
        <button type="button" id="${id}-remove" class="ui-btn ui-btn-ghost ui-btn-sm ui-btn-icon" aria-label="Remove file">
          ${window.UI.icon("x", { size: 15 })}
        </button>
      </div>
    </div>
  `;

  function formatSize(bytes) {
    if (!bytes) return "Attached file";
    return bytes < 1024 * 1024
      ? `${Math.max(1, Math.round(bytes / 1024))} KB`
      : `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  let applyFileFn = null;

  function bind(rootEl = document) {
    const zone = rootEl.querySelector(`#${id}-zone`);
    const input = rootEl.querySelector(`#${id}-input`);
    const progressWrap = rootEl.querySelector(`#${id}-progress-wrap`);
    const progressBar = rootEl.querySelector(`#${id}-progress-bar`);
    const progressPct = rootEl.querySelector(`#${id}-progress-pct`);
    const chip = rootEl.querySelector(`#${id}-chip`);
    const chipName = rootEl.querySelector(`#${id}-chip-name`);
    const chipSize = rootEl.querySelector(`#${id}-chip-size`);
    const removeBtn = rootEl.querySelector(`#${id}-remove`);
    if (!zone || !input) return;

    function showChip(file) {
      progressWrap.classList.add("hidden");
      chip.classList.remove("hidden");
      chip.classList.add("flex");
      chipName.textContent = file.name;
      chipSize.textContent = formatSize(file.size);
      if (typeof onFileSelected === "function") onFileSelected(file);
    }

    function processFile(file, instant = false) {
      if (!file) return;
      if (instant) {
        showChip(file);
        return;
      }
      progressWrap.classList.remove("hidden");
      progressBar.style.width = "45%";
      progressPct.textContent = "45%";
      setTimeout(() => {
        progressBar.style.width = "100%";
        progressPct.textContent = "100%";
        setTimeout(() => showChip(file), 90);
      }, 90);
    }

    applyFileFn = (file) => processFile(file, true);

    input.addEventListener("change", () => processFile(input.files?.[0]));
    zone.addEventListener("dragover", (e) => {
      e.preventDefault();
      zone.classList.add("is-dragover");
    });
    zone.addEventListener("dragleave", () => zone.classList.remove("is-dragover"));
    zone.addEventListener("drop", (e) => {
      e.preventDefault();
      zone.classList.remove("is-dragover");
      const file = e.dataTransfer?.files?.[0];
      if (file) processFile(file);
    });

    removeBtn?.addEventListener("click", () => {
      input.value = "";
      chip.classList.add("hidden");
      chip.classList.remove("flex");
      if (typeof onRemove === "function") onRemove();
    });
  }

  return {
    html,
    bind,
    setFile: (file) => {
      if (applyFileFn && file) applyFileFn(file);
    }
  };
};
