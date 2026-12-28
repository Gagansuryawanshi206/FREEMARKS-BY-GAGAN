(() => {
  const KEYS = {
    ASSIGNMENTS: "lnct_cy3_assignments_v1",
    SUBMITTED: "lnct_cy3_submitted_v1",
    THEME: "freemarks_theme_v1",
    USER: "lnct_cy3_user_v2",
    PRACTICALS: "lnct_cy3_practicals_v1",
    SUBMISSIONS_LOG: "lnct_cy3_submissions_log_v1",
    SHARED_SUBMISSIONS: "lnct_cy3_shared_submissions_v1",
    HELPFUL_IDS: "lnct_cy3_helpful_ids_v1",
    BOOKMARK_IDS: "lnct_cy3_bookmark_ids_v1",
    DOWNLOAD_COUNT: "lnct_cy3_download_count_v1",
    SIDEBAR_COLLAPSED: "lnct_cy3_sidebar_collapsed_v1",
    LOGGED_OUT: "lnct_cy3_logged_out_v1",
    SITE_CONFIG: "freemarks_site_config_v2",
    SUBJECTS: "lnct_cy3_subjects_v1",
    EXAMS: "lnct_cy3_exams_v1",
    UPLOAD_PERMS: "lnct_cy3_upload_perms_v1",
    GH_SYNC: "freemarks_gh_sync_v1",
    DATA_VERSION: "freemarks_data_version_v1"
  };

  const IDB_NAME = "lnct_cy3_pdfs_db";
  const IDB_STORE = "pdfs";
  const ADMIN_PASSWORD = "112006";

  const AVATAR_PALETTES = [
    { bg: "rgba(37, 99, 235, 0.12)", text: "#1D4ED8" },
    { bg: "rgba(5, 150, 105, 0.12)", text: "#047857" },
    { bg: "rgba(79, 70, 229, 0.12)", text: "#4338CA" },
    { bg: "rgba(217, 119, 6, 0.12)", text: "#B45309" },
    { bg: "rgba(225, 29, 72, 0.11)", text: "#BE123C" },
    { bg: "rgba(2, 132, 199, 0.12)", text: "#0369A1" }
  ];

  const CATEGORY_META = {
    solved:    { label: "Solved Assignment", short: "Solved", tone: "success" },
    notes:     { label: "Notes & Summary",   short: "Notes",  tone: "primary" },
    practical: { label: "Practical Lab",     short: "Lab",    tone: "info" },
    paper:     { label: "Question Paper",    short: "Paper",  tone: "neutral" }
  };

  const state = {
    user: null, // { name, rollNo, role: "student" | "cr", guest?: boolean }
    route: "home", // home | feed | assignments | detail | practicals | cr | admin | profile
    detailAssignmentId: null,
    siteConfig: {},
    uploadPerms: {},
    adminTab: "branding",
    subjects: [],
    assignments: [],
    sharedSubmissions: [],
    helpfulIds: new Set(),
    bookmarkIds: new Set(),
    downloadCount: 0,
    homeFilter: "all", // all | recent
    homeSubject: "ALL",
    homeSem: "ALL",
    homeSort: "latest", // latest | helpful | title | sem-asc | sem-desc
    submittedIds: new Set(),
    submissionsLog: {},
    practicals: [],
    practicalSubject: "ALL",
    practicalSem: "ALL",
    practicalSort: "default", // default | sem-asc | sem-desc
    practicalStatus: "all",
    exams: [],
    calendarMonth: (() => {
      const now = new Date();
      return new Date(now.getFullYear(), now.getMonth(), 1);
    })(),
    // Assignments filter
    filterStatus: "all",
    filterSubject: "ALL",
    filterSem: "ALL",
    filterSort: "dueDate", // dueDate | sem-asc | sem-desc
    searchQuery: "",
    // Class Feed filter
    feedCategory: "all", // all | solved | notes | practical | paper | saved | mine
    feedSubject: "ALL",
    feedSem: "ALL",
    feedSort: "newest", // newest | helpful | title | sem-asc | sem-desc
    feedView: "grid", // grid | list
    feedSearch: "",
    // CR dashboard
    crTab: "assignments", // assignments | practicals | uploads
    crSortKey: "dueDate",
    crSortDir: "asc",
    crPracSortKey: "subjectCode",
    crPracSortDir: "asc",
    themePref: "dark",
    sidebarCollapsed: false,
    activeObjectUrls: []
  };

  // ---------- IndexedDB for Uploaded Files ----------
  function openPdfDb() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) return reject(new Error("IndexedDB unavailable"));
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(IDB_STORE)) {
          req.result.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function savePdfBlob(key, file) {
    const db = await openPdfDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).put(file, key);
      tx.oncomplete = () => resolve(key);
      tx.onerror = () => reject(tx.error);
    });
  }

  async function getPdfBlob(key) {
    const db = await openPdfDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  async function deletePdfBlob(key) {
    if (!key) return;
    try {
      const db = await openPdfDb();
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).delete(key);
    } catch (_) {}
  }

  // ---------- Theme Management ----------
  function applyTheme(pref) {
    state.themePref = pref;
    localStorage.setItem(KEYS.THEME, pref);
    const systemDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    const resolved = pref === "system" ? (systemDark ? "dark" : "light") : pref;
    document.documentElement.setAttribute("data-theme", resolved);
    updateTopThemeIcon(resolved);
  }

  function updateTopThemeIcon(resolvedTheme) {
    const iconHtml = window.UI.icon(resolvedTheme === "dark" ? "sun" : "moon", { size: 17 });
    const el = document.getElementById("topThemeIcon");
    if (el) el.innerHTML = iconHtml;
    const loginIcon = document.getElementById("loginThemeIcon");
    if (loginIcon) loginIcon.innerHTML = iconHtml;
  }

  // ---------- State Persistence ----------
  function defaultSiteConfig() {
    const meta = window.LNCT_DATA?.meta || {};
    return {
      title: "FreeMarks",
      author: "by Gagan.S",
      headline: "",
      tagline: "Share • Learn • Excel",
      college: meta.college || "",
      branchLine: meta.branch || "",
      classCode: meta.classCode || "FM-CLASS",
      primaryColor: "#3B5BFF",
      showPracticals: true,
      showExams: true
    };
  }

  function loadState() {
    try {
      const rawUser = localStorage.getItem(KEYS.USER);
      const explicitlyOut = localStorage.getItem(KEYS.LOGGED_OUT) === "true";
      state.user = !explicitlyOut && rawUser ? JSON.parse(rawUser) : null;
    } catch (_) {
      state.user = null;
    }

    // Require sign-in when no saved user session exists
    try {
      const rawAsg = localStorage.getItem(KEYS.ASSIGNMENTS);
      state.assignments = rawAsg ? JSON.parse(rawAsg) : structuredClone(window.LNCT_DATA.assignments || []);
    } catch (_) {
      state.assignments = structuredClone(window.LNCT_DATA.assignments || []);
    }

    try {
      const rawShared = localStorage.getItem(KEYS.SHARED_SUBMISSIONS);
      state.sharedSubmissions = rawShared ? JSON.parse(rawShared) : structuredClone(window.LNCT_DATA.sharedSubmissions || []);
    } catch (_) {
      state.sharedSubmissions = structuredClone(window.LNCT_DATA.sharedSubmissions || []);
    }

    try {
      const rawHelpful = localStorage.getItem(KEYS.HELPFUL_IDS);
      state.helpfulIds = new Set(rawHelpful ? JSON.parse(rawHelpful) : []);
    } catch (_) {
      state.helpfulIds = new Set();
    }

    try {
      const rawBookmarks = localStorage.getItem(KEYS.BOOKMARK_IDS);
      state.bookmarkIds = new Set(rawBookmarks ? JSON.parse(rawBookmarks) : []);
    } catch (_) {
      state.bookmarkIds = new Set();
    }

    try {
      state.downloadCount = Number(localStorage.getItem(KEYS.DOWNLOAD_COUNT) || "0") || 0;
    } catch (_) {
      state.downloadCount = 0;
    }

    try {
      const rawSub = localStorage.getItem(KEYS.SUBMITTED);
      state.submittedIds = new Set(rawSub ? JSON.parse(rawSub) : []);
    } catch (_) {
      state.submittedIds = new Set();
    }

    try {
      const rawLog = localStorage.getItem(KEYS.SUBMISSIONS_LOG);
      state.submissionsLog = rawLog ? JSON.parse(rawLog) : {};
    } catch (_) {
      state.submissionsLog = {};
    }

    try {
      const rawPrac = localStorage.getItem(KEYS.PRACTICALS);
      state.practicals = rawPrac ? JSON.parse(rawPrac) : structuredClone(window.LNCT_DATA.practicals || []);
    } catch (_) {
      state.practicals = structuredClone(window.LNCT_DATA.practicals || []);
    }

    try {
      const rawCfg = localStorage.getItem(KEYS.SITE_CONFIG);
      state.siteConfig = rawCfg ? { ...defaultSiteConfig(), ...JSON.parse(rawCfg) } : defaultSiteConfig();
    } catch (_) {
      state.siteConfig = defaultSiteConfig();
    }

    try {
      const rawSubj = localStorage.getItem(KEYS.SUBJECTS);
      state.subjects = rawSubj ? JSON.parse(rawSubj) : structuredClone(window.LNCT_DATA.subjects || []);
    } catch (_) {
      state.subjects = structuredClone(window.LNCT_DATA.subjects || []);
    }

    try {
      const rawEx = localStorage.getItem(KEYS.EXAMS);
      state.exams = rawEx ? JSON.parse(rawEx) : structuredClone(window.LNCT_DATA.exams || []);
    } catch (_) {
      state.exams = structuredClone(window.LNCT_DATA.exams || []);
    }

    try {
      const rawPerms = localStorage.getItem(KEYS.UPLOAD_PERMS);
      state.uploadPerms = rawPerms ? { ...defaultUploadPerms(), ...JSON.parse(rawPerms) } : defaultUploadPerms();
    } catch (_) {
      state.uploadPerms = defaultUploadPerms();
    }

    state.sidebarCollapsed = localStorage.getItem(KEYS.SIDEBAR_COLLAPSED) === "true";
    const savedTheme = localStorage.getItem(KEYS.THEME) || "dark";
    applyTheme(savedTheme);

    const bundledVer = window.LNCT_DATA?.dataVersion || "";
    if (bundledVer && localStorage.getItem(KEYS.DATA_VERSION) !== bundledVer) {
      applyRemoteDataSnapshot(window.LNCT_DATA, { skipRender: true });
    }
    applySiteConfigToDom();
  }

  function saveAssignments() { localStorage.setItem(KEYS.ASSIGNMENTS, JSON.stringify(state.assignments)); }
  function saveSharedSubmissions() { localStorage.setItem(KEYS.SHARED_SUBMISSIONS, JSON.stringify(state.sharedSubmissions)); }
  function saveHelpful() { localStorage.setItem(KEYS.HELPFUL_IDS, JSON.stringify([...state.helpfulIds])); }
  function saveBookmarks() { localStorage.setItem(KEYS.BOOKMARK_IDS, JSON.stringify([...state.bookmarkIds])); }
  function recordDownload() {
    state.downloadCount += 1;
    localStorage.setItem(KEYS.DOWNLOAD_COUNT, String(state.downloadCount));
  }
  function saveSubmitted() { localStorage.setItem(KEYS.SUBMITTED, JSON.stringify([...state.submittedIds])); }
  function saveSubmissionsLog() { localStorage.setItem(KEYS.SUBMISSIONS_LOG, JSON.stringify(state.submissionsLog)); }
  function savePracticals() { localStorage.setItem(KEYS.PRACTICALS, JSON.stringify(state.practicals)); }
  function saveSubjects() { localStorage.setItem(KEYS.SUBJECTS, JSON.stringify(state.subjects)); }
  function saveExams() { localStorage.setItem(KEYS.EXAMS, JSON.stringify(state.exams)); }
  function defaultUploadPerms() {
    return {
      allowStudents: true,
      allowPracticalUpload: true,
      blockedUsers: []
    };
  }
  function saveUploadPerms() {
    localStorage.setItem(KEYS.UPLOAD_PERMS, JSON.stringify(state.uploadPerms));
  }
  function normalizeUserKey(val) {
    return String(val || "").trim().toLowerCase();
  }
  function isUserBlocked(name = "", rollNo = "") {
    const blocked = (state.uploadPerms.blockedUsers || []).map(normalizeUserKey).filter(Boolean);
    if (!blocked.length) return false;
    const n = normalizeUserKey(name);
    const r = normalizeUserKey(rollNo);
    return (n && blocked.includes(n)) || (r && blocked.includes(r));
  }
  function canCurrentUserUpload(kind = "assignment") {
    if (isCR()) return { allowed: true, reason: "" };
    const p = state.uploadPerms || defaultUploadPerms();
    if (!p.allowStudents) {
      return { allowed: false, reason: "Student uploads are currently paused by CR / Admin." };
    }
    if (kind === "practical" && !p.allowPracticalUpload) {
      return { allowed: false, reason: "Practical PDF uploads are restricted to CR / Admin." };
    }
    if (isUserBlocked(state.user?.name, state.user?.rollNo)) {
      return { allowed: false, reason: "Your upload access has been restricted by CR / Admin." };
    }
    return { allowed: true, reason: "" };
  }

  function saveSiteConfig() {
    localStorage.setItem(KEYS.SITE_CONFIG, JSON.stringify(state.siteConfig));
    applySiteConfigToDom();
  }

  function applySiteConfigToDom() {
    const c = state.siteConfig;
    if (!c) return;
    const titleText = c.title || "FreeMarks";
    const authorText = c.author || "by Gagan.S";
    const taglineText = c.tagline || "Share • Learn • Excel";
    document.title = `${titleText} ${authorText} — ${taglineText}`;
    if (c.primaryColor) {
      document.documentElement.style.setProperty("--color-primary", c.primaryColor);
      document.documentElement.style.setProperty("--color-primary-hover", c.primaryColor);
    }
    const brandHtml = `<span class="brand-name-bold">${esc(titleText)}</span>${authorText ? ` <span class="brand-author-inline">${esc(authorText)}</span>` : ""}`;
    ["loginBrandTitle", "sidebarBrandTitle", "topbarBrandTitle"].forEach((id) => {
      const node = document.getElementById(id);
      if (node) node.innerHTML = brandHtml;
    });
    const map = {
      loginBrandTagline: taglineText,
      sidebarBrandAuthor: taglineText,
      topbarBrandAuthor: taglineText
    };
    Object.entries(map).forEach(([id, val]) => {
      const node = document.getElementById(id);
      if (node && val !== undefined) node.textContent = val;
    });
  }

  // ---------- Helpers ----------
  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getSubject(code) {
    return state.subjects.find((s) => s.code === code) || {
      code,
      name: code,
      shortName: code,
      credits: 4,
      units: []
    };
  }

  const SEMESTERS = ["1", "2", "3", "4", "5", "6", "7", "8"];

  function getSubjectSemester(code) {
    const subj = getSubject(code);
    if (subj?.semester) return String(subj.semester).replace(/\D+/g, "") || "3";
    const m = String(code || "").match(/(\d)/);
    const d = m ? Number(m[1]) : 3;
    return d >= 1 && d <= 8 ? String(d) : "3";
  }

  function getItemSemester(item) {
    if (item?.semester) return String(item.semester).replace(/\D+/g, "") || "3";
    return getSubjectSemester(item?.subjectCode);
  }

  function semesterOptionsHtml(selected = "ALL", allLabel = "All Semesters") {
    return [
      `<option value="ALL" ${selected === "ALL" ? "selected" : ""}>${esc(allLabel)}</option>`,
      ...SEMESTERS.map((n) => `<option value="${n}" ${String(selected) === n ? "selected" : ""}>Sem ${n}</option>`)
    ].join("");
  }

  function subjectChipHtml(code, useLabel = false) {
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    const t = window.LNCT_THEME.subjects[code];
    const subj = getSubject(code);
    const bg = t ? (isDark ? (t.chipDarkBg || "rgba(99,102,241,0.22)") : t.chipBg) : "var(--color-primary-soft)";
    const text = t ? (isDark ? (t.chipDarkText || "#C7D2FE") : t.chipText) : "var(--color-primary)";
    const label = useLabel ? (t?.label || subj.shortName || code) : code;
    return window.UI.Badge({ label: esc(label), style: `background:${bg};color:${text};` });
  }

  function avatarColors(name) {
    const str = String(name || "S");
    let hash = 0;
    for (let i = 0; i < str.length; i++) hash = (hash * 31 + str.charCodeAt(i)) % 997;
    return AVATAR_PALETTES[hash % AVATAR_PALETTES.length];
  }

  function getInitials(name) {
    return (name || "ST")
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || "")
      .join("") || "ST";
  }

  function renderAvatar(name, large = false) {
    const palette = avatarColors(name);
    return `<span class="avatar-chip ${large ? "avatar-lg" : ""}" style="background:${palette.bg};color:${palette.text};">${esc(getInitials(name))}</span>`;
  }

  function detectFileType(name = "", url = "") {
    const lower = `${name} ${url}`.toLowerCase();
    if (/\.pdf(\?|$|\s)/.test(lower)) return "pdf";
    if (/\.(png|jpe?g|webp|gif)(\?|$|\s)/.test(lower)) return "img";
    if (/\.(docx?|pptx?|xlsx?)(\?|$|\s)/.test(lower)) return "doc";
    if (/\.(txt|md|c|cpp|py|js|java|html|css)(\?|$|\s)/.test(lower)) return "txt";
    if (url.includes("drive.google.com")) return "drive";
    return url ? "link" : "pdf";
  }

  function fileTypeBadgeHtml(type) {
    const map = {
      pdf:   { cls: "file-type-pdf", text: "PDF" },
      img:   { cls: "file-type-img", text: "IMG" },
      doc:   { cls: "file-type-doc", text: "DOC" },
      txt:   { cls: "",              text: "TXT" },
      drive: { cls: "file-type-doc", text: "DRIVE" },
      link:  { cls: "",              text: "LINK" }
    };
    const info = map[type] || map.pdf;
    return `<span class="file-type-chip ${info.cls}">${info.text}</span>`;
  }

  function formatFileSize(bytes) {
    if (!bytes) return "";
    return bytes < 1024 * 1024
      ? `${Math.max(1, Math.round(bytes / 1024))} KB`
      : `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  function formatRelativeTime(iso) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    const diffMs = Date.now() - d.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 1) return "Just now";
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    const diffDay = Math.floor(diffHr / 24);
    if (diffDay === 1) return "Yesterday";
    if (diffDay < 7) return `${diffDay}d ago`;
    return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
  }

  function formatDate(iso) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  function getGreeting() {
    const hr = new Date().getHours();
    if (hr < 12) return "Good morning";
    if (hr < 17) return "Good afternoon";
    return "Good evening";
  }

  function isCR() {
    return state.user?.role === "cr";
  }

  function currentUserName() {
    return state.user?.name || "Student";
  }

  function isMyUpload(sub) {
    if (!state.user) return false;
    return sub.ownerId === "me" || (sub.uploaderName && sub.uploaderName.toLowerCase() === state.user.name.toLowerCase() && sub.rollNo && state.user.rollNo && sub.rollNo === state.user.rollNo);
  }

  function visibleSharedSubmissions() {
    const activeAsgIds = new Set(state.assignments.map((a) => a.id));
    const hasOfficialAssignments = activeAsgIds.size > 0;
    return state.sharedSubmissions.filter((sub) => {
      if (sub.assignmentId && !activeAsgIds.has(sub.assignmentId)) return false;
      if (!hasOfficialAssignments && sub.ownerId !== "me") return false;
      return sub.visibility !== "private" || isMyUpload(sub) || isCR();
    });
  }

  function upsertCrFeedEntry({ sourceId, subjectCode, assignmentId = "", category = "paper", title, description = "", file = null, fileUrl = "", fileName = "", fileBlobKey = null }) {
    const feedId = `cr-${sourceId}`;
    const cleanUrl = String(fileUrl || "").trim();
    const hasResource = Boolean(file || fileBlobKey || cleanUrl);
    const existing = state.sharedSubmissions.find((s) => s.id === feedId);

    if (!hasResource) {
      if (existing) {
        state.sharedSubmissions = state.sharedSubmissions.filter((s) => s.id !== feedId);
        saveSharedSubmissions();
      }
      return;
    }

    const resolvedName = file?.name || fileName || existing?.fileName || cleanUrl.split("/").pop()?.split("?")[0] || `${sourceId}.pdf`;
    const resolvedType = detectFileType(resolvedName, cleanUrl);
    const resolvedSize = file
      ? formatFileSize(file.size)
      : (cleanUrl ? (resolvedType === "drive" ? "Google Drive" : "PDF") : (existing?.fileSize || "PDF"));

    const entry = {
      id: feedId,
      ownerId: "me",
      subjectCode,
      semester: getSubjectSemester(subjectCode),
      assignmentId,
      category,
      title,
      description,
      uploaderName: existing?.uploaderName || currentUserName(),
      rollNo: existing?.rollNo || state.user?.rollNo || "Admin",
      uploadedAt: file ? new Date().toISOString() : (existing?.uploadedAt || new Date().toISOString()),
      fileName: resolvedName,
      fileType: resolvedType,
      fileSize: resolvedSize,
      fileUrl: file ? "" : cleanUrl,
      fileBlobKey: fileBlobKey || existing?.fileBlobKey || null,
      visibility: "public",
      helpfulCount: existing?.helpfulCount || 0,
      comments: existing?.comments || []
    };

    if (existing) {
      state.sharedSubmissions = state.sharedSubmissions.map((s) => (s.id === feedId ? entry : s));
    } else {
      state.sharedSubmissions.unshift(entry);
    }
    saveSharedSubmissions();
  }

  function getDueMeta(assignment) {
    const isCompleted = state.submittedIds.has(assignment.id);
    const now = new Date();
    const due = new Date(assignment.dueDate);
    const diffMs = due.getTime() - now.getTime();
    const diffHours = diffMs / (1000 * 60 * 60);
    const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

    if (isCompleted) {
      return { statusKey: "completed", urgency: "completed", tone: "success", label: "Submitted", countdown: "Completed", diffMs };
    }
    if (diffMs < 0) {
      const d = Math.max(1, Math.floor(Math.abs(diffMs) / (1000 * 60 * 60 * 24)));
      return { statusKey: "overdue", urgency: "overdue", tone: "danger", label: "Overdue", countdown: `${d}d overdue`, diffMs };
    }
    if (diffHours <= 72) {
      const hrs = Math.max(1, Math.floor(diffHours));
      const days = Math.floor(hrs / 24);
      const remHrs = hrs % 24;
      return { statusKey: "due-soon", urgency: "due-soon", tone: "warning", label: "Due soon", countdown: days > 0 ? `${days}d ${remHrs}h left` : `${hrs}h left`, diffMs };
    }
    return { statusKey: "upcoming", urgency: "upcoming", tone: "info", label: "Upcoming", countdown: `${diffDays}d left`, diffMs };
  }

  function revokeObjectUrls() {
    while (state.activeObjectUrls.length) {
      URL.revokeObjectURL(state.activeObjectUrls.pop());
    }
  }

  async function resolveResourceHref(item) {
    const blobKey = item.fileBlobKey || item.pdfBlobKey;
    const rawName = item.fileName || item.pdfName || "document.pdf";
    const rawUrl = (item.fileUrl || item.pdfUrl || "").trim();

    if (blobKey) {
      try {
        const blob = await getPdfBlob(blobKey);
        if (blob) {
          const url = URL.createObjectURL(blob);
          state.activeObjectUrls.push(url);
          return {
            viewUrl: url,
            downloadUrl: url,
            fileName: rawName,
            fileType: item.fileType || detectFileType(rawName, ""),
            blob,
            isDrive: false,
            isLocal: true
          };
        }
      } catch (_) {}
    }

    if (!rawUrl) return null;

    const driveMatch = rawUrl.match(/drive\.google\.com\/file\/d\/([^/]+)/);
    if (driveMatch) {
      const fileId = driveMatch[1];
      return {
        viewUrl: `https://drive.google.com/file/d/${fileId}/preview`,
        downloadUrl: `https://drive.google.com/uc?export=download&id=${fileId}`,
        fileName: rawName,
        fileType: "drive",
        isDrive: true,
        isLocal: false
      };
    }

    return {
      viewUrl: rawUrl,
      downloadUrl: rawUrl,
      fileName: rawName || rawUrl.split("/").pop() || "assignment.pdf",
      fileType: item.fileType || detectFileType(rawName, rawUrl),
      isDrive: false,
      isLocal: false
    };
  }

  function triggerDownload(url, fileName, openNewTab = false) {
    recordDownload();
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    if (openNewTab) a.target = "_blank";
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
    if (state.route === "home") renderHome();
  }

  // ---------- Navigation & Chrome (UniShare Navy Sidebar) ----------
  const NAV_PRIMARY = [
    { id: "home",        label: "Dashboard",          icon: "home" },
    { id: "assignments", label: "Assignments",        icon: "file-text" },
    { id: "practicals",  label: "Practicals",         icon: "flask-conical" },
    { id: "upload",      label: "Upload",             icon: "upload-cloud", action: "open-upload-modal" },
    { id: "feed",        label: "Browse Assignments", icon: "search" },
    { id: "downloads",   label: "My Downloads",       icon: "download",     action: "show-downloads" },
    { id: "bookmarks",   label: "Bookmarks",          icon: "bookmark",      action: "go-bookmarks" },
    { id: "pyq",         label: "PYQ",                icon: "external-link", href: "https://career-shiksha.com/previous-year-paper/" }
  ];

  const NAV_MANAGE = [
    { id: "cr",         label: "CR Console",  icon: "layout-dashboard",   adminOnly: true },
    { id: "admin",      label: "Site Editor", icon: "sliders-horizontal", adminOnly: true }
  ];

  function closeMobileSidebar() {
    document.getElementById("desktopSidebar")?.classList.remove("is-mobile-open");
    document.getElementById("mobileSidebarBackdrop")?.classList.add("hidden");
  }

  function openMobileSidebar() {
    document.getElementById("desktopSidebar")?.classList.add("is-mobile-open");
    document.getElementById("mobileSidebarBackdrop")?.classList.remove("hidden");
  }

  function navigate(route, detailId = null) {
    closeMobileSidebar();
    if ((route === "cr" || route === "admin") && !isCR()) {
      window.UI.Toast.error("Available in CR / Admin role only.");
      state.route = "home";
      renderCurrentScreen();
      return;
    }
    state.route = route;
    if (detailId !== null) state.detailAssignmentId = detailId;
    renderCurrentScreen();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function renderChrome() {
    const loginEl = document.getElementById("loginView");
    const shellEl = document.getElementById("appShell");
    const mobileNav = document.getElementById("mobileBottomNav");

    if (!state.user) {
      loginEl.classList.remove("hidden");
      shellEl.classList.add("hidden");
      mobileNav.classList.add("hidden");
      window.FreeMarksLoginBg?.syncVisibility();
      return;
    }

    loginEl.classList.add("hidden");
    window.FreeMarksLoginBg?.syncVisibility();
    shellEl.classList.remove("hidden");
    mobileNav.classList.remove("hidden");

    const sidebar = document.getElementById("desktopSidebar");
    sidebar.classList.toggle("is-collapsed", state.sidebarCollapsed);

    document.getElementById("topAvatarInitials").textContent = getInitials(state.user.name);
    document.getElementById("topProfileName").textContent = state.user.name;
    document.getElementById("collapseIconWrap").innerHTML = window.UI.icon("panel-left", { size: 17 });
    document.getElementById("topSearchIcon").innerHTML = window.UI.icon("search", { size: 16 });
    document.getElementById("topUploadIcon").innerHTML = window.UI.icon("upload", { size: 15 });
    const mobileMenuIcon = document.getElementById("mobileMenuIcon");
    if (mobileMenuIcon) mobileMenuIcon.innerHTML = window.UI.icon("menu", { size: 20 });
    const mobileSearchIcon = document.getElementById("mobileSearchIcon");
    if (mobileSearchIcon) mobileSearchIcon.innerHTML = window.UI.icon("search", { size: 18 });

    const bellIcon = document.getElementById("topBellIcon");
    if (bellIcon) bellIcon.innerHTML = window.UI.icon("bell", { size: 19 });
    const bellBadge = document.getElementById("topBellBadge");
    if (bellBadge) {
      const now = new Date();
      const soon = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
      const dueCount = state.assignments.filter((a) => !state.submittedIds.has(a.id) && new Date(a.dueDate) <= soon).length;
      bellBadge.textContent = dueCount > 9 ? "9+" : String(dueCount);
      bellBadge.classList.toggle("hidden", dueCount === 0);
    }

    const resolvedTheme = document.documentElement.getAttribute("data-theme") || "dark";
    updateTopThemeIcon(resolvedTheme);

    const renderNavBtn = (item) => {
      if (item.href) {
        return `
          <a href="${esc(item.href)}" target="_blank" rel="noopener noreferrer" data-external-nav="true" class="sidebar-nav-btn" title="${item.label}">
            ${window.UI.icon(item.icon, { size: 18 })}
            <span class="sidebar-label truncate">${item.label}</span>
          </a>
        `;
      }
      const active =
        (item.id === "bookmarks" && state.route === "feed" && state.feedCategory === "saved") ||
        (item.id !== "bookmarks" && (state.route === item.id || (state.route === "detail" && item.id === "assignments"))) &&
          !(item.id === "feed" && state.feedCategory === "saved");
      const attr = item.action ? `data-action="${item.action}"` : `data-nav="${item.id}"`;
      return `
        <button type="button" ${attr} class="sidebar-nav-btn ${active ? "is-active" : ""}" title="${item.label}">
          ${window.UI.icon(item.icon, { size: 18 })}
          <span class="sidebar-label truncate">${item.label}</span>
        </button>
      `;
    };

    const primaryItems = NAV_PRIMARY.filter((it) => {
      if (it.id === "practicals" && state.siteConfig.showPracticals === false) return false;
      return true;
    });

    const manageItems = NAV_MANAGE.filter((it) => !it.adminOnly || isCR());

    document.getElementById("sidebarNav").innerHTML = `
      <div class="stack-1">${primaryItems.map(renderNavBtn).join("")}</div>
      <div style="margin-top:8px;">
        <div class="sidebar-label sidebar-group-label">Manage</div>
        <div class="stack-1">
          ${manageItems.map(renderNavBtn).join("")}
          ${renderNavBtn({ id: "profile", label: "Profile", icon: "user" })}
          ${renderNavBtn({ id: "logout", label: "Logout", icon: "log-out", action: "logout-quick" })}
        </div>
      </div>
    `;

    // Mobile 5-tab Dock (Home | Tasks | (+) | Labs | Profile)
    const activeTab = (id) => state.route === id || (state.route === "detail" && id === "assignments");
    document.getElementById("mobileNavInner").innerHTML = `
      <button type="button" data-nav="home" class="mobile-tab ${activeTab("home") ? "is-active" : ""}">
        ${window.UI.icon("home", { size: 19 })}
        <span>Home</span>
      </button>
      <button type="button" data-nav="assignments" class="mobile-tab ${activeTab("assignments") ? "is-active" : ""}">
        ${window.UI.icon("file-text", { size: 19 })}
        <span>Tasks</span>
      </button>
      <button type="button" data-action="open-upload-modal" class="mobile-tab-upload" aria-label="Upload assignment">
        <span class="mobile-tab-upload-circle">${window.UI.icon("plus", { size: 22 })}</span>
      </button>
      <button type="button" data-nav="practicals" class="mobile-tab ${activeTab("practicals") ? "is-active" : ""}">
        ${window.UI.icon("flask-conical", { size: 19 })}
        <span>Labs</span>
      </button>
      <button type="button" data-nav="profile" class="mobile-tab ${activeTab("profile") ? "is-active" : ""}">
        ${window.UI.icon("user", { size: 19 })}
        <span>Profile</span>
      </button>
    `;

    const titleMap = {
      home: "Overview",
      feed: "Class Feed",
      assignments: "Assignments",
      detail: "Assignment Detail",
      practicals: "Practicals",
      cr: "CR Console",
      admin: "Site Editor",
      profile: "Profile & Settings"
    };
    document.getElementById("topBarTitle").textContent = titleMap[state.route] || state.siteConfig.title;
  }

  // ---------- Unified Submission Row Renderer (UniShare PDF List UI) ----------
  function renderSubmissionRow(sub, index = 0) {
    const isHelpful = state.helpfulIds.has(sub.id);
    const isSaved = state.bookmarkIds.has(sub.id);
    const helpfulCount = (sub.helpfulCount || 0) + (isHelpful ? 1 : 0);
    const canDelete = isMyUpload(sub) || isCR();
    const hasFile = Boolean(sub.fileBlobKey || sub.fileUrl);
    const d = new Date(sub.uploadedAt);
    const niceDate = Number.isNaN(d.getTime())
      ? formatRelativeTime(sub.uploadedAt)
      : d.toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric" });

    return `
      <div class="unishare-list-row animate-stagger" style="--stagger-i:${index};" title="${esc(sub.description || "")}">
        <div class="flex items-center gap-3.5 min-w-0 flex-1">
          ${fileTypeBadgeHtml(sub.fileType || detectFileType(sub.fileName, sub.fileUrl))}
          <div class="min-w-0 flex-1">
            <button type="button" data-action="view-submission" data-id="${esc(sub.id)}" class="row-title-btn text-sm font-bold text-left truncate">
              ${esc(sub.title)}
            </button>
            <div class="text-xs text-muted mt-1 flex items-center gap-2.5 flex-wrap">
              <span class="inline-flex items-center gap-1">${window.UI.icon("user", { size: 12 })} ${esc(sub.uploaderName || "Classmate")}</span>
              <span>•</span>
              <span class="inline-flex items-center gap-1">${window.UI.icon("calendar", { size: 12 })} ${esc(niceDate)}</span>
              ${sub.fileSize ? `<span>•</span><span class="inline-flex items-center gap-1">${window.UI.icon("file-text", { size: 12 })} ${esc(sub.fileSize)}</span>` : ""}
              <span>•</span>
              <button type="button" data-action="toggle-helpful" data-id="${esc(sub.id)}" class="inline-flex items-center gap-1" style="background:none;border:none;padding:0;cursor:pointer;color:${isHelpful ? "var(--color-primary)" : "inherit"};font:inherit;" title="Mark helpful">
                ${window.UI.icon("thumbs-up", { size: 12, fill: isHelpful ? "currentColor" : "none" })}
                <span>${helpfulCount}</span>
              </button>
            </div>
          </div>
        </div>

        <div class="flex items-center gap-2 shrink-0 flex-wrap">
          ${subjectChipHtml(sub.subjectCode, true)}
          <button type="button" data-action="view-submission" data-id="${esc(sub.id)}" class="row-view-pill" ${hasFile ? "" : "disabled"}>
            ${window.UI.icon("eye", { size: 15 })}
            <span>View</span>
          </button>
          <button type="button" data-action="toggle-bookmark" data-id="${esc(sub.id)}" class="row-ghost-icon ${isSaved ? "is-saved" : ""}" aria-label="Bookmark" title="${isSaved ? "Remove bookmark" : "Bookmark"}">
            ${window.UI.icon("bookmark", { size: 16, fill: isSaved ? "currentColor" : "none" })}
          </button>
          <button type="button" data-action="download-submission" data-id="${esc(sub.id)}" class="row-ghost-icon" ${hasFile ? "" : "disabled"} aria-label="Download" title="Download">
            ${window.UI.icon("download", { size: 16 })}
          </button>
          ${canDelete ? `<button type="button" data-action="delete-submission" data-id="${esc(sub.id)}" class="row-ghost-icon" aria-label="Delete upload" title="Delete">${window.UI.icon("trash-2", { size: 15 })}</button>` : ""}
        </div>
      </div>
    `;
  }

  // ---------- Unified Official Assignment Row Renderer ----------
  function renderAssignmentRow(a, index = 0) {
    const meta = getDueMeta(a);
    const isCompleted = meta.statusKey === "completed";
    const hasPdf = Boolean(a.pdfUrl || a.pdfBlobKey);
    const peerCount = visibleSharedSubmissions().filter((s) => s.assignmentId === a.id).length;
    const dotClass = meta.tone === "success" ? "is-done" : meta.tone === "danger" ? "is-danger" : meta.tone === "warning" ? "is-pending" : "is-info";

    return `
      <div class="unishare-list-row animate-stagger" style="--stagger-i:${index};">
        <div class="flex items-center gap-3.5 min-w-0 flex-1">
          <span class="file-type-chip ${hasPdf ? "file-type-pdf" : "file-type-muted"}">PDF</span>
          <div class="min-w-0 flex-1">
            <button type="button" data-action="open-detail" data-id="${esc(a.id)}" class="row-title-btn text-base font-bold text-left truncate">
              ${esc(a.unit || "Assignment 1")}
            </button>
            ${a.title ? `<div class="text-xs text-muted truncate mt-0.5">${esc(a.title)}</div>` : ""}
            <div class="text-xs text-muted mt-1 flex items-center gap-2.5 flex-wrap">
              <span class="inline-flex items-center gap-1.5">
                <span class="prac-status-dot ${dotClass}"></span>
                <span>${esc(meta.label)}</span>
              </span>
              <span>•</span>
              <span class="inline-flex items-center gap-1">
                ${window.UI.icon("calendar", { size: 12 })}
                <span>${esc(formatDate(a.dueDate))}</span>
              </span>
              <span>•</span>
              <span>${esc(meta.countdown)}</span>
              ${peerCount > 0 ? `<span>•</span><span class="inline-flex items-center gap-1">${window.UI.icon("users", { size: 12 })} ${peerCount} solution${peerCount === 1 ? "" : "s"}</span>` : ""}
            </div>
          </div>
        </div>

        <div class="flex items-center gap-2 shrink-0 flex-wrap">
          ${subjectChipHtml(a.subjectCode, true)}
          <button type="button" data-action="view-pdf" data-id="${esc(a.id)}" class="row-view-pill" ${hasPdf ? "" : "disabled"}>
            ${window.UI.icon("eye", { size: 15 })}
            <span>View</span>
          </button>
          <button type="button" data-action="upload-for-assignment" data-id="${esc(a.id)}" class="row-ghost-icon" title="Upload Solution" aria-label="Upload Solution">
            ${window.UI.icon("upload", { size: 16 })}
          </button>
          <button type="button" data-action="download-pdf" data-id="${esc(a.id)}" class="row-ghost-icon" ${hasPdf ? "" : "disabled"} title="${hasPdf ? "Download Question PDF" : "No PDF attached"}" aria-label="Download PDF">
            ${window.UI.icon("download", { size: 16 })}
          </button>
          <button type="button" data-action="toggle-complete" data-id="${esc(a.id)}" class="row-ghost-icon ${isCompleted ? "admin-done-btn" : ""}" title="${isCompleted ? "Marked Submitted" : "Mark Submitted"}" aria-label="Toggle submitted">
            ${window.UI.icon("check", { size: 16 })}
          </button>
        </div>
      </div>
    `;
  }

  // ---------- SCREEN 2: UNISHARE DASHBOARD ----------
  function renderHome() {
    const el = document.getElementById("view-home");
    const firstName = currentUserName().split(" ")[0];
    const sharedList = visibleSharedSubmissions();
    const totalCount = state.assignments.length;

    const filteredRows = [...sharedList]
      .filter((s) => state.homeSubject === "ALL" || s.subjectCode === state.homeSubject)
      .filter((s) => state.homeSem === "ALL" || getItemSemester(s) === String(state.homeSem))
      .sort((a, b) => {
        if (state.homeSort === "sem-asc") return Number(getItemSemester(a)) - Number(getItemSemester(b));
        if (state.homeSort === "sem-desc") return Number(getItemSemester(b)) - Number(getItemSemester(a));
        if (state.homeSort === "helpful") {
          return ((b.helpfulCount || 0) + (state.helpfulIds.has(b.id) ? 1 : 0)) -
                 ((a.helpfulCount || 0) + (state.helpfulIds.has(a.id) ? 1 : 0));
        }
        if (state.homeSort === "title") return (a.title || "").localeCompare(b.title || "");
        return new Date(b.uploadedAt) - new Date(a.uploadedAt);
      });
    const rowsToShow = state.homeFilter === "recent" ? filteredRows.slice(0, 4) : filteredRows;

    const renderDashRow = (sub, idx) => {
      const isSaved = state.bookmarkIds.has(sub.id);
      const hasFile = Boolean(sub.fileBlobKey || sub.fileUrl);
      const d = new Date(sub.uploadedAt);
      const niceDate = Number.isNaN(d.getTime())
        ? formatRelativeTime(sub.uploadedAt)
        : d.toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric" });

      return `
        <div class="unishare-list-row animate-stagger" style="--stagger-i:${idx};">
          <div class="flex items-center gap-3.5 min-w-0 flex-1">
            ${fileTypeBadgeHtml(sub.fileType || detectFileType(sub.fileName, sub.fileUrl))}
            <div class="min-w-0 flex-1">
              <button type="button" data-action="view-submission" data-id="${esc(sub.id)}" class="row-title-btn text-sm font-bold text-left truncate">
                ${esc(sub.title)}
              </button>
              <div class="text-xs text-muted mt-1 flex items-center gap-2.5 flex-wrap">
                <span class="inline-flex items-center gap-1">${window.UI.icon("user", { size: 12 })} ${esc(sub.uploaderName || "Classmate")}</span>
                <span>•</span>
                <span class="inline-flex items-center gap-1">${window.UI.icon("calendar", { size: 12 })} ${esc(niceDate)}</span>
                ${sub.fileSize ? `<span>•</span><span class="inline-flex items-center gap-1">${window.UI.icon("file-text", { size: 12 })} ${esc(sub.fileSize)}</span>` : ""}
              </div>
            </div>
          </div>

          <div class="flex items-center gap-2.5 shrink-0 flex-wrap">
            ${subjectChipHtml(sub.subjectCode, true)}
            <button type="button" data-action="view-submission" data-id="${esc(sub.id)}" class="row-view-pill" ${hasFile ? "" : "disabled"}>
              ${window.UI.icon("eye", { size: 15 })}
              <span>View</span>
            </button>
            <button type="button" data-action="toggle-bookmark" data-id="${esc(sub.id)}" class="row-ghost-icon ${isSaved ? "is-saved" : ""}" aria-label="Bookmark" title="${isSaved ? "Remove bookmark" : "Bookmark"}">
              ${window.UI.icon("bookmark", { size: 17, fill: isSaved ? "currentColor" : "none" })}
            </button>
            <button type="button" data-action="download-submission" data-id="${esc(sub.id)}" class="row-ghost-icon" aria-label="Download file" title="Download">
              ${window.UI.icon("more-vertical", { size: 17 })}
            </button>
          </div>
        </div>
      `;
    };

    const cloudSvg = `
      <svg class="cloud-hero-svg" viewBox="0 0 110 84" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="cloudGradBlue" x1="15" y1="8" x2="95" y2="76" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#3B82F6"/>
            <stop offset="100%" stop-color="#1D4ED8"/>
          </linearGradient>
        </defs>
        <path d="M84.5 34.5C82.4 20.4 70.3 9.5 55.6 9.5C43.8 9.5 33.7 16.5 29.2 26.6C16.8 27.6 7 38 7 50.7C7 64 17.8 74.8 31.1 74.8H81.6C92.8 74.8 102 65.6 102 54.4C102 44.1 94.3 35.6 84.5 34.5Z" fill="url(#cloudGradBlue)"/>
        <path d="M54.5 60V35M54.5 35L44.5 45M54.5 35L64.5 45" stroke="#FFFFFF" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
    `;

    el.innerHTML = `
      <!-- Seamless Periwinkle Welcome Banner with Blended Illustration -->
      <section class="hero-banner">
        <div class="hero-banner-copy">
          <h1 class="hero-banner-title">Welcome Back, ${esc(firstName)}! 👋</h1>
          <p class="hero-banner-sub">Share and explore assignments with your fellow students</p>
        </div>
        <div class="hero-banner-art" aria-hidden="true">
          <img src="assets/hero-student.jpg" alt="" />
        </div>
      </section>

      <!-- Floating Cloud Upload Card + 3 Borderless Pastel Stat Tiles -->
      <section class="dash-action-row">
        ${(() => {
          const uploadPerm = canCurrentUserUpload("assignment");
          if (!uploadPerm.allowed) {
            return `
              <div id="homeQuickDrop" class="quick-upload-strip" role="region" aria-label="Uploads Restricted">
                <span class="quick-upload-icon" style="width:68px;height:68px;border-radius:20px;">${window.UI.icon("lock", { size: 28 })}</span>
                <div class="stack-2">
                  <div>
                    <h2 class="text-lg font-bold">Uploads Restricted</h2>
                    <p class="text-xs text-muted mt-0.5">${esc(uploadPerm.reason)}</p>
                  </div>
                  <p class="text-xs text-muted">You can still browse, view, bookmark, and download files.</p>
                </div>
              </div>
            `;
          }
          return `
            <div id="homeQuickDrop" class="quick-upload-strip" role="region" aria-label="Upload Your Assignment">
              ${cloudSvg}
              <div class="stack-2">
                <div>
                  <h2 class="text-lg font-bold">Upload Your Assignment</h2>
                  <p class="text-xs text-muted mt-0.5">Drag &amp; drop your file here or click to browse</p>
                </div>
                <div>
                  <label class="ui-btn ui-btn-primary ui-btn-sm cursor-pointer" style="padding:0 24px;min-height:42px;font-size:13px;">
                    ${window.UI.icon("paperclip", { size: 15 })}
                    <span>Choose File</span>
                    <input id="homeQuickFileInput" type="file" accept="application/pdf,.pdf,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg,.webp,.txt" class="sr-only" />
                  </label>
                </div>
                <p class="text-xs text-muted">Supported formats: PDF, DOC, DOCX, PPT, PPTX</p>
              </div>
            </div>
          `;
        })()}

        <div class="pastel-stats-grid">
          <div class="stat-card-pastel stat-blue">
            <span style="color:#2563EB;">${window.UI.icon("file-text", { size: 26 })}</span>
            <div>
              <div class="stat-pastel-value">${totalCount}</div>
              <div class="stat-pastel-label">Total Assignments</div>
            </div>
          </div>
          <div class="stat-card-pastel stat-mint">
            <span style="color:#059669;">${window.UI.icon("download", { size: 26 })}</span>
            <div>
              <div class="stat-pastel-value">${state.downloadCount}</div>
              <div class="stat-pastel-label">My Downloads</div>
            </div>
          </div>
          <div class="stat-card-pastel stat-lavender">
            <span style="color:#7C3AED;">${window.UI.icon("star", { size: 26 })}</span>
            <div>
              <div class="stat-pastel-value">${state.bookmarkIds.size}</div>
              <div class="stat-pastel-label">Bookmarks</div>
            </div>
          </div>
        </div>
      </section>

      <!-- Whisper-Soft Filter Pill Bar + Sort -->
      <section class="stack-3">
        <div class="unishare-filter-bar">
          <div class="chip-row">
            <button type="button" data-home-filter="all" class="filter-pill ${state.homeFilter === "all" && state.homeSubject === "ALL" ? "is-active" : ""}">
              ${window.UI.icon("globe", { size: 15 })}
              <span>All Assignments</span>
            </button>

            <label class="filter-pill ${state.homeSubject !== "ALL" ? "is-active" : ""}" style="padding-right:14px;">
              ${window.UI.icon("book-open", { size: 15 })}
              <select id="homeSubjectFilter" class="filter-pill-select" aria-label="Filter by subject">
                <option value="ALL" style="color:#0F172A;" ${state.homeSubject === "ALL" ? "selected" : ""}>By Subject</option>
                ${state.subjects.map((s) => `<option value="${s.code}" style="color:#0F172A;" ${state.homeSubject === s.code ? "selected" : ""}>${s.shortName}</option>`).join("")}
              </select>
            </label>

            <button type="button" data-home-filter="recent" class="filter-pill ${state.homeFilter === "recent" && state.homeSubject === "ALL" ? "is-active" : ""}">
              ${window.UI.icon("clock", { size: 15 })}
              <span>Recent</span>
            </button>
          </div>

          <div class="flex items-center gap-2 flex-wrap">
            <select id="homeSemFilter" class="sort-pill-select" aria-label="Filter by semester">
              ${semesterOptionsHtml(state.homeSem)}
            </select>
            <span class="text-xs text-muted font-medium">Sort by:</span>
            <select id="homeSortSelect" class="sort-pill-select" aria-label="Sort assignments">
              <option value="latest" ${state.homeSort === "latest" ? "selected" : ""}>Latest First</option>
              <option value="helpful" ${state.homeSort === "helpful" ? "selected" : ""}>Most Helpful</option>
              <option value="title" ${state.homeSort === "title" ? "selected" : ""}>Title A–Z</option>
              <option value="sem-asc" ${state.homeSort === "sem-asc" ? "selected" : ""}>Semester (1 → 8)</option>
              <option value="sem-desc" ${state.homeSort === "sem-desc" ? "selected" : ""}>Semester (8 → 1)</option>
            </select>
          </div>
        </div>

        <!-- Single Unified Smooth List Card (No boxy stacked borders!) -->
        ${rowsToShow.length
          ? `<div class="unishare-list-card">${rowsToShow.map((sub, i) => renderDashRow(sub, i)).join("")}</div>`
          : window.UI.EmptyState({
              icon: "file-text",
              title: "No uploads for this subject yet",
              description: "Upload the first PDF or switch back to All Assignments.",
              ctaLabel: "Upload Assignment",
              ctaAttrs: 'data-action="open-upload-modal"'
            })}
      </section>
    `;

    // Drag & drop directly onto the upload card
    const dropEl = document.getElementById("homeQuickDrop");
    const fileInput = document.getElementById("homeQuickFileInput");
    dropEl?.addEventListener("dragover", (e) => {
      e.preventDefault();
      dropEl.classList.add("is-dragover");
    });
    dropEl?.addEventListener("dragleave", () => dropEl.classList.remove("is-dragover"));
    dropEl?.addEventListener("drop", (e) => {
      e.preventDefault();
      dropEl.classList.remove("is-dragover");
      const file = e.dataTransfer?.files?.[0];
      if (file) openUploadAssignmentModal({ initialFile: file });
    });
    fileInput?.addEventListener("change", () => {
      const file = fileInput.files?.[0];
      if (file) openUploadAssignmentModal({ initialFile: file });
      fileInput.value = "";
    });

    document.getElementById("homeSubjectFilter")?.addEventListener("change", (e) => {
      state.homeSubject = e.target.value;
      state.homeFilter = "all";
      renderHome();
    });

    document.getElementById("homeSemFilter")?.addEventListener("change", (e) => {
      state.homeSem = e.target.value;
      renderHome();
    });
    document.getElementById("homeSortSelect")?.addEventListener("change", (e) => {
      state.homeSort = e.target.value;
      renderHome();
    });
  }

  // ---------- SCREEN 3: CLASS FEED (STUDENT UPLOADS & PEER VIEWING) ----------
  function getFilteredFeed() {
    const q = state.feedSearch.trim().toLowerCase();
    return visibleSharedSubmissions()
      .filter((s) => {
        if (state.feedCategory === "saved" && !state.bookmarkIds.has(s.id)) return false;
        else if (state.feedCategory === "mine" && !isMyUpload(s)) return false;
        else if (["solved", "notes", "practical", "paper"].includes(state.feedCategory) && s.category !== state.feedCategory) return false;

        if (state.feedSubject !== "ALL" && s.subjectCode !== state.feedSubject) return false;
        if (state.feedSem !== "ALL" && getItemSemester(s) !== String(state.feedSem)) return false;
        if (q) {
          const subj = getSubject(s.subjectCode);
          const hay = [s.title, s.description, s.uploaderName, s.rollNo, s.subjectCode, subj.name, s.fileName].join(" ").toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (state.feedSort === "sem-asc") return Number(getItemSemester(a)) - Number(getItemSemester(b));
        if (state.feedSort === "sem-desc") return Number(getItemSemester(b)) - Number(getItemSemester(a));
        if (state.feedSort === "helpful") {
          const hA = (a.helpfulCount || 0) + (state.helpfulIds.has(a.id) ? 1 : 0);
          const hB = (b.helpfulCount || 0) + (state.helpfulIds.has(b.id) ? 1 : 0);
          return hB - hA;
        }
        if (state.feedSort === "title") return (a.title || "").localeCompare(b.title || "");
        return new Date(b.uploadedAt) - new Date(a.uploadedAt);
      });
  }

  function renderFeedResults() {
    const wrap = document.getElementById("feedResultsWrap");
    const countEl = document.getElementById("feedCountLabel");
    if (!wrap) return;
    const list = getFilteredFeed();
    if (countEl) {
      countEl.textContent = `${list.length} upload${list.length === 1 ? "" : "s"} shown`;
    }
    if (!list.length) {
      wrap.innerHTML = window.UI.EmptyState({
        icon: "folder-open",
        title: "No uploads match your filters",
        description: state.feedCategory === "saved"
          ? "Bookmark any classmate's assignment to find it here later."
          : state.feedCategory === "mine"
            ? "You haven't uploaded anything yet. Share your first assignment or notes!"
            : "Try clearing filters or upload a new file for your class.",
        ctaLabel: state.feedCategory === "mine" ? "Upload Assignment" : "Reset filters",
        ctaAttrs: state.feedCategory === "mine" ? 'data-action="open-upload-modal"' : 'data-action="clear-feed-filters"'
      });
      return;
    }

    wrap.innerHTML = `<div class="unishare-list-card">${list.map((s, i) => renderSubmissionRow(s, i)).join("")}</div>`;
  }

  function renderFeed() {
    const el = document.getElementById("view-feed");
    const tabs = [
      { key: "all",       label: "All Uploads" },
      { key: "solved",    label: "Solved" },
      { key: "notes",     label: "Notes" },
      { key: "practical", label: "Lab Records" },
      { key: "paper",     label: "Papers" },
      { key: "saved",     label: "Saved" },
      { key: "mine",      label: "My Uploads" }
    ];

    el.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Class Feed</h1>
          <p class="page-subtitle">Browse, preview, comment on, and download assignments shared by students.</p>
        </div>
        ${window.UI.Button({ label: "Upload", variant: "primary", size: "sm", icon: "upload", attrs: 'data-action="open-upload-modal"' })}
      </div>

      <section class="stack-3">
        <div class="unishare-filter-bar">
          <div class="chip-row">
            ${tabs.map((t) => `<button type="button" data-feed-cat="${t.key}" class="filter-pill ${state.feedCategory === t.key ? "is-active" : ""}">${t.label}</button>`).join("")}
          </div>
          <div class="flex items-center gap-2 flex-wrap">
            <select id="feedSemSelect" class="sort-pill-select" aria-label="Filter by semester">
              ${semesterOptionsHtml(state.feedSem)}
            </select>
            <select id="feedSubjectSelect" class="sort-pill-select" aria-label="Filter by subject">
              <option value="ALL" ${state.feedSubject === "ALL" ? "selected" : ""}>All Subjects</option>
              ${state.subjects.map((s) => `<option value="${s.code}" ${state.feedSubject === s.code ? "selected" : ""}>${s.code} — ${esc(s.shortName)}</option>`).join("")}
            </select>
            <select id="feedSortSelect" class="sort-pill-select" aria-label="Sort uploads">
              <option value="newest" ${state.feedSort === "newest" ? "selected" : ""}>Newest First</option>
              <option value="helpful" ${state.feedSort === "helpful" ? "selected" : ""}>Most Helpful</option>
              <option value="title" ${state.feedSort === "title" ? "selected" : ""}>Title (A–Z)</option>
              <option value="sem-asc" ${state.feedSort === "sem-asc" ? "selected" : ""}>Semester (1 → 8)</option>
              <option value="sem-desc" ${state.feedSort === "sem-desc" ? "selected" : ""}>Semester (8 → 1)</option>
            </select>
          </div>
        </div>

        <div class="flex items-center justify-between gap-3 flex-wrap">
          <div class="input-icon-wrap flex-1" style="min-width:220px;">
            <span class="input-icon-lead">${window.UI.icon("search", { size: 15 })}</span>
            <input id="feedSearchInput" type="search" class="ui-input input-with-lead" value="${esc(state.feedSearch)}" placeholder="Search title, student name, roll no., or file..." />
          </div>
          <div class="flex items-center gap-3 shrink-0">
            <span id="feedCountLabel" class="text-xs font-medium text-muted"></span>
            ${state.feedSearch || state.feedSubject !== "ALL" || state.feedSem !== "ALL" || state.feedCategory !== "all"
              ? `<button type="button" data-action="clear-feed-filters" class="section-link text-xs">Clear filters</button>`
              : ""}
          </div>
        </div>

        <div id="feedResultsWrap"></div>
      </section>
    `;

    renderFeedResults();

    document.getElementById("feedSearchInput")?.addEventListener("input", (e) => {
      state.feedSearch = e.target.value;
      renderFeedResults();
    });
    document.getElementById("feedSemSelect")?.addEventListener("change", (e) => {
      state.feedSem = e.target.value;
      renderFeedResults();
    });
    document.getElementById("feedSubjectSelect")?.addEventListener("change", (e) => {
      state.feedSubject = e.target.value;
      renderFeedResults();
    });
    document.getElementById("feedSortSelect")?.addEventListener("change", (e) => {
      state.feedSort = e.target.value;
      renderFeedResults();
    });
  }

  // ---------- SCREEN 4: OFFICIAL ASSIGNMENTS ----------
  function getFilteredAssignments() {
    const q = state.searchQuery.trim().toLowerCase();
    return state.assignments
      .filter((a) => {
        if (state.filterSubject !== "ALL" && a.subjectCode !== state.filterSubject) return false;
        if (state.filterSem !== "ALL" && getItemSemester(a) !== String(state.filterSem)) return false;
        const meta = getDueMeta(a);
        if (state.filterStatus !== "all" && meta.statusKey !== state.filterStatus) return false;
        if (q) {
          const subj = getSubject(a.subjectCode);
          const hay = [a.subjectCode, subj.name, a.unit, a.title, a.description].join(" ").toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (state.filterSort === "sem-asc") return Number(getItemSemester(a)) - Number(getItemSemester(b));
        if (state.filterSort === "sem-desc") return Number(getItemSemester(b)) - Number(getItemSemester(a));
        return new Date(a.dueDate) - new Date(b.dueDate);
      });
  }

  function renderAssignments() {
    const el = document.getElementById("view-assignments");
    const chips = [
      { key: "all", label: "All" },
      { key: "overdue", label: "Overdue" },
      { key: "due-soon", label: "Due soon" },
      { key: "upcoming", label: "Upcoming" },
      { key: "completed", label: "Submitted" }
    ];
    const list = getFilteredAssignments();

    el.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Assignments</h1>
          <p class="page-subtitle">Official question papers, deadlines, and classmates’ uploaded solutions.</p>
        </div>
        <div class="flex items-center gap-2 flex-wrap">
          ${window.UI.Button({ label: "Upload Solution", variant: "secondary", size: "sm", icon: "upload", attrs: 'data-action="open-upload-modal"' })}
          ${isCR() ? window.UI.Button({ label: "Add Assignment", variant: "primary", size: "sm", icon: "plus", attrs: 'data-action="open-add-modal"' }) : ""}
        </div>
      </div>

      <section class="stack-3">
        <div class="unishare-filter-bar">
          <div class="chip-row">
            ${chips.map((c) => `<button type="button" data-filter-status="${c.key}" class="filter-pill ${state.filterStatus === c.key ? "is-active" : ""}">${c.label}</button>`).join("")}
          </div>
          <div class="flex items-center gap-2 flex-wrap">
            <select id="assignmentsSemSelect" class="sort-pill-select" aria-label="Filter by semester">
              ${semesterOptionsHtml(state.filterSem)}
            </select>
            <select id="assignmentsSubjectSelect" class="sort-pill-select" aria-label="Filter by subject">
              <option value="ALL" ${state.filterSubject === "ALL" ? "selected" : ""}>All Subjects</option>
              ${state.subjects.map((s) => `<option value="${s.code}" ${state.filterSubject === s.code ? "selected" : ""}>${s.code} — ${esc(s.shortName)}</option>`).join("")}
            </select>
            <select id="assignmentsSortSelect" class="sort-pill-select" aria-label="Sort assignments">
              <option value="dueDate" ${state.filterSort === "dueDate" ? "selected" : ""}>Sort: Due Date</option>
              <option value="sem-asc" ${state.filterSort === "sem-asc" ? "selected" : ""}>Semester (1 → 8)</option>
              <option value="sem-desc" ${state.filterSort === "sem-desc" ? "selected" : ""}>Semester (8 → 1)</option>
            </select>
          </div>
        </div>

        <div class="flex items-center justify-between gap-3 flex-wrap">
          <div class="input-icon-wrap flex-1" style="min-width:220px;">
            <span class="input-icon-lead">${window.UI.icon("search", { size: 15 })}</span>
            <input id="assignmentsSearchInput" type="search" value="${esc(state.searchQuery)}" class="ui-input input-with-lead" placeholder="Search by subject, assignment name, or topic..." />
          </div>
          <span class="text-xs font-medium text-muted shrink-0">Showing ${list.length} assignment${list.length === 1 ? "" : "s"}</span>
        </div>

        <div id="assignmentsCardsContainer">
          ${list.length
            ? `<div class="unishare-list-card">${list.map((a, i) => renderAssignmentRow(a, i)).join("")}</div>`
            : window.UI.EmptyState({
                icon: "file-text",
                title: "No assignments found",
                description: "Try clearing active filters or add a new assignment.",
                ctaLabel: isCR() ? "Add Assignment" : "Clear filters",
                ctaAttrs: isCR() ? 'data-action="open-add-modal"' : 'data-action="clear-filters"'
              })}
        </div>
      </section>
    `;

    document.getElementById("assignmentsSearchInput")?.addEventListener("input", (e) => {
      state.searchQuery = e.target.value;
      const g = document.getElementById("globalSearchInput");
      if (g) g.value = state.searchQuery;
      const container = document.getElementById("assignmentsCardsContainer");
      const updated = getFilteredAssignments();
      container.innerHTML = updated.length
        ? `<div class="unishare-list-card">${updated.map((a, i) => renderAssignmentRow(a, i)).join("")}</div>`
        : window.UI.EmptyState({ icon: "file-text", title: "No matching assignments", description: "Try a different search term.", ctaLabel: "Clear filters", ctaAttrs: 'data-action="clear-filters"' });
    });

    document.getElementById("assignmentsSemSelect")?.addEventListener("change", (e) => {
      state.filterSem = e.target.value;
      renderAssignments();
    });
    document.getElementById("assignmentsSubjectSelect")?.addEventListener("change", (e) => {
      state.filterSubject = e.target.value;
      renderAssignments();
    });
    document.getElementById("assignmentsSortSelect")?.addEventListener("change", (e) => {
      state.filterSort = e.target.value;
      renderAssignments();
    });
  }

  // ---------- SCREEN 5: ASSIGNMENT DETAIL (OPEN TO ALL STUDENTS!) ----------
  function renderAssignmentDetail() {
    const el = document.getElementById("view-detail");
    const a = state.assignments.find((item) => item.id === state.detailAssignmentId) || state.assignments[0];
    if (!a) {
      el.innerHTML = window.UI.EmptyState({
        icon: "file-text",
        title: "Assignment not found",
        ctaLabel: "Back to Assignments",
        ctaAttrs: 'data-nav="assignments"'
      });
      return;
    }

    const subj = getSubject(a.subjectCode);
    const meta = getDueMeta(a);
    const history = state.submissionsLog[a.id] || [];
    const peerUploads = visibleSharedSubmissions().filter((s) => s.assignmentId === a.id);

    const dropzone = window.UI.FileDropzone({
      id: "detail-submit-dropzone",
      label: "Drop your finished assignment here",
      hint: "Uploads to Class Feed & marks this assignment Submitted",
      onFileSelected: (file) => {
        openUploadAssignmentModal({
          initialFile: file,
          subjectCode: a.subjectCode,
          assignmentId: a.id,
          category: "solved",
          suggestedTitle: `${a.unit} — ${a.title || subj.shortName}`
        });
      }
    });

    el.innerHTML = `
      <div class="flex items-center justify-between gap-2 flex-wrap">
        ${window.UI.Button({ label: "Back to Assignments", variant: "ghost", size: "sm", icon: "arrow-left", attrs: 'data-nav="assignments"' })}
        ${isCR() ? window.UI.Button({ label: "Edit Assignment", variant: "secondary", size: "sm", icon: "pencil", attrs: `data-action="edit-assignment" data-id="${esc(a.id)}"` }) : ""}
      </div>

      ${window.UI.Card({
        className: "p-6 stack-5",
        urgency: meta.urgency,
        content: `
          <div class="flex items-center justify-between gap-3 flex-wrap">
            <div class="flex items-center gap-2">
              ${subjectChipHtml(a.subjectCode)}
              <span class="text-xs font-medium text-muted">${esc(subj.name)}</span>
            </div>
            ${window.UI.Badge({ label: meta.label, tone: meta.tone, dot: true })}
          </div>

          <div>
            <h1 class="text-2xl font-bold">${esc(a.unit || "Assignment 1")}</h1>
            ${a.title ? `<p class="text-base font-medium mt-1">${esc(a.title)}</p>` : ""}
            ${a.description ? `<p class="text-sm text-muted mt-2 leading-relaxed">${esc(a.description)}</p>` : ""}
          </div>

          <div class="grid grid-cols-1 sm-grid-3 gap-4 p-4 rounded-xl bg-subtle">
            <div>
              <div class="text-xs text-muted">Time Remaining</div>
              <div class="text-lg font-bold mt-0.5">${esc(meta.countdown)}</div>
            </div>
            <div>
              <div class="text-xs text-muted">Due Date</div>
              <div class="text-sm font-semibold mt-1">${esc(formatDate(a.dueDate))}</div>
            </div>
            <div>
              <div class="text-xs text-muted">Marks</div>
              <div class="text-sm font-semibold mt-1">${a.marks || 10} Marks</div>
            </div>
          </div>

          <div class="flex items-center gap-2.5 flex-wrap">
            ${window.UI.Button({ label: "View Question Paper", variant: "secondary", icon: "eye", attrs: `data-action="view-pdf" data-id="${esc(a.id)}"` })}
            ${window.UI.Button({ label: "Download Paper", variant: "ghost", icon: "download", attrs: `data-action="download-pdf" data-id="${esc(a.id)}"` })}
            ${window.UI.Button({ label: "Upload & Share Solution", variant: "primary", icon: "upload", attrs: `data-action="upload-for-assignment" data-id="${esc(a.id)}"` })}
            ${window.UI.Button({
              label: state.submittedIds.has(a.id) ? "Submitted" : "Mark Done",
              variant: state.submittedIds.has(a.id) ? "success" : "ghost",
              icon: "check",
              attrs: `data-action="toggle-complete" data-id="${esc(a.id)}"`
            })}
          </div>
        `
      })}

      <!-- Student Upload Area (Open to ALL Students) -->
      <div class="grid grid-cols-1 lg-grid-2 gap-4">
        <div class="ui-card p-5 stack-4">
          <div>
            <h2 class="text-base font-bold">Upload Your Assignment</h2>
            <p class="text-xs text-muted mt-0.5">Choose your file to preview details and share with classmates.</p>
          </div>
          ${dropzone.html}
        </div>

        <div class="ui-card p-5 stack-3">
          <div class="flex items-center justify-between">
            <h2 class="text-base font-bold">Your Recent Submissions</h2>
            <span class="text-xs text-muted">${history.length} saved</span>
          </div>
          ${history.length
            ? `<div class="unishare-list-card">
                ${history.map((h) => `
                  <div class="unishare-list-row">
                    <div class="flex items-center gap-3 min-w-0 flex-1">
                      <span class="file-type-chip file-type-pdf">PDF</span>
                      <div class="min-w-0 flex-1">
                        <div class="text-sm font-bold truncate">${esc(h.fileName)}</div>
                        <div class="text-xs text-muted mt-0.5">${esc(h.sizeLabel)} • ${esc(formatDate(h.timestamp))}</div>
                      </div>
                    </div>
                    ${window.UI.Badge({ label: "Uploaded", tone: "success", dot: true })}
                  </div>
                `).join("")}
              </div>`
            : `<p class="text-sm text-muted py-4">You haven't uploaded a file for this assignment yet. Drop one on the left to submit.</p>`}
        </div>
      </div>

      <!-- Peer Uploads for This Assignment -->
      <div class="stack-3">
        <div class="flex items-center justify-between">
          <div>
            <h2 class="text-lg font-bold">Classmates’ Shared Uploads (${peerUploads.length})</h2>
            <p class="text-xs text-muted">Reference work and solutions submitted by other students for this assignment.</p>
          </div>
          <button type="button" data-action="upload-for-assignment" data-id="${esc(a.id)}" class="section-link">Add yours →</button>
        </div>

        ${peerUploads.length
          ? `<div class="unishare-list-card">${peerUploads.map((s, i) => renderSubmissionRow(s, i)).join("")}</div>`
          : window.UI.EmptyState({
              icon: "users",
              title: "No classmate uploads yet",
              description: "Share your solved copy or notes to help the rest of your class.",
              ctaLabel: "Upload & Share",
              ctaAttrs: `data-action="upload-for-assignment" data-id="${esc(a.id)}"`
            })}
      </div>
    `;

    dropzone.bind(el);
  }

  // ---------- SCREEN 6: PRACTICAL RECORDS ----------
  function renderPracticals() {
    const el = document.getElementById("view-practicals");
    const total = state.practicals.length;
    const doneCount = state.practicals.filter((p) => p.done).length;
    const pct = total ? Math.round((doneCount / total) * 100) : 0;

    const filtered = state.practicals
      .filter((p) => {
        if (state.practicalSubject !== "ALL" && p.subjectCode !== state.practicalSubject) return false;
        if (state.practicalSem !== "ALL" && getItemSemester(p) !== String(state.practicalSem)) return false;
        if (state.practicalStatus === "done" && !p.done) return false;
        if (state.practicalStatus === "pending" && p.done) return false;
        return true;
      })
      .sort((a, b) => {
        if (state.practicalSort === "sem-asc") return Number(getItemSemester(a)) - Number(getItemSemester(b));
        if (state.practicalSort === "sem-desc") return Number(getItemSemester(b)) - Number(getItemSemester(a));
        return 0;
      });

    const pracSubjects = ["ALL", ...new Set(state.practicals.map((p) => p.subjectCode))];
    const statusTabs = [
      { key: "all", label: "All Practicals", icon: "flask-conical" },
      { key: "done", label: "Completed", icon: "check-circle-2" },
      { key: "pending", label: "Pending", icon: "clock" }
    ];

    const formatPracDate = (val) => {
      if (!val) return "";
      const d = new Date(`${val}T00:00:00`);
      return Number.isNaN(d.getTime())
        ? val
        : d.toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric" });
    };

    const renderPracRow = (p, idx) => {
      const hasPdf = Boolean(p.pdfUrl || p.pdfBlobKey);
      const niceDate = formatPracDate(p.completedDate);
      const titleText = `${p.number} — ${p.title}`;

      return `
        <div class="unishare-list-row animate-stagger" style="--stagger-i:${idx};" title="${esc(p.aim || "")}">
          <div class="flex items-center gap-3.5 min-w-0 flex-1">
            <span class="file-type-chip ${hasPdf ? "file-type-pdf" : "file-type-muted"}">PDF</span>
            <div class="min-w-0 flex-1">
              <button type="button" data-prac-view="${esc(p.id)}" class="row-title-btn text-sm font-bold text-left truncate" ${hasPdf ? "" : "disabled"}>
                ${esc(titleText)}
              </button>
              <div class="text-xs text-muted mt-1 flex items-center gap-2.5 flex-wrap">
                <span class="inline-flex items-center gap-1.5">
                  <span class="prac-status-dot ${p.done ? "is-done" : "is-pending"}"></span>
                  <span>${p.done ? "Completed" : "Pending"}</span>
                </span>
                <span>•</span>
                <span class="inline-flex items-center gap-1">
                  ${window.UI.icon("calendar", { size: 12 })}
                  <span>${niceDate ? esc(niceDate) : "Not uploaded yet"}</span>
                </span>
                ${p.pdfName ? `<span>•</span><span class="inline-flex items-center gap-1">${window.UI.icon("file-text", { size: 12 })} ${esc(p.pdfName)}</span>` : ""}
              </div>
            </div>
          </div>

          <div class="flex items-center gap-2 shrink-0 flex-wrap">
            ${subjectChipHtml(p.subjectCode, true)}
            <button type="button" data-prac-view="${esc(p.id)}" class="row-view-pill" ${hasPdf ? "" : "disabled"}>
              ${window.UI.icon("eye", { size: 15 })}
              <span>View</span>
            </button>
            ${canCurrentUserUpload("practical").allowed ? `
              <label class="row-ghost-icon cursor-pointer" title="${hasPdf ? "Replace PDF" : "Upload PDF"}" aria-label="${hasPdf ? "Replace PDF" : "Upload PDF"}">
                ${window.UI.icon("upload", { size: 16 })}
                <input type="file" accept="application/pdf,.pdf" data-prac-upload="${esc(p.id)}" class="sr-only" />
              </label>
            ` : ""}
            <button type="button" data-prac-download="${esc(p.id)}" class="row-ghost-icon" ${hasPdf ? "" : "disabled"} title="${hasPdf ? "Download PDF" : "No PDF attached"}" aria-label="Download PDF">
              ${window.UI.icon("download", { size: 16 })}
            </button>
          </div>
        </div>
      `;
    };

    el.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Practical Records</h1>
          <p class="page-subtitle">Lab manuals, completed write-ups, and PDF uploads across all subjects.</p>
        </div>
        ${isCR() ? window.UI.Button({ label: "Add Practical", variant: "primary", size: "sm", icon: "plus", attrs: 'data-action="open-add-practical"' }) : ""}
      </div>

      <div class="ui-card p-5 flex items-center justify-between gap-4 flex-wrap">
        <div>
          <div class="text-xs font-medium text-muted">Lab Completion</div>
          <div class="text-xl font-bold mt-0.5">${doneCount} of ${total} Practicals Done</div>
          <div class="text-xs text-muted mt-1">Click View on any completed record, or use the upload icon to attach your PDF.</div>
        </div>
        ${window.UI.ProgressRing({ percent: pct, size: 68, strokeWidth: 6, color: "var(--color-success)" })}
      </div>

      <section class="stack-3">
        <div class="unishare-filter-bar">
          <div class="chip-row">
            ${statusTabs.map((t) => `
              <button type="button" data-prac-status="${t.key}" class="filter-pill ${state.practicalStatus === t.key ? "is-active" : ""}">
                ${window.UI.icon(t.icon, { size: 15 })}
                <span>${t.label}</span>
              </button>
            `).join("")}
          </div>
          <div class="flex items-center gap-2 flex-wrap">
            <select id="pracSemSelect" class="sort-pill-select" aria-label="Filter practicals by semester">
              ${semesterOptionsHtml(state.practicalSem)}
            </select>
            <select id="pracSubjectSelect" class="sort-pill-select" aria-label="Filter practicals by subject">
              ${pracSubjects.map((code) => `<option value="${code}" ${state.practicalSubject === code ? "selected" : ""}>${code === "ALL" ? "All Subjects" : `${code} — ${esc(getSubject(code).shortName)}`}</option>`).join("")}
            </select>
            <select id="pracSortSelect" class="sort-pill-select" aria-label="Sort practicals">
              <option value="default" ${state.practicalSort === "default" ? "selected" : ""}>Sort: Default</option>
              <option value="sem-asc" ${state.practicalSort === "sem-asc" ? "selected" : ""}>Semester (1 → 8)</option>
              <option value="sem-desc" ${state.practicalSort === "sem-desc" ? "selected" : ""}>Semester (8 → 1)</option>
            </select>
          </div>
        </div>

        ${filtered.length
          ? `<div class="unishare-list-card">${filtered.map((p, idx) => renderPracRow(p, idx)).join("")}</div>`
          : window.UI.EmptyState({
              icon: "flask-conical",
              title: "No practicals match this filter",
              description: "Try selecting All Practicals or upload a completed record."
            })}
      </section>
    `;

    document.getElementById("pracSemSelect")?.addEventListener("change", (e) => {
      state.practicalSem = e.target.value;
      renderPracticals();
    });
    document.getElementById("pracSubjectSelect")?.addEventListener("change", (e) => {
      state.practicalSubject = e.target.value;
      renderPracticals();
    });
    document.getElementById("pracSortSelect")?.addEventListener("change", (e) => {
      state.practicalSort = e.target.value;
      renderPracticals();
    });
  }

  // ---------- SCREEN 8: CR CONSOLE ----------
  function renderCRDashboard() {
    const el = document.getElementById("view-cr");
    const isPracTab = state.crTab === "practicals";
    const isUploadsTab = state.crTab === "uploads";
    const isPermsTab = state.crTab === "permissions";

    const sortedAssignments = [...state.assignments].sort((a, b) => {
      const dir = state.crSortDir === "asc" ? 1 : -1;
      if (state.crSortKey === "subjectCode") return a.subjectCode.localeCompare(b.subjectCode) * dir;
      if (state.crSortKey === "title") return (a.title || "").localeCompare(b.title || "") * dir;
      return (new Date(a.dueDate) - new Date(b.dueDate)) * dir;
    });

    const sortedPracticals = [...state.practicals].sort((a, b) => {
      const dir = state.crPracSortDir === "asc" ? 1 : -1;
      if (state.crPracSortKey === "title") return (a.title || "").localeCompare(b.title || "") * dir;
      if (state.crPracSortKey === "done") return (Number(a.done) - Number(b.done)) * dir;
      return a.subjectCode.localeCompare(b.subjectCode) * dir;
    });

    let tableHtml = "";
    if (isPermsTab) {
      const perms = state.uploadPerms || defaultUploadPerms();
      const blockedList = perms.blockedUsers || [];
      const uploadersMap = new Map();
      state.sharedSubmissions.forEach((s) => {
        const key = normalizeUserKey(s.rollNo || s.uploaderName);
        if (!key || uploadersMap.has(key)) return;
        uploadersMap.set(key, {
          name: s.uploaderName || "Student",
          rollNo: s.rollNo || "",
          token: s.rollNo || s.uploaderName
        });
      });
      const classmates = [...uploadersMap.values()];

      tableHtml = `
        <div class="grid grid-cols-1 lg-grid-2 gap-4">
          <div class="ui-card p-6 stack-4">
            <div>
              <h2 class="admin-section-title">Global Upload Rules</h2>
              <p class="admin-section-desc">Control who is allowed to upload files across the portal. CR / Admin can always upload.</p>
            </div>
            <div class="stack-2">
              <label class="toggle-row">
                <div>
                  <div class="text-sm font-semibold">Allow Students to Upload</div>
                  <div class="text-xs text-muted">Signed-in students can share assignments &amp; notes.</div>
                </div>
                <span class="toggle-switch">
                  <input id="permAllowStudents" type="checkbox" ${perms.allowStudents !== false ? "checked" : ""} />
                  <span class="toggle-slider"></span>
                </span>
              </label>
              <label class="toggle-row">
                <div>
                  <div class="text-sm font-semibold">Allow Practical PDF Uploads</div>
                  <div class="text-xs text-muted">Let students attach or replace lab record PDFs.</div>
                </div>
                <span class="toggle-switch">
                  <input id="permAllowPracticals" type="checkbox" ${perms.allowPracticalUpload !== false ? "checked" : ""} />
                  <span class="toggle-slider"></span>
                </span>
              </label>
            </div>
          </div>

          <div class="ui-card p-6 stack-4">
            <div>
              <h2 class="admin-section-title">Restrict Specific Students</h2>
              <p class="admin-section-desc">Block or allow individual students by Name or Roll No.</p>
            </div>
            <form id="crBlockUserForm" class="flex items-end gap-2">
              <div class="flex-1 min-w-0">
                ${window.UI.Input({ id: "crBlockInput", label: "Student Name or Roll No.", placeholder: "e.g. 0103CY241042 or Riya Verma", required: true })}
              </div>
              ${window.UI.Button({ label: "Restrict", variant: "destructive", size: "sm", icon: "lock", type: "submit" })}
            </form>

            <div class="stack-2 pt-2 border-t">
              <div class="text-xs font-semibold text-muted">Blocked Users (${blockedList.length})</div>
              <div class="admin-scroll-list" style="max-height:140px;">
                ${blockedList.length
                  ? blockedList.map((u) => `
                      <div class="admin-row-item">
                        <span class="text-sm font-semibold truncate">${esc(u)}</span>
                        ${window.UI.Button({ label: "Allow", variant: "secondary", size: "sm", icon: "check", attrs: `data-unblock-user="${esc(u)}"` })}
                      </div>
                    `).join("")
                  : `<div class="text-xs text-muted py-2">No students are blocked right now.</div>`}
              </div>
            </div>

            ${classmates.length ? `
              <div class="stack-2 pt-2 border-t">
                <div class="text-xs font-semibold text-muted">Recent Uploaders (Quick Toggle)</div>
                <div class="admin-scroll-list" style="max-height:190px;">
                  ${classmates.map((u) => {
                    const blocked = isUserBlocked(u.name, u.rollNo);
                    return `
                      <div class="admin-row-item">
                        <div class="min-w-0 flex-1">
                          <div class="text-sm font-semibold truncate">${esc(u.name)}</div>
                          ${u.rollNo ? `<div class="text-xs text-muted font-mono">${esc(u.rollNo)}</div>` : ""}
                        </div>
                        <div class="flex items-center gap-2 shrink-0">
                          ${window.UI.Badge({ label: blocked ? "Blocked" : "Allowed", tone: blocked ? "danger" : "success", dot: true })}
                          ${window.UI.Button({
                            label: blocked ? "Allow" : "Block",
                            variant: blocked ? "secondary" : "ghost",
                            size: "sm",
                            attrs: `data-toggle-block-user="${esc(u.token)}" data-user-name="${esc(u.name)}" data-user-roll="${esc(u.rollNo)}"`
                          })}
                        </div>
                      </div>
                    `;
                  }).join("")}
                </div>
              </div>
            ` : ""}
          </div>
        </div>
      `;
    } else if (isUploadsTab) {
      tableHtml = `
        <div class="ui-table-wrap">
          <table class="ui-table">
            <thead>
              <tr><th>Subject</th><th>Title</th><th>Uploaded By</th><th>File</th><th>Visibility</th><th>Actions</th></tr>
            </thead>
            <tbody>
              ${state.sharedSubmissions.length
                ? state.sharedSubmissions.map((s) => `
                  <tr>
                    <td>${subjectChipHtml(s.subjectCode)}</td>
                    <td>
                      <div class="font-semibold">${esc(s.title)}</div>
                      <div class="text-xs text-muted">${esc(formatRelativeTime(s.uploadedAt))}</div>
                    </td>
                    <td>
                      <div class="text-sm font-medium">${esc(s.uploaderName)}</div>
                      <div class="text-xs text-muted font-mono">${esc(s.rollNo || "—")}</div>
                    </td>
                    <td>${fileTypeBadgeHtml(s.fileType || detectFileType(s.fileName, s.fileUrl))}</td>
                    <td>${window.UI.Badge({ label: s.visibility === "private" ? "Private" : "Public", tone: s.visibility === "private" ? "neutral" : "success", dot: true })}</td>
                    <td>
                      <div class="flex items-center gap-1">
                        ${window.UI.Button({ variant: "secondary", size: "icon", icon: "eye", attrs: `data-action="view-submission" data-id="${esc(s.id)}" title="Preview"` })}
                        ${window.UI.Button({ variant: "ghost", size: "icon", icon: "trash-2", attrs: `data-action="delete-submission" data-id="${esc(s.id)}" title="Delete"` })}
                      </div>
                    </td>
                  </tr>
                `).join("")
                : `<tr><td colspan="6" class="text-center py-8 text-muted">No student uploads yet.</td></tr>`}
            </tbody>
          </table>
        </div>
      `;
    } else if (isPracTab) {
      tableHtml = `
        <div class="ui-table-wrap">
          <table class="ui-table">
            <thead>
              <tr>
                <th data-cr-prac-sort="subjectCode">Subject</th>
                <th data-cr-prac-sort="title">Practical</th>
                <th>File</th>
                <th data-cr-prac-sort="done">Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${sortedPracticals.map((p) => {
                const hasPdf = Boolean(p.pdfUrl || p.pdfBlobKey);
                return `
                  <tr>
                    <td>${subjectChipHtml(p.subjectCode)}</td>
                    <td>
                      <div class="font-semibold">${esc(p.number)}</div>
                      <div class="text-xs text-muted truncate" style="max-width:240px;">${esc(p.title)}</div>
                    </td>
                    <td class="text-xs text-muted">${p.pdfName ? esc(p.pdfName) : "No PDF"}</td>
                    <td>${window.UI.Badge({ label: p.done ? "Done" : "Pending", tone: p.done ? "success" : "warning", dot: true })}</td>
                    <td>
                      <div class="flex items-center gap-1">
                        ${window.UI.Button({ variant: "secondary", size: "icon", icon: "eye", disabled: !hasPdf, attrs: `data-prac-view="${esc(p.id)}" title="View PDF"` })}
                        <label class="ui-btn ui-btn-ghost ui-btn-sm ui-btn-icon cursor-pointer" title="Upload PDF">
                          ${window.UI.icon("upload", { size: 15 })}
                          <input type="file" accept="application/pdf,.pdf" data-prac-upload="${esc(p.id)}" class="sr-only" />
                        </label>
                        ${window.UI.Button({ variant: "ghost", size: "icon", icon: "pencil", attrs: `data-action="edit-practical" data-id="${esc(p.id)}" title="Edit"` })}
                        ${window.UI.Button({ variant: "ghost", size: "icon", icon: "trash-2", attrs: `data-del-prac="${esc(p.id)}" title="Delete"` })}
                      </div>
                    </td>
                  </tr>
                `;
              }).join("")}
            </tbody>
          </table>
        </div>
      `;
    } else {
      tableHtml = `
        <div class="ui-table-wrap">
          <table class="ui-table">
            <thead>
              <tr>
                <th data-cr-sort="subjectCode">Subject</th>
                <th data-cr-sort="title">Assignment</th>
                <th data-cr-sort="dueDate">Due Date</th>
                <th>Peer Uploads</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${sortedAssignments.map((a) => {
                const meta = getDueMeta(a);
                const peerCount = state.sharedSubmissions.filter((s) => s.assignmentId === a.id).length;
                return `
                  <tr>
                    <td>${subjectChipHtml(a.subjectCode)}</td>
                    <td>
                      <div class="font-semibold">${esc(a.unit || "Assignment 1")}</div>
                      ${a.title ? `<div class="text-xs text-muted truncate" style="max-width:240px;">${esc(a.title)}</div>` : ""}
                    </td>
                    <td class="text-xs whitespace-nowrap">${esc(formatDate(a.dueDate))}</td>
                    <td class="text-xs font-semibold">${peerCount} file${peerCount === 1 ? "" : "s"}</td>
                    <td>${window.UI.Badge({ label: meta.label, tone: meta.tone, dot: true })}</td>
                    <td>
                      <div class="flex items-center gap-1">
                        ${window.UI.Button({ label: "Remind", variant: "secondary", size: "sm", icon: "bell", attrs: `data-action="remind-pending" data-id="${esc(a.id)}"` })}
                        ${window.UI.Button({ variant: "ghost", size: "icon", icon: "pencil", attrs: `data-action="edit-assignment" data-id="${esc(a.id)}" title="Edit"` })}
                        ${window.UI.Button({ variant: "ghost", size: "icon", icon: "trash-2", attrs: `data-action="delete-assignment" data-id="${esc(a.id)}" title="Delete"` })}
                      </div>
                    </td>
                  </tr>
                `;
              }).join("")}
            </tbody>
          </table>
        </div>
      `;
    }

    el.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">CR Console</h1>
          <p class="page-subtitle">Manage assignments, practical records, shared student uploads, and live GitHub sync.</p>
        </div>
        <div class="flex items-center gap-2 flex-wrap">
          ${window.UI.Button({
            label: isPracTab ? "Add Practical" : isUploadsTab ? "Upload File" : "Add Assignment",
            variant: "primary",
            size: "sm",
            icon: "plus",
            attrs: isPracTab ? 'data-action="open-add-practical"' : isUploadsTab ? 'data-action="open-upload-modal"' : 'data-action="open-add-modal"'
          })}
          ${isCR() ? window.UI.Button({
            label: isGhAutoSyncReady() ? "GitHub Sync: On" : "Connect GitHub Sync",
            variant: isGhAutoSyncReady() ? "success-soft" : "secondary",
            size: "sm",
            icon: isGhAutoSyncReady() ? "check-circle-2" : "upload-cloud",
            attrs: 'data-action="open-gh-sync"'
          }) : ""}
          ${window.UI.Button({ label: "Export data.js", variant: "secondary", size: "sm", icon: "download", attrs: 'data-action="export-data"' })}
          ${window.UI.Button({ label: "Import JSON", variant: "ghost", size: "sm", icon: "upload", attrs: 'data-action="import-json"' })}
        </div>
      </div>

      <div class="chip-row">
        <button type="button" data-cr-tab="assignments" class="filter-chip ${state.crTab === "assignments" ? "is-active" : ""}">Assignments (${state.assignments.length})</button>
        <button type="button" data-cr-tab="practicals" class="filter-chip ${state.crTab === "practicals" ? "is-active" : ""}">Practicals (${state.practicals.length})</button>
        <button type="button" data-cr-tab="uploads" class="filter-chip ${state.crTab === "uploads" ? "is-active" : ""}">Student Uploads (${state.sharedSubmissions.length})</button>
        <button type="button" data-cr-tab="permissions" class="filter-chip ${state.crTab === "permissions" ? "is-active" : ""}">
          ${window.UI.icon("lock", { size: 14 })}
          <span>Upload Access</span>
        </button>
      </div>

      ${tableHtml}
    `;

    if (isPermsTab) {
      document.getElementById("permAllowStudents")?.addEventListener("change", (e) => {
        state.uploadPerms.allowStudents = e.target.checked;
        saveUploadPerms();
        window.UI.Toast.success(e.target.checked ? "Student uploads enabled" : "Student uploads paused");
        maybeSyncDataOnlyToGitHub("Update upload permissions");
      });
      document.getElementById("permAllowPracticals")?.addEventListener("change", (e) => {
        state.uploadPerms.allowPracticalUpload = e.target.checked;
        saveUploadPerms();
        window.UI.Toast.success(e.target.checked ? "Practical PDF uploads allowed" : "Practical uploads restricted to CR/Admin");
        maybeSyncDataOnlyToGitHub("Update practical upload permissions");
      });
      document.getElementById("crBlockUserForm")?.addEventListener("submit", (e) => {
        e.preventDefault();
        const val = document.getElementById("crBlockInput").value.trim();
        if (!val) return;
        const list = state.uploadPerms.blockedUsers || [];
        if (list.some((x) => normalizeUserKey(x) === normalizeUserKey(val))) {
          window.UI.Toast.info(`${val} is already restricted`);
          return;
        }
        state.uploadPerms.blockedUsers = [...list, val];
        saveUploadPerms();
        window.UI.Toast.success(`Restricted uploads for ${val}`);
        renderCRDashboard();
        maybeSyncDataOnlyToGitHub(`Restrict uploads for ${val}`);
      });
    }
  }

  // ---------- SCREEN 10: PROFILE & SETTINGS ----------
  function renderProfile() {
    const el = document.getElementById("view-profile");
    const roleLabel = isCR() ? "Class Rep / Admin" : "Student";
    const myCount = state.sharedSubmissions.filter((s) => isMyUpload(s)).length;

    el.innerHTML = `
      <div>
        <h1 class="page-title">Profile &amp; Settings</h1>
        <p class="page-subtitle">Update your display name, appearance preference, and class details.</p>
      </div>

      <div class="grid grid-cols-1 lg-grid-2 gap-5">
        <div class="ui-card p-6 stack-5">
          <div class="flex items-center gap-4">
            ${renderAvatar(state.user?.name || "Student", true)}
            <div class="min-w-0">
              <h2 class="text-lg font-bold truncate">${esc(state.user?.name || "Student")}</h2>
              <div class="flex items-center gap-2 mt-1 flex-wrap">
                ${window.UI.Badge({ label: roleLabel, tone: "primary", dot: true })}
                ${state.user?.rollNo ? `<span class="text-xs font-mono text-muted">${esc(state.user.rollNo)}</span>` : ""}
              </div>
            </div>
          </div>

          <form id="profileUpdateForm" class="stack-3 pt-4 border-t">
            ${window.UI.Input({ id: "profName", label: "Display Name", value: state.user?.name || "", required: true })}
            ${window.UI.Input({ id: "profRoll", label: "Roll / Enrollment No.", value: state.user?.rollNo || "", placeholder: "e.g. 0103CY241001" })}
            <div class="flex items-center justify-between pt-1">
              <span class="text-xs text-muted">${myCount} upload${myCount === 1 ? "" : "s"} shared by you</span>
              ${window.UI.Button({ label: "Save Profile", variant: "primary", size: "sm", type: "submit" })}
            </div>
          </form>

          <div class="p-4 rounded-xl bg-subtle flex items-center justify-between gap-3">
            <div>
              <div class="text-xs text-muted">Class Room Code</div>
              <div class="text-sm font-bold font-mono mt-0.5">${esc(state.siteConfig.classCode)}</div>
            </div>
            ${window.UI.Button({ label: "Copy", variant: "secondary", size: "sm", icon: "copy", attrs: 'id="btnCopyClassCode"' })}
          </div>
        </div>

        <div class="ui-card p-6 stack-5">
          <div class="stack-2">
            <h2 class="text-base font-bold">Appearance</h2>
            <p class="text-xs text-muted">Choose Light (clean paper), Dark slate, or follow your device.</p>
            <div class="grid grid-cols-3 gap-2 mt-2">
              ${["light", "dark", "system"].map((mode) => `
                <button type="button" data-theme-choice="${mode}" class="filter-chip ${state.themePref === mode ? "is-active" : ""}" style="width:100%;text-transform:capitalize;">
                  ${mode}
                </button>
              `).join("")}
            </div>
          </div>

          <div class="pt-4 border-t stack-3">
            <div class="flex items-center justify-between gap-3">
              <div>
                <div class="text-sm font-semibold">Workspace Role</div>
                <div class="text-xs text-muted">Switch between Student and CR / Admin controls.</div>
              </div>
              ${window.UI.Button({
                label: isCR() ? "Switch to Student" : "Enable CR Role",
                variant: "secondary",
                size: "sm",
                attrs: 'id="btnSwitchRole"'
              })}
            </div>
            <div class="flex items-center justify-between gap-3">
              <div>
                <div class="text-sm font-semibold">Syllabus Reference</div>
                <div class="text-xs text-muted">View updated unit-wise subject syllabus.</div>
              </div>
              ${window.UI.Button({ label: "Open Syllabus", variant: "ghost", size: "sm", icon: "book-open", attrs: 'id="btnProfileSyllabus"' })}
            </div>
          </div>

          <div class="pt-4 border-t flex items-center justify-between gap-3">
            <div>
              <div class="text-sm font-semibold">Sign Out</div>
              <div class="text-xs text-muted">Return to the welcome screen</div>
            </div>
            ${window.UI.Button({ label: "Sign Out", variant: "destructive", size: "sm", icon: "log-out", attrs: 'id="btnSignOut"' })}
          </div>
        </div>
      </div>
    `;

    document.getElementById("profileUpdateForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      state.user.name = document.getElementById("profName").value.trim() || state.user.name;
      state.user.rollNo = document.getElementById("profRoll").value.trim();
      state.user.guest = false;
      localStorage.setItem(KEYS.USER, JSON.stringify(state.user));
      window.UI.Toast.success("Profile updated");
      renderCurrentScreen();
    });

    document.getElementById("btnCopyClassCode")?.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(state.siteConfig.classCode);
        window.UI.Toast.success("Class code copied!");
      } catch (_) {
        window.UI.Toast.info(`Class code: ${state.siteConfig.classCode}`);
      }
    });

    document.getElementById("btnSwitchRole")?.addEventListener("click", () => {
      if (isCR()) {
        state.user.role = "student";
        state.user.guest = false;
        localStorage.setItem(KEYS.USER, JSON.stringify(state.user));
        window.UI.Toast.success("Switched to Student role");
        renderCurrentScreen();
        return;
      }

      const modal = window.UI.Modal.open({
        id: "admin-pass-modal",
        title: "Admin Verification",
        subtitle: "Enter the Admin password to enable CR / Admin controls.",
        bodyHtml: `
          <form id="adminSwitchForm" class="stack-4">
            ${window.UI.Input({
              id: "switchAdminPassInput",
              type: "password",
              label: "Admin Password",
              placeholder: "Enter admin password",
              required: true,
              className: "font-mono",
              attrs: 'autocomplete="current-password" autofocus'
            })}
            <div class="flex justify-end gap-2 pt-2">
              ${window.UI.Button({ label: "Cancel", variant: "ghost", attrs: 'data-modal-close="admin-pass-modal"' })}
              ${window.UI.Button({ label: "Unlock Admin", variant: "primary", type: "submit", icon: "lock" })}
            </div>
          </form>
        `
      });

      modal.element.querySelector("#adminSwitchForm")?.addEventListener("submit", (e) => {
        e.preventDefault();
        const entered = modal.element.querySelector("#switchAdminPassInput")?.value.trim() || "";
        if (entered !== ADMIN_PASSWORD) {
          window.UI.Toast.error("Incorrect Admin password.");
          modal.element.querySelector("#switchAdminPassInput")?.focus();
          return;
        }
        state.user.role = "cr";
        state.user.guest = false;
        localStorage.setItem(KEYS.USER, JSON.stringify(state.user));
        window.UI.Modal.close("admin-pass-modal");
        window.UI.Toast.success("Switched to CR / Admin role");
        renderCurrentScreen();
      });
    });

    document.getElementById("btnProfileSyllabus")?.addEventListener("click", () => openSyllabusModal("CY301"));

    document.getElementById("btnSignOut")?.addEventListener("click", () => {
      localStorage.removeItem(KEYS.USER);
      localStorage.setItem(KEYS.LOGGED_OUT, "true");
      state.user = null;
      window.UI.Toast.info("Signed out");
      renderCurrentScreen();
    });
  }

  // ---------- SCREEN 11: ADMIN SITE EDITOR ----------
  function renderAdminEditor() {
    const el = document.getElementById("view-admin");
    const c = state.siteConfig;
    const activeColor = c.primaryColor || "#3B5BFF";
    const swatches = ["#3B5BFF", "#4F46E5", "#059669", "#0284C7", "#7C3AED", "#E11D48", "#D97706"];
    const tabs = [
      { key: "branding", label: "Site & Theme",             icon: "sliders-horizontal" },
      { key: "subjects", label: "Subjects",                 icon: "book-open" },
      { key: "content",  label: "Assignments & Practicals", icon: "layers" },
      { key: "backup",   label: "Publish & Reset",          icon: "download" }
    ];

    let panel = "";
    if (state.adminTab === "branding") {
      panel = `
        <div class="admin-settings-grid">
          <form id="adminBrandingForm" class="ui-card p-6 stack-6">
            <div class="stack-4">
              <div>
                <h2 class="admin-section-title">Website Identity &amp; Branding</h2>
                <p class="admin-section-desc">Applies across Login, Sidebar, Browser Tab, and mobile views.</p>
              </div>
              <div class="grid grid-cols-1 sm-grid-2 gap-4">
                ${window.UI.Input({ id: "cfgTitle", label: "Website Name", value: c.title, placeholder: "FreeMarks", required: true })}
                ${window.UI.Input({ id: "cfgAuthor", label: "Credit / Subtitle", value: c.author, placeholder: "by Gagan.S", required: true })}
                ${window.UI.Input({ id: "cfgTagline", label: "Tagline (Settings)", value: c.tagline, placeholder: "Free study material, made for students" })}
                ${window.UI.Input({ id: "cfgBranchLine", label: "Branch / Stream (Data)", value: c.branchLine, placeholder: "Optional branch filter label" })}
                ${window.UI.Input({ id: "cfgCollege", label: "Institution (Data)", value: c.college, placeholder: "Optional institution name" })}
                ${window.UI.Input({ id: "cfgClassCode", label: "Class Code", value: c.classCode, placeholder: "FM-CLASS", required: true })}
              </div>
              ${window.UI.Input({ id: "cfgHeadline", label: "Login Page Headline", value: c.headline, placeholder: "Free study material, made for students", required: true })}
            </div>

            <div class="stack-3 pt-4 border-t">
              <div class="flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <h2 class="admin-section-title">Accent Theme Color</h2>
                  <p class="admin-section-desc">Updates active navigation pills, buttons, and highlights instantly.</p>
                </div>
                <span id="previewColorHex" class="ui-badge ui-badge-neutral font-mono">${esc(activeColor.toUpperCase())}</span>
              </div>
              <div class="flex items-center gap-3 flex-wrap pt-1">
                ${swatches.map((hex) => `<button type="button" data-color-preset="${hex}" class="color-swatch ${activeColor.toLowerCase() === hex.toLowerCase() ? "is-active" : ""}" style="background:${hex};" aria-label="Use ${hex}"></button>`).join("")}
                <input id="cfgCustomColor" type="color" value="${esc(activeColor)}" class="color-picker-btn" title="Pick custom color" aria-label="Custom accent color" />
              </div>
            </div>

            <div class="stack-3 pt-4 border-t">
              <div>
                <h2 class="admin-section-title">Navigation Modules</h2>
                <p class="admin-section-desc">Control which optional tabs appear in the student sidebar.</p>
              </div>
              <div class="stack-2">
                <label class="toggle-row">
                  <div>
                    <div class="text-sm font-semibold">Show Practicals tab</div>
                    <div class="text-xs text-muted">Let students view and download completed lab PDFs.</div>
                  </div>
                  <span class="toggle-switch">
                    <input id="cfgShowPracticals" type="checkbox" ${c.showPracticals !== false ? "checked" : ""} />
                    <span class="toggle-slider"></span>
                  </span>
                </label>
              </div>
            </div>

            <div class="flex items-center justify-between gap-3 flex-wrap pt-4 border-t">
              <span class="text-xs text-muted">Saved automatically to this browser</span>
              ${window.UI.Button({ label: "Save Site Settings", variant: "primary", type: "submit", icon: "save" })}
            </div>
          </form>

          <!-- Live Theme Preview -->
          <div class="ui-card p-5 stack-4">
            <div>
              <div class="admin-section-title">Live Preview</div>
              <div class="admin-section-desc">How your portal brand &amp; accent look to students.</div>
            </div>
            <div class="admin-preview-shell stack-4">
              <div class="flex items-center gap-3">
                <img src="assets/unishare-logo.svg" alt="" class="brand-mark-sm" />
                <div class="min-w-0">
                  <div id="previewBrandName" class="text-base font-bold truncate" style="color:#FFFFFF;">${esc(c.title)}</div>
                  <div id="previewBrandAuthor" class="text-xs truncate" style="color:#9DB1E3;">${esc(c.author || "by Gagan.S")}</div>
                </div>
              </div>
              <div class="stack-2">
                <div id="previewActivePill" class="admin-preview-pill" style="background:${esc(activeColor)};">
                  ${window.UI.icon("home", { size: 16 })}
                  <span>Dashboard</span>
                </div>
                <div class="flex items-center gap-2.5 px-3 py-2 text-xs" style="color:#C7D2FE;">
                  ${window.UI.icon("file-text", { size: 15 })}
                  <span>Assignments</span>
                </div>
                <div class="flex items-center gap-2.5 px-3 py-2 text-xs" style="color:#C7D2FE;">
                  ${window.UI.icon("flask-conical", { size: 15 })}
                  <span>Practicals</span>
                </div>
              </div>
              <div class="pt-3 border-t flex items-center justify-between gap-2" style="border-color:rgba(255,255,255,0.12);">
                <span id="previewClassCode" class="text-xs font-mono truncate" style="color:#9DB1E3;">${esc(c.classCode || "FM-CLASS")}</span>
                <span id="previewDot" class="ui-badge" style="background:rgba(255,255,255,0.14);color:#FFFFFF;">Active</span>
              </div>
            </div>
          </div>
        </div>
      `;
    } else if (state.adminTab === "subjects") {
      panel = `
        <div class="stack-5">
          <form id="adminAddSubjectForm" class="ui-card p-6 stack-4">
            <div>
              <h2 class="admin-section-title">Add New Subject</h2>
              <p class="admin-section-desc">Appears immediately across dropdowns, filters, and the syllabus viewer.</p>
            </div>
            <div class="admin-inline-grid">
              ${window.UI.Input({ id: "newSubjCode", label: "Code", placeholder: "CY306", required: true })}
              ${window.UI.Input({ id: "newSubjName", label: "Full Name", placeholder: "Cyber Law", required: true })}
              ${window.UI.Input({ id: "newSubjShort", label: "Short Name", placeholder: "Cyber Law", required: true })}
              <div class="ui-field">
                <label for="newSubjSem" class="ui-label">Semester</label>
                <select id="newSubjSem" class="ui-select">
                  ${SEMESTERS.map((n) => `<option value="${n}" ${n === "3" ? "selected" : ""}>Sem ${n}</option>`).join("")}
                </select>
              </div>
              ${window.UI.Button({ label: "Add Subject", variant: "primary", type: "submit", icon: "plus" })}
            </div>
          </form>

          <div class="unishare-list-card">
            ${state.subjects.map((s) => `
              <form data-edit-subject="${esc(s.code)}" class="unishare-list-row">
                <div class="admin-inline-grid w-full">
                  <div class="flex flex-col gap-1.5">
                    <span class="ui-label">Code</span>
                    <div>${subjectChipHtml(s.code)}</div>
                  </div>
                  ${window.UI.Input({ id: `sName-${s.code}`, label: "Subject Name", value: s.name, required: true })}
                  ${window.UI.Input({ id: `sShort-${s.code}`, label: "Short Name", value: s.shortName || "", required: true })}
                  <div class="ui-field">
                    <label for="sSem-${esc(s.code)}" class="ui-label">Semester</label>
                    <select id="sSem-${esc(s.code)}" class="ui-select">
                      ${SEMESTERS.map((n) => `<option value="${n}" ${getSubjectSemester(s.code) === n ? "selected" : ""}>Sem ${n}</option>`).join("")}
                    </select>
                  </div>
                  <div class="flex items-center gap-2 shrink-0">
                    ${window.UI.Button({ label: "Save", variant: "secondary", size: "sm", icon: "save", type: "submit" })}
                    ${window.UI.Button({ variant: "ghost", size: "icon", icon: "trash-2", attrs: `data-del-subject="${esc(s.code)}" aria-label="Delete ${esc(s.code)}" title="Delete subject"` })}
                  </div>
                </div>
              </form>
            `).join("")}
          </div>
        </div>
      `;
    } else if (state.adminTab === "content") {
      panel = `
        <div class="grid grid-cols-1 lg-grid-2 gap-4">
          <div class="ui-card p-6 stack-4">
            <div class="flex items-center justify-between gap-3">
              <div>
                <h2 class="admin-section-title">Assignments (${state.assignments.length})</h2>
                <p class="admin-section-desc">Add, edit, or delete assignment PDFs.</p>
              </div>
              ${window.UI.Button({ label: "Add", variant: "primary", size: "sm", icon: "plus", attrs: 'data-action="open-add-modal"' })}
            </div>
            <div class="admin-scroll-list">
              ${state.assignments.length
                ? state.assignments.map((a) => `
                    <div class="admin-row-item">
                      <div class="min-w-0 flex-1">
                        <div class="text-xs font-semibold text-muted">${esc(a.subjectCode)} • ${esc(a.unit)}</div>
                        <div class="text-sm font-semibold truncate">${esc(a.title)}</div>
                      </div>
                      <div class="flex items-center gap-1 shrink-0">
                        ${window.UI.Button({ variant: "ghost", size: "icon", icon: "pencil", attrs: `data-action="edit-assignment" data-id="${esc(a.id)}" title="Edit assignment" aria-label="Edit assignment"` })}
                        ${window.UI.Button({ variant: "ghost", size: "icon", icon: "trash-2", attrs: `data-action="delete-assignment" data-id="${esc(a.id)}" title="Delete assignment" aria-label="Delete assignment"` })}
                      </div>
                    </div>
                  `).join("")
                : `<div class="text-xs text-muted text-center py-6">No assignments added yet.</div>`}
            </div>
          </div>

          <div class="ui-card p-6 stack-4">
            <div class="flex items-center justify-between gap-3">
              <div>
                <h2 class="admin-section-title">Practicals (${state.practicals.length})</h2>
                <p class="admin-section-desc">Toggle done, edit, or delete practical records.</p>
              </div>
              ${window.UI.Button({ label: "Add", variant: "primary", size: "sm", icon: "plus", attrs: 'data-action="open-add-practical"' })}
            </div>
            <div class="admin-scroll-list">
              ${state.practicals.length
                ? state.practicals.map((p) => `
                    <div class="admin-row-item">
                      <div class="min-w-0 flex-1">
                        <div class="text-xs font-semibold text-muted flex items-center gap-1.5">
                          <span class="prac-status-dot ${p.done ? "is-done" : "is-pending"}"></span>
                          <span>${esc(p.subjectCode)} • ${esc(p.number)}</span>
                        </div>
                        <div class="text-sm font-semibold truncate">${esc(p.title)}</div>
                      </div>
                      <div class="flex items-center gap-1 shrink-0">
                        ${window.UI.Button({ variant: "ghost", size: "icon", icon: "check", className: p.done ? "admin-done-btn" : "", attrs: `data-toggle-prac="${esc(p.id)}" title="${p.done ? "Mark pending" : "Mark done"}" aria-label="Toggle done"` })}
                        ${window.UI.Button({ variant: "ghost", size: "icon", icon: "pencil", attrs: `data-action="edit-practical" data-id="${esc(p.id)}" title="Edit practical" aria-label="Edit practical"` })}
                        ${window.UI.Button({ variant: "ghost", size: "icon", icon: "trash-2", attrs: `data-del-prac="${esc(p.id)}" title="Delete practical" aria-label="Delete practical"` })}
                      </div>
                    </div>
                  `).join("")
                : `<div class="text-xs text-muted text-center py-6">No practicals added yet.</div>`}
            </div>
          </div>
        </div>
      `;
    } else {
      const ghCfg = getGhSyncConfig();
      const ghReady = isGhAutoSyncReady();
      panel = `
        <div class="stack-5">
          <div class="ui-card p-6 stack-4">
            <div class="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <div class="flex items-center gap-2 flex-wrap">
                  <h2 class="admin-section-title">GitHub Live Auto-Sync</h2>
                  ${window.UI.Badge({ label: ghReady ? "Connected" : "Not connected", tone: ghReady ? "success" : "warning", dot: true })}
                </div>
                <p class="admin-section-desc">Automatically upload PDFs to <code>pdfs/</code> and update <code>data.js</code> on <strong>${esc(ghCfg.owner)}/${esc(ghCfg.repo)}</strong> (${esc(ghCfg.branch)}) whenever Admin uploads, edits, or deletes.</p>
              </div>
              <div class="flex items-center gap-2 flex-wrap">
                ${window.UI.Button({ label: ghReady ? "Configure Token" : "Connect GitHub", variant: ghReady ? "secondary" : "primary", size: "sm", icon: "upload-cloud", attrs: 'data-action="open-gh-sync"' })}
                ${ghReady ? window.UI.Button({ label: "Push All to GitHub Now", variant: "primary", size: "sm", icon: "send", attrs: 'data-action="gh-sync-now"' }) : ""}
              </div>
            </div>
          </div>

          <div class="ui-card p-6 stack-4">
            <div>
              <h2 class="admin-section-title">Publish Updates &amp; Full Backup</h2>
              <p class="admin-section-desc">Export your complete edited portal (branding, subjects, assignments, practicals) into a fresh <code>data.js</code> or JSON backup.</p>
            </div>
            <div class="flex items-center gap-3 flex-wrap">
              ${window.UI.Button({ label: "Export Full data.js", variant: "primary", icon: "download", attrs: 'data-action="export-data"' })}
              ${window.UI.Button({ label: "Export Backup JSON", variant: "secondary", icon: "save", attrs: 'data-action="export-json"' })}
              ${window.UI.Button({ label: "Import Backup JSON", variant: "secondary", icon: "upload", attrs: 'data-action="import-json"' })}
            </div>
          </div>

          <div class="danger-zone-card flex items-center justify-between gap-4 flex-wrap">
            <div>
              <h2 class="admin-section-title" style="color:var(--color-danger-text);">Danger Zone</h2>
              <p class="admin-section-desc">Reset only assignments, or wipe branding, subjects, assignments, and practicals back to defaults.</p>
            </div>
            <div class="flex items-center gap-2.5 flex-wrap">
              ${window.UI.Button({ label: "Reset Assignments", variant: "secondary", size: "sm", attrs: 'data-action="reset-data"' })}
              ${window.UI.Button({ label: "Reset Whole Website", variant: "destructive", size: "sm", icon: "trash-2", attrs: 'data-action="reset-all-site"' })}
            </div>
          </div>
        </div>
      `;
    }

    el.innerHTML = `
      <div class="page-header">
        <div>
          <div class="flex items-center gap-2.5 flex-wrap">
            <h1 class="page-title">Admin Site Editor</h1>
            ${window.UI.Badge({ label: "Admin Only", tone: "primary", dot: true })}
          </div>
          <p class="page-subtitle">Edit website branding, theme color, subjects, assignments &amp; practicals.</p>
        </div>
      </div>

      <div class="chip-row">
        ${tabs.map((t) => `
          <button type="button" data-admin-tab="${t.key}" class="filter-chip ${state.adminTab === t.key ? "is-active" : ""}">
            ${window.UI.icon(t.icon, { size: 15 })}
            <span>${t.label}</span>
          </button>
        `).join("")}
      </div>

      ${panel}
    `;

    // Live preview updates as admin types or picks custom color
    document.getElementById("cfgTitle")?.addEventListener("input", (e) => {
      const node = document.getElementById("previewBrandName");
      if (node) node.textContent = e.target.value.trim() || "FreeMarks";
    });
    document.getElementById("cfgAuthor")?.addEventListener("input", (e) => {
      const node = document.getElementById("previewBrandAuthor");
      if (node) node.textContent = e.target.value.trim() || "by Gagan.S";
    });
    document.getElementById("cfgClassCode")?.addEventListener("input", (e) => {
      const node = document.getElementById("previewClassCode");
      if (node) node.textContent = e.target.value.trim() || "FM-CLASS";
    });
    document.getElementById("cfgCustomColor")?.addEventListener("input", (e) => {
      state.siteConfig.primaryColor = e.target.value;
      const pill = document.getElementById("previewActivePill");
      if (pill) pill.style.background = e.target.value;
      const hex = document.getElementById("previewColorHex");
      if (hex) hex.textContent = e.target.value.toUpperCase();
      document.documentElement.style.setProperty("--color-primary", e.target.value);
    });

    document.getElementById("adminBrandingForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      state.siteConfig = {
        ...state.siteConfig,
        title: document.getElementById("cfgTitle").value.trim() || "FreeMarks",
        author: document.getElementById("cfgAuthor").value.trim() || "by Gagan.S",
        tagline: document.getElementById("cfgTagline").value.trim(),
        branchLine: document.getElementById("cfgBranchLine").value.trim(),
        college: document.getElementById("cfgCollege").value.trim(),
        classCode: document.getElementById("cfgClassCode").value.trim() || "FM-CLASS",
        headline: document.getElementById("cfgHeadline").value.trim(),
        primaryColor: document.getElementById("cfgCustomColor").value || state.siteConfig.primaryColor,
        showPracticals: document.getElementById("cfgShowPracticals").checked
      };
      saveSiteConfig();
      window.UI.Toast.success("Website settings saved!");
      renderChrome();
      maybeSyncDataOnlyToGitHub("Update website branding & settings");
    });

    document.getElementById("adminAddSubjectForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const code = document.getElementById("newSubjCode").value.trim().toUpperCase();
      const name = document.getElementById("newSubjName").value.trim();
      const shortName = document.getElementById("newSubjShort").value.trim() || name.split(" ").slice(0, 2).join(" ");
      const semester = document.getElementById("newSubjSem")?.value || "3";
      if (!code || !name) return;
      if (state.subjects.some((s) => s.code === code)) {
        window.UI.Toast.error(`${code} already exists`);
        return;
      }
      state.subjects.push({ code, name, shortName, semester, credits: 4, units: [] });
      saveSubjects();
      applySiteConfigToDom();
      window.UI.Toast.success(`Added subject ${code}`);
      renderAdminEditor();
      maybeSyncDataOnlyToGitHub(`Add subject ${code}`);
    });

    el.querySelectorAll("[data-edit-subject]").forEach((form) => {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const code = form.dataset.editSubject;
        const name = document.getElementById(`sName-${code}`).value.trim();
        const shortName = document.getElementById(`sShort-${code}`).value.trim();
        const semester = document.getElementById(`sSem-${code}`)?.value || getSubjectSemester(code);
        if (!name || !shortName) return;
        state.subjects = state.subjects.map((s) =>
          s.code === code ? { ...s, name, shortName, semester } : s
        );
        saveSubjects();
        applySiteConfigToDom();
        window.UI.Toast.success(`Updated ${code}`);
        maybeSyncDataOnlyToGitHub(`Update subject ${code}`);
      });
    });
  }

  function renderCurrentScreen() {
    if (state.route === "exams") state.route = "home";
    if (state.user && (state.route === "cr" || state.route === "admin") && !isCR()) {
      state.route = "home";
    }
    renderChrome();
    if (!state.user) return;

    const views = ["home", "feed", "assignments", "detail", "practicals", "cr", "admin", "profile"];
    views.forEach((v) => {
      document.getElementById(`view-${v}`)?.classList.toggle("hidden", state.route !== v);
    });

    if (state.route === "home") renderHome();
    else if (state.route === "feed") renderFeed();
    else if (state.route === "assignments") renderAssignments();
    else if (state.route === "detail") renderAssignmentDetail();
    else if (state.route === "practicals") renderPracticals();
    else if (state.route === "cr") renderCRDashboard();
    else if (state.route === "admin") renderAdminEditor();
    else if (state.route === "profile") renderProfile();
  }

  // ---------- CORE MODAL 1: UPLOAD & SHARE ASSIGNMENT ----------
  function openUploadAssignmentModal(opts = {}) {
    const perm = canCurrentUserUpload("assignment");
    if (!perm.allowed) {
      window.UI.Toast.error(perm.reason);
      return;
    }
    let selectedFile = opts.initialFile || null;
    const defSubject = opts.subjectCode || (state.feedSubject !== "ALL" ? state.feedSubject : state.subjects[0]?.code || "CY302");
    const defAsg = opts.assignmentId || "";
    const defCat = opts.category || "solved";

    const dropzone = window.UI.FileDropzone({
      id: "student-upload-dropzone",
      label: "Click to choose a file or drag and drop",
      hint: "PDF, DOCX, PPTX, Images (PNG/JPG) or TXT up to 20 MB",
      onFileSelected: (file) => {
        selectedFile = file;
        const titleInput = modal.element.querySelector("#upTitle");
        if (titleInput && !titleInput.value.trim()) {
          titleInput.value = file.name.replace(/\.[^/.]+$/, "").replace(/[_-]+/g, " ");
        }
      },
      onRemove: () => {
        selectedFile = null;
      }
    });

    const bodyHtml = `
      <form id="studentUploadForm" class="stack-4">
        <div class="grid grid-cols-1 sm-grid-2 gap-3">
          <div class="ui-field">
            <label for="upCategory" class="ui-label">Category</label>
            <select id="upCategory" class="ui-select">
              <option value="solved" ${defCat === "solved" ? "selected" : ""}>Solved Assignment</option>
              <option value="notes" ${defCat === "notes" ? "selected" : ""}>Notes &amp; Summary</option>
              <option value="practical" ${defCat === "practical" ? "selected" : ""}>Practical Lab Record</option>
              <option value="paper" ${defCat === "paper" ? "selected" : ""}>Question Paper</option>
            </select>
          </div>
          <div class="ui-field">
            <label for="upSubject" class="ui-label">Subject</label>
            <select id="upSubject" class="ui-select">
              ${state.subjects.map((s) => `<option value="${s.code}" ${defSubject === s.code ? "selected" : ""}>${s.code} — ${esc(s.shortName)}</option>`).join("")}
            </select>
          </div>
        </div>

        <div class="stack-2">
          <div class="ui-label">Attach File</div>
          ${dropzone.html}
          ${window.UI.Input({
            id: "upExternalUrl",
            label: "Or paste a Drive / external link",
            placeholder: "https://drive.google.com/file/d/..."
          })}
        </div>

        ${window.UI.Input({
          id: "upTitle",
          label: "Title",
          value: opts.suggestedTitle || "",
          placeholder: "e.g. AES-128 & Block Cipher Modes Solution",
          required: true
        })}

        <div class="ui-field">
          <label for="upLinkedAsg" class="ui-label">Link to Official Assignment <span class="text-muted font-medium">(optional — auto marks Submitted)</span></label>
          <select id="upLinkedAsg" class="ui-select">
            <option value="">None — General Class Share</option>
            ${state.assignments.map((a) => `<option value="${esc(a.id)}" ${defAsg === a.id ? "selected" : ""}>${esc(a.subjectCode)} — ${esc(a.unit)}${a.title ? ` (${esc(a.title)})` : ""}</option>`).join("")}
          </select>
        </div>

        ${window.UI.Input({
          id: "upDesc",
          type: "textarea",
          label: "Short Note",
          placeholder: "Briefly describe what's inside (e.g. step-by-step proofs, neat diagrams)..."
        })}

        <div class="grid grid-cols-1 sm-grid-2 gap-3">
          ${window.UI.Input({ id: "upName", label: "Your Name", value: currentUserName(), required: true })}
          ${window.UI.Input({ id: "upRoll", label: "Roll No. (optional)", value: state.user?.rollNo || "", placeholder: "0103CY241001" })}
        </div>

        <div class="text-xs text-muted flex items-start gap-2 p-3 rounded-lg bg-subtle">
          ${window.UI.icon("info", { size: 14 })}
          <span>Uploaded files are saved in your browser storage for instant offline viewing. Use a Google Drive link or CR JSON export to sync across separate devices.</span>
        </div>
      </form>
    `;

    const footerHtml = `
      ${window.UI.Button({ label: "Cancel", variant: "ghost", attrs: "data-modal-close" })}
      ${window.UI.Button({ label: "Publish", variant: "primary", type: "submit", icon: "upload", attrs: 'form="studentUploadForm"' })}
    `;

    const modal = window.UI.Modal.open({
      id: "student-upload-modal",
      title: "Upload",
      subtitle: "Share your file with your class",
      bodyHtml,
      footerHtml
    });

    dropzone.bind(modal.element);
    if (opts.initialFile) {
      dropzone.setFile(opts.initialFile);
    }

    modal.element.querySelector("#studentUploadForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const externalUrl = modal.element.querySelector("#upExternalUrl").value.trim();
      if (!selectedFile && !externalUrl) {
        window.UI.Toast.error("Please attach a file or paste a link first.");
        return;
      }

      const id = `sub-${Date.now()}`;
      let fileBlobKey = null;
      let fileName = "";
      let fileSize = "";
      let fileType = "pdf";

      if (selectedFile) {
        const sizeErr = validateGhUploadFile(selectedFile);
        if (sizeErr && isCR() && isGhAutoSyncReady()) {
          window.UI.Toast.error(sizeErr);
          return;
        }
        fileBlobKey = `upload-${id}`;
        fileName = selectedFile.name;
        fileSize = formatFileSize(selectedFile.size);
        fileType = detectFileType(fileName, "");
        try {
          await savePdfBlob(fileBlobKey, selectedFile);
        } catch (_) {
          window.UI.Toast.error("Could not store file in browser storage (file may be too large).");
          return;
        }
      } else {
        fileName = externalUrl.split("/").pop()?.split("?")[0] || "Shared Link";
        fileType = detectFileType(fileName, externalUrl);
        fileSize = fileType === "drive" ? "Google Drive" : "External link";
      }

      const linkedId = modal.element.querySelector("#upLinkedAsg").value;
      const uploaderName = modal.element.querySelector("#upName").value.trim() || currentUserName();
      const rollNo = modal.element.querySelector("#upRoll").value.trim();

      const newSub = {
        id,
        ownerId: "me",
        subjectCode: modal.element.querySelector("#upSubject").value,
        semester: getSubjectSemester(modal.element.querySelector("#upSubject").value),
        assignmentId: linkedId,
        category: modal.element.querySelector("#upCategory").value,
        title: modal.element.querySelector("#upTitle").value.trim(),
        description: modal.element.querySelector("#upDesc").value.trim(),
        uploaderName,
        rollNo,
        uploadedAt: new Date().toISOString(),
        fileName,
        fileType,
        fileSize,
        fileUrl: selectedFile ? "" : externalUrl,
        fileBlobKey,
        visibility: "public",
        helpfulCount: 0,
        comments: []
      };

      state.sharedSubmissions.unshift(newSub);
      saveSharedSubmissions();

      // Update linked official assignment submission state too
      if (linkedId) {
        state.submittedIds.add(linkedId);
        saveSubmitted();
        const prev = state.submissionsLog[linkedId] || [];
        state.submissionsLog[linkedId] = [
          { fileName, sizeLabel: fileSize || "Uploaded", timestamp: newSub.uploadedAt, blobKey: fileBlobKey },
          ...prev
        ];
        saveSubmissionsLog();
      }

      modal.close();
      if (isCR() && isGhAutoSyncReady()) {
        if (selectedFile) {
          window.UI.Toast.info("Saved locally — uploading file to GitHub...");
          maybeSyncFileAndDataToGitHub({
            file: selectedFile,
            prefix: `${newSub.subjectCode}_${id}`,
            commitMsg: `Upload ${newSub.title} (${fileName})`,
            onRepoPath: (repoPath) => {
              state.sharedSubmissions = state.sharedSubmissions.map((s) =>
                s.id === id ? { ...s, fileUrl: repoPath } : s
              );
              saveSharedSubmissions();
            }
          });
        } else {
          window.UI.Toast.info("Saved locally — syncing to GitHub...");
          maybeSyncDataOnlyToGitHub(`Add shared link: ${newSub.title}`);
        }
      } else if (isCR()) {
        const msg = "Saved locally only — connect GitHub Sync to publish for everyone.";
        window.UI.Toast.info(msg);
        showLocalOnlyBanner(msg);
      } else {
        const msg = selectedFile
          ? "Saved in this browser only — paste a Google Drive link or ask Admin to publish for everyone."
          : "Saved in this browser only — ask Admin to sync if you want everyone to see this link.";
        window.UI.Toast.info(msg);
      }

      if (state.route === "home" || state.route === "assignments") {
        navigate("feed");
      } else {
        renderCurrentScreen();
      }
    });
  }

  // ---------- CORE MODAL 2: DOCUMENT READER / PEER VIEWER ----------
  async function openSubmissionViewerModal(id) {
    const sub = state.sharedSubmissions.find((s) => s.id === id);
    if (!sub) return;

    const resolved = await resolveResourceHref(sub);
    const subj = getSubject(sub.subjectCode);
    const cat = CATEGORY_META[sub.category] || CATEGORY_META.solved;
    const isHelpful = state.helpfulIds.has(sub.id);
    const isSaved = state.bookmarkIds.has(sub.id);
    const linkedAsg = sub.assignmentId ? state.assignments.find((a) => a.id === sub.assignmentId) : null;
    const related = visibleSharedSubmissions().filter((s) => s.subjectCode === sub.subjectCode && s.id !== sub.id).slice(0, 3);

    let previewHtml = "";
    if (!resolved) {
      previewHtml = `
        <div class="p-8 text-center stack-3" style="max-width:360px;">
          <div class="empty-state-icon" style="margin:0 auto;">${window.UI.icon("alert-circle", { size: 22 })}</div>
          <div class="text-sm font-bold">File unavailable</div>
          <div class="text-xs text-muted">The attachment could not be loaded from local storage.</div>
        </div>
      `;
    } else if (resolved.fileType === "pdf" || resolved.fileType === "drive") {
      previewHtml = `<iframe src="${esc(resolved.viewUrl)}" title="${esc(sub.title)}" class="reader-iframe"></iframe>`;
    } else if (resolved.fileType === "img") {
      previewHtml = `<img src="${esc(resolved.viewUrl)}" alt="${esc(sub.title)}" class="reader-image" />`;
    } else if (resolved.fileType === "txt" && resolved.blob) {
      const txt = await resolved.blob.text();
      previewHtml = `<pre class="font-mono text-xs leading-relaxed p-6" style="width:100%;height:100%;overflow:auto;margin:0;white-space:pre-wrap;color:var(--text-primary);background:var(--bg-card);">${esc(txt.slice(0, 40000))}</pre>`;
    } else {
      previewHtml = `
        <div class="ui-card p-8 text-center stack-3" style="max-width:380px;margin:24px;">
          <div class="empty-state-icon" style="margin:0 auto;">${window.UI.icon("file", { size: 22 })}</div>
          <div class="text-base font-bold">${esc(resolved.fileName)}</div>
          <div class="text-xs text-muted">Inline preview isn’t available for this format. Open or download the file to view it in full.</div>
          <div class="flex items-center justify-center gap-2 pt-2">
            <a href="${esc(resolved.viewUrl)}" target="_blank" rel="noopener" class="ui-btn ui-btn-secondary ui-btn-sm">${window.UI.icon("external-link", { size: 14 })}<span>Open</span></a>
            <a href="${esc(resolved.downloadUrl)}" download="${esc(resolved.fileName)}" class="ui-btn ui-btn-primary ui-btn-sm">${window.UI.icon("download", { size: 14 })}<span>Download</span></a>
          </div>
        </div>
      `;
    }

    const renderCommentsHtml = () => {
      const comments = sub.comments || [];
      if (!comments.length) {
        return `<p class="text-xs text-muted">No comments yet. Leave a quick note or thank the uploader.</p>`;
      }
      return comments.map((c) => `
        <div class="comment-item">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-bold">${esc(c.author)}</span>
            <span class="text-xs text-muted">${esc(formatRelativeTime(c.time))}</span>
          </div>
          <p class="text-xs text-secondary leading-relaxed">${esc(c.text)}</p>
        </div>
      `).join("");
    };

    const headerActions = `
      <button type="button" id="readerHelpfulBtn" class="icon-pill-btn ${isHelpful ? "is-active" : ""}" style="border:1px solid var(--border-color);">
        ${window.UI.icon("thumbs-up", { size: 14, fill: isHelpful ? "currentColor" : "none" })}
        <span id="readerHelpfulCount">${(sub.helpfulCount || 0) + (isHelpful ? 1 : 0)}</span>
      </button>
      <button type="button" id="readerBookmarkBtn" class="icon-pill-btn ${isSaved ? "is-saved" : ""}" style="border:1px solid var(--border-color);" aria-label="Save">
        ${window.UI.icon("bookmark", { size: 14, fill: isSaved ? "currentColor" : "none" })}
      </button>
      ${resolved ? `
        <a href="${esc(resolved.viewUrl)}" target="_blank" rel="noopener" class="ui-btn ui-btn-secondary ui-btn-sm">
          ${window.UI.icon("external-link", { size: 14 })}
          <span class="topbar-upload-label">Open</span>
        </a>
        <a href="${esc(resolved.downloadUrl)}" download="${esc(resolved.fileName)}" class="ui-btn ui-btn-primary ui-btn-sm">
          ${window.UI.icon("download", { size: 14 })}
          <span>Download</span>
        </a>
      ` : ""}
    `;

    const modal = window.UI.Modal.open({
      id: "submission-reader-modal",
      title: esc(sub.title),
      subtitle: `${esc(sub.uploaderName)}${sub.rollNo ? ` (${esc(sub.rollNo)})` : ""} • ${esc(formatRelativeTime(sub.uploadedAt))} • ${esc(subj.name)}`,
      badgeHtml: `${subjectChipHtml(sub.subjectCode)} ${window.UI.Badge({ label: cat.label, tone: cat.tone })} ${fileTypeBadgeHtml(sub.fileType || detectFileType(sub.fileName, sub.fileUrl))}`,
      headerActions,
      size: "xl",
      flushBody: true,
      onClose: revokeObjectUrls,
      bodyHtml: `
        <div class="reader-layout">
          <div class="reader-canvas">${previewHtml}</div>
          <aside class="reader-sidebar">
            <div class="stack-2">
              <div class="text-xs font-bold uppercase text-muted" style="letter-spacing:0.04em;">Details</div>
              ${sub.description ? `<p class="text-sm text-secondary leading-relaxed">${esc(sub.description)}</p>` : `<p class="text-xs text-muted">No description provided.</p>`}
              <div class="p-3 rounded-lg bg-subtle border stack-1 text-xs">
                <div class="flex justify-between gap-2"><span class="text-muted">File</span><span class="font-mono truncate">${esc(sub.fileName || "Link")}</span></div>
                <div class="flex justify-between gap-2"><span class="text-muted">Size</span><span>${esc(sub.fileSize || "—")}</span></div>
                <div class="flex justify-between gap-2"><span class="text-muted">Access</span><span>${sub.visibility === "private" ? "Private Draft" : "Public to Class"}</span></div>
              </div>
              ${linkedAsg ? `
                <button type="button" id="readerJumpAsg" class="ui-btn ui-btn-secondary ui-btn-sm w-full" style="justify-content:space-between;">
                  <span class="truncate">${esc(linkedAsg.subjectCode)} • ${esc(linkedAsg.unit)}</span>
                  ${window.UI.icon("arrow-up-right", { size: 14 })}
                </button>
              ` : ""}
            </div>

            <div class="stack-3 pt-3 border-t">
              <div class="flex items-center justify-between">
                <div class="text-xs font-bold uppercase text-muted" style="letter-spacing:0.04em;">Comments</div>
                <span id="readerCommentCount" class="text-xs text-muted">${(sub.comments || []).length}</span>
              </div>
              <div id="readerCommentsList" class="stack-2">${renderCommentsHtml()}</div>
              <form id="readerCommentForm" class="flex gap-2">
                <input id="readerCommentInput" type="text" class="ui-input" style="min-height:36px;" placeholder="Add a helpful comment..." required />
                <button type="submit" class="ui-btn ui-btn-primary ui-btn-sm ui-btn-icon" aria-label="Post comment">
                  ${window.UI.icon("send", { size: 14 })}
                </button>
              </form>
            </div>

            ${related.length ? `
              <div class="stack-2 pt-3 border-t">
                <div class="text-xs font-bold uppercase text-muted" style="letter-spacing:0.04em;">More in ${esc(sub.subjectCode)}</div>
                ${related.map((r) => `
                  <button type="button" data-reader-jump="${esc(r.id)}" class="p-2.5 rounded-lg bg-subtle border text-left w-full" style="cursor:pointer;">
                    <div class="text-xs font-semibold truncate" style="color:var(--text-primary);">${esc(r.title)}</div>
                    <div class="text-xs text-muted truncate">${esc(r.uploaderName)} • ${esc(formatRelativeTime(r.uploadedAt))}</div>
                  </button>
                `).join("")}
              </div>
            ` : ""}
          </aside>
        </div>
      `
    });

    modal.element.querySelector("#readerHelpfulBtn")?.addEventListener("click", () => {
      toggleHelpful(sub.id);
      const nowActive = state.helpfulIds.has(sub.id);
      const btn = modal.element.querySelector("#readerHelpfulBtn");
      btn.classList.toggle("is-active", nowActive);
      btn.innerHTML = `${window.UI.icon("thumbs-up", { size: 14, fill: nowActive ? "currentColor" : "none" })}<span>${(sub.helpfulCount || 0) + (nowActive ? 1 : 0)}</span>`;
    });

    modal.element.querySelector("#readerBookmarkBtn")?.addEventListener("click", () => {
      toggleBookmark(sub.id);
      const nowSaved = state.bookmarkIds.has(sub.id);
      const btn = modal.element.querySelector("#readerBookmarkBtn");
      btn.classList.toggle("is-saved", nowSaved);
      btn.innerHTML = window.UI.icon("bookmark", { size: 14, fill: nowSaved ? "currentColor" : "none" });
    });

    modal.element.querySelector("#readerJumpAsg")?.addEventListener("click", () => {
      modal.close();
      navigate("detail", linkedAsg.id);
    });

    modal.element.querySelectorAll("[data-reader-jump]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextId = btn.dataset.readerJump;
        modal.close();
        openSubmissionViewerModal(nextId);
      });
    });

    modal.element.querySelector("#readerCommentForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const input = modal.element.querySelector("#readerCommentInput");
      const text = input.value.trim();
      if (!text) return;
      sub.comments = sub.comments || [];
      sub.comments.push({ author: currentUserName(), text, time: new Date().toISOString() });
      saveSharedSubmissions();
      input.value = "";
      modal.element.querySelector("#readerCommentsList").innerHTML = renderCommentsHtml();
      modal.element.querySelector("#readerCommentCount").textContent = String(sub.comments.length);
      if (state.route === "feed") renderFeedResults();
      else if (state.route === "home") renderHome();
      window.UI.Toast.success("Comment posted");
    });
  }

  function toggleHelpful(id) {
    if (state.helpfulIds.has(id)) state.helpfulIds.delete(id);
    else state.helpfulIds.add(id);
    saveHelpful();
    if (state.route === "feed") renderFeedResults();
    else if (state.route === "home") renderHome();
    else if (state.route === "detail") renderAssignmentDetail();
  }

  function toggleBookmark(id) {
    if (state.bookmarkIds.has(id)) {
      state.bookmarkIds.delete(id);
      window.UI.Toast.info("Removed from Saved");
    } else {
      state.bookmarkIds.add(id);
      window.UI.Toast.success("Saved to bookmarks");
    }
    saveBookmarks();
    if (state.route === "feed") renderFeedResults();
    else if (state.route === "home") renderHome();
    else if (state.route === "detail") renderAssignmentDetail();
  }

  // ---------- Question Paper PDF Modal ----------
  async function openPdfModal(id) {
    const a = state.assignments.find((x) => x.id === id);
    if (!a) return;
    const resolved = await resolveResourceHref(a);
    if (!resolved) {
      window.UI.Toast.error("No PDF attached to this assignment yet.");
      return;
    }
    const subj = getSubject(a.subjectCode);
    window.UI.Modal.open({
      id: "pdf-preview-modal",
      title: esc(`${a.unit}${a.title ? ` — ${a.title}` : ""}`),
      subtitle: `Due: ${formatDate(a.dueDate)} • ${esc(subj.name)}`,
      badgeHtml: subjectChipHtml(a.subjectCode),
      size: "lg",
      flushBody: true,
      onClose: revokeObjectUrls,
      headerActions: `
        <a href="${esc(resolved.viewUrl)}" target="_blank" rel="noopener" class="ui-btn ui-btn-secondary ui-btn-sm">${window.UI.icon("external-link", { size: 14 })}<span>Open</span></a>
        <a href="${esc(resolved.downloadUrl)}" download="${esc(resolved.fileName)}" class="ui-btn ui-btn-primary ui-btn-sm">${window.UI.icon("download", { size: 14 })}<span>Download</span></a>
      `,
      bodyHtml: `<iframe src="${esc(resolved.viewUrl)}" title="Assignment PDF" class="reader-iframe" style="flex:1;"></iframe>`
    });
  }

  // ---------- Command Palette (Ctrl+K) ----------
  function openCommandPalette() {
    const items = [
      { label: "Upload Assignment", hint: "Share file with class", icon: "upload", run: () => openUploadAssignmentModal() },
      { label: "Open Class Feed", hint: "View classmates’ uploads", icon: "users", run: () => navigate("feed") },
      { label: "Overview Home", hint: "Dashboard", icon: "home", run: () => navigate("home") },
      { label: "Assignments", hint: "Deadlines & question papers", icon: "file-text", run: () => navigate("assignments") },
      { label: "Practical Records", hint: "Lab PDFs", icon: "flask-conical", run: () => navigate("practicals") },
      { label: "Subject Syllabus", hint: "All 5 units", icon: "book-open", run: () => openSyllabusModal("CY301") },
      { label: "Toggle Light / Dark Mode", hint: "Appearance", icon: "sun", run: () => applyTheme(document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark") },
      ...state.subjects.map((s) => ({
        label: `Filter Class Feed: ${s.code}`,
        hint: s.shortName,
        icon: "search",
        run: () => {
          state.feedSubject = s.code;
          navigate("feed");
        }
      }))
    ];

    const modal = window.UI.Modal.open({
      id: "cmd-palette-modal",
      title: "Quick Jump",
      subtitle: "Search pages, subjects, or actions (Ctrl+K)",
      bodyHtml: `
        <div class="stack-3">
          <input id="cmdSearchInput" type="search" class="ui-input" placeholder="Type upload, feed, CY302, dark..." autofocus />
          <div id="cmdResultsList" class="stack-1" style="max-height:300px;overflow-y:auto;"></div>
        </div>
      `
    });

    const input = modal.element.querySelector("#cmdSearchInput");
    const listEl = modal.element.querySelector("#cmdResultsList");

    function drawList(q = "") {
      const needle = q.trim().toLowerCase();
      const matched = items.filter((it) => !needle || `${it.label} ${it.hint}`.toLowerCase().includes(needle));
      listEl.innerHTML = matched.length
        ? matched.map((it, idx) => `
          <button type="button" data-cmd-idx="${idx}" class="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg border bg-subtle text-left" style="cursor:pointer;">
            <span class="flex items-center gap-2.5 min-w-0">
              <span style="color:var(--color-primary);display:inline-flex;">${window.UI.icon(it.icon, { size: 16 })}</span>
              <span class="text-sm font-medium truncate" style="color:var(--text-primary);">${esc(it.label)}</span>
            </span>
            <span class="text-xs text-muted shrink-0">${esc(it.hint)}</span>
          </button>
        `).join("")
        : `<div class="text-xs text-muted text-center py-6">No matching commands</div>`;

      listEl.querySelectorAll("[data-cmd-idx]").forEach((btn, idx) => {
        btn.addEventListener("click", () => {
          modal.close();
          matched[idx].run();
        });
      });
    }

    drawList("");
    input.addEventListener("input", () => drawList(input.value));
    setTimeout(() => input.focus(), 30);
  }

  // ---------- CR Modals: Official Assignment & Practical ----------
  function openAssignmentFormModal(editItem = null) {
    let selectedFile = null;
    const defSubject = editItem?.subjectCode || (state.filterSubject !== "ALL" ? state.filterSubject : "CY302");
    const opts = ["Assignment 1", "Assignment 2", "Assignment 3", "Assignment 4"];
    const defUnit = editItem?.unit || "Assignment 1";
    const defDate = editItem?.dueDate ? editItem.dueDate.slice(0, 10) : new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);

    const dropzone = window.UI.FileDropzone({
      id: "cr-pdf-dropzone",
      hint: "Attach official question PDF",
      currentFileName: editItem?.pdfName || "",
      onFileSelected: (f) => { selectedFile = f; },
      onRemove: () => { selectedFile = null; }
    });

    const modal = window.UI.Modal.open({
      id: "cr-form-modal",
      title: editItem ? "Edit Assignment" : "Add Official Assignment",
      subtitle: "Appears on the Assignments board for all students",
      bodyHtml: `
        <form id="crAssignmentForm" class="stack-4">
          <div class="grid grid-cols-1 sm-grid-2 gap-3">
            <div class="ui-field">
              <label for="crSubject" class="ui-label">Subject</label>
              <select id="crSubject" class="ui-select">
                ${state.subjects.map((s) => `<option value="${s.code}" ${defSubject === s.code ? "selected" : ""}>${s.code} — ${esc(s.shortName)}</option>`).join("")}
              </select>
            </div>
            ${window.UI.Input({ id: "crDueDate", type: "date", label: "Due Date", value: defDate, required: true })}
          </div>
          <div class="ui-field">
            <label for="crUnit" class="ui-label">Assignment Name</label>
            <input id="crUnit" type="text" class="ui-input" value="${esc(defUnit)}" placeholder="e.g. Assignment 1 or Custom Name" required />
            <div class="chip-row mt-1.5">
              ${opts.map((o) => `<button type="button" data-unit-preset="${esc(o)}" class="filter-chip ${defUnit === o ? "is-active" : ""}" style="min-height:28px;padding:0 10px;font-size:11.5px;">${o}</button>`).join("")}
            </div>
          </div>
          ${window.UI.Input({ id: "crTitle", label: "Title / Topic", value: editItem?.title || "", placeholder: "e.g. AES & Block Cipher Modes" })}
          <div class="stack-2 pt-2 border-t">
            <div class="ui-label">Question PDF</div>
            ${dropzone.html}
            ${window.UI.Input({ id: "crPdfUrl", label: "Or PDF URL / Google Drive Link", value: editItem?.pdfUrl || "", placeholder: "pdfs/CY302_Assignment_1.pdf" })}
          </div>
          <div class="flex justify-end gap-2 pt-2">
            ${window.UI.Button({ label: "Cancel", variant: "ghost", attrs: "data-modal-close" })}
            ${window.UI.Button({ label: editItem ? "Save Changes" : "Publish", variant: "primary", type: "submit" })}
          </div>
        </form>
      `
    });
    dropzone.bind(modal.element);

    const unitInput = modal.element.querySelector("#crUnit");
    const syncUnitChips = () => {
      const val = unitInput.value.trim();
      modal.element.querySelectorAll("[data-unit-preset]").forEach((btn) => {
        btn.classList.toggle("is-active", btn.dataset.unitPreset === val);
      });
    };
    unitInput?.addEventListener("input", syncUnitChips);
    modal.element.querySelectorAll("[data-unit-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        unitInput.value = btn.dataset.unitPreset;
        syncUnitChips();
      });
    });

    modal.element.querySelector("#crAssignmentForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const id = editItem ? editItem.id : `asg-${Date.now()}`;
      let pdfBlobKey = editItem?.pdfBlobKey || null;
      let pdfName = editItem?.pdfName || "";
      const pdfUrl = modal.element.querySelector("#crPdfUrl").value.trim();

      if (selectedFile) {
        const sizeErr = validateGhUploadFile(selectedFile);
        if (sizeErr && isCR() && isGhAutoSyncReady()) {
          window.UI.Toast.error(sizeErr);
          return;
        }
        pdfBlobKey = `pdf-${id}`;
        pdfName = selectedFile.name;
        try {
          await savePdfBlob(pdfBlobKey, selectedFile);
        } catch (_) {
          window.UI.Toast.error("Could not store PDF in browser storage (file may be too large).");
          return;
        }
      } else if (pdfUrl && !pdfName) {
        pdfName = pdfUrl.split("/").pop() || `${id}.pdf`;
      }

      const subjectCode = modal.element.querySelector("#crSubject").value;
      const record = {
        id,
        subjectCode,
        unit: modal.element.querySelector("#crUnit").value.trim() || "Assignment 1",
        title: modal.element.querySelector("#crTitle").value.trim(),
        description: editItem?.description || "",
        dueDate: `${modal.element.querySelector("#crDueDate").value.slice(0, 10)}T10:00`,
        marks: editItem?.marks || 10,
        pdfUrl: selectedFile ? "" : pdfUrl,
        pdfName,
        pdfBlobKey,
        createdAt: editItem?.createdAt || new Date().toISOString()
      };

      if (editItem) state.assignments = state.assignments.map((x) => (x.id === id ? record : x));
      else state.assignments.unshift(record);
      saveAssignments();
      upsertCrFeedEntry({
        sourceId: id,
        subjectCode: record.subjectCode,
        assignmentId: id,
        category: "paper",
        title: `${record.unit}${record.title ? ` — ${record.title}` : ""}`,
        description: record.dueDate ? `Due ${record.dueDate.slice(0, 10)}` : "",
        file: selectedFile,
        fileUrl: record.pdfUrl,
        fileName: record.pdfName,
        fileBlobKey: record.pdfBlobKey
      });
      if (state.route === "cr") state.crTab = "assignments";
      modal.close();
      const whereMsg = (selectedFile || record.pdfUrl || record.pdfBlobKey)
        ? `${record.subjectCode} ${record.unit} published to Dashboard & Assignments`
        : `${record.subjectCode} ${record.unit} saved in Assignments tab`;
      if (isCR() && isGhAutoSyncReady()) {
        if (selectedFile) {
          window.UI.Toast.info(`${whereMsg} — uploading PDF to GitHub...`);
          maybeSyncFileAndDataToGitHub({
            file: selectedFile,
            prefix: `${record.subjectCode}_${id}`,
            commitMsg: `${editItem ? "Update" : "Add"} assignment ${record.subjectCode} ${record.unit}`,
            actionRoute: state.route === "assignments" ? "" : "assignments",
            onRepoPath: (repoPath) => {
              state.assignments = state.assignments.map((x) => (x.id === id ? { ...x, pdfUrl: repoPath } : x));
              saveAssignments();
              state.sharedSubmissions = state.sharedSubmissions.map((s) => (s.id === `cr-${id}` ? { ...s, fileUrl: repoPath } : s));
              saveSharedSubmissions();
            }
          });
        } else {
          window.UI.Toast.success(whereMsg);
          maybeSyncDataOnlyToGitHub(`${editItem ? "Update" : "Add"} assignment ${record.subjectCode} ${record.unit}`, {
            actionRoute: state.route === "assignments" ? "" : "assignments"
          });
        }
      } else {
        const localMsg = `${whereMsg} (saved locally only — connect GitHub Sync to publish for everyone).`;
        window.UI.Toast.info(localMsg);
        showLocalOnlyBanner(localMsg, { actionRoute: state.route === "assignments" ? "" : "assignments" });
      }
      renderCurrentScreen();
    });
  }

  function openPracticalFormModal(editItem = null) {
    let selectedFile = null;
    const defSubject = editItem?.subjectCode || "CY302";
    const dropzone = window.UI.FileDropzone({
      id: "cr-prac-dropzone",
      hint: "Attach completed Practical PDF",
      currentFileName: editItem?.pdfName || "",
      onFileSelected: (f) => { selectedFile = f; },
      onRemove: () => { selectedFile = null; }
    });

    const modal = window.UI.Modal.open({
      id: "cr-prac-modal",
      title: editItem ? "Edit Practical" : "Add Practical Record",
      subtitle: "Manage lab records and PDFs",
      bodyHtml: `
        <form id="crPracticalForm" class="stack-4">
          <div class="grid grid-cols-1 sm-grid-2 gap-3">
            <div class="ui-field">
              <label for="pracSubject" class="ui-label">Subject</label>
              <select id="pracSubject" class="ui-select">
                ${state.subjects.map((s) => `<option value="${s.code}" ${defSubject === s.code ? "selected" : ""}>${s.code} — ${esc(s.shortName)}</option>`).join("")}
              </select>
            </div>
            ${window.UI.Input({ id: "pracNumber", label: "Number", value: editItem?.number || "Practical 03", required: true })}
          </div>
          ${window.UI.Input({ id: "pracTitle", label: "Title", value: editItem?.title || "", required: true })}
          ${window.UI.Input({ id: "pracAim", type: "textarea", label: "Aim / Summary", value: editItem?.aim || "" })}
          ${dropzone.html}
          ${window.UI.Input({ id: "pracPdfUrl", label: "Or PDF Path / Link", value: editItem?.pdfUrl || "" })}
          <div class="flex justify-end gap-2 pt-2">
            ${window.UI.Button({ label: "Cancel", variant: "ghost", attrs: "data-modal-close" })}
            ${window.UI.Button({ label: "Save Practical", variant: "primary", type: "submit" })}
          </div>
        </form>
      `
    });
    dropzone.bind(modal.element);

    modal.element.querySelector("#crPracticalForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const id = editItem ? editItem.id : `prac-${Date.now()}`;
      let pdfBlobKey = editItem?.pdfBlobKey || null;
      let pdfName = editItem?.pdfName || "";
      const pdfUrl = modal.element.querySelector("#pracPdfUrl").value.trim();

      if (selectedFile) {
        const sizeErr = validateGhUploadFile(selectedFile);
        if (sizeErr && isCR() && isGhAutoSyncReady()) {
          window.UI.Toast.error(sizeErr);
          return;
        }
        pdfBlobKey = `prac-${id}`;
        pdfName = selectedFile.name;
        try {
          await savePdfBlob(pdfBlobKey, selectedFile);
        } catch (_) {
          window.UI.Toast.error("Could not store PDF in browser storage (file may be too large).");
          return;
        }
      } else if (pdfUrl && !pdfName) {
        pdfName = pdfUrl.split("/").pop() || `${id}.pdf`;
      }

      const hasPdf = Boolean(pdfBlobKey || pdfUrl);
      const record = {
        id,
        subjectCode: modal.element.querySelector("#pracSubject").value,
        number: modal.element.querySelector("#pracNumber").value.trim() || "Practical",
        title: modal.element.querySelector("#pracTitle").value.trim(),
        aim: modal.element.querySelector("#pracAim").value.trim(),
        done: editItem ? (editItem.done || hasPdf) : hasPdf,
        pdfUrl: selectedFile ? "" : pdfUrl,
        pdfName,
        pdfBlobKey,
        completedDate: hasPdf ? (editItem?.completedDate || new Date().toISOString().slice(0, 10)) : ""
      };
      if (editItem) state.practicals = state.practicals.map((p) => (p.id === id ? record : p));
      else state.practicals.unshift(record);
      savePracticals();
      upsertCrFeedEntry({
        sourceId: id,
        subjectCode: record.subjectCode,
        assignmentId: "",
        category: "practical",
        title: `${record.number}${record.title ? ` — ${record.title}` : ""}`,
        description: record.aim || "",
        file: selectedFile,
        fileUrl: record.pdfUrl,
        fileName: record.pdfName,
        fileBlobKey: record.pdfBlobKey
      });
      modal.close();
      if (isCR() && isGhAutoSyncReady()) {
        if (selectedFile) {
          window.UI.Toast.info("Saved locally — uploading practical PDF to GitHub...");
          maybeSyncFileAndDataToGitHub({
            file: selectedFile,
            prefix: `${record.subjectCode}_${id}`,
            commitMsg: `${editItem ? "Update" : "Add"} practical ${record.subjectCode} ${record.number}`,
            onRepoPath: (repoPath) => {
              state.practicals = state.practicals.map((p) => (p.id === id ? { ...p, pdfUrl: repoPath } : p));
              savePracticals();
              state.sharedSubmissions = state.sharedSubmissions.map((s) => (s.id === `cr-${id}` ? { ...s, fileUrl: repoPath } : s));
              saveSharedSubmissions();
            }
          });
        } else {
          maybeSyncDataOnlyToGitHub(`${editItem ? "Update" : "Add"} practical ${record.subjectCode} ${record.number}`);
        }
      } else if (isCR()) {
        const msg = "Saved locally only — connect GitHub Sync to publish for everyone.";
        window.UI.Toast.info(msg);
        showLocalOnlyBanner(msg);
      } else {
        window.UI.Toast.info("Saved in this browser only.");
      }
      renderCurrentScreen();
    });
  }

  function openSyllabusModal(initialCode = "CY301") {
    function buildHtml(code) {
      const subj = getSubject(code);
      return `
        <div class="stack-4">
          <div class="chip-row">
            ${state.subjects.map((s) => `<button type="button" data-syl-code="${s.code}" class="filter-chip ${s.code === code ? "is-active" : ""}">${s.code}</button>`).join("")}
          </div>
          <div>
            <div class="text-sm font-bold">${esc(subj.name)}</div>
            <div class="text-xs text-muted">${esc(subj.code)} • ${subj.credits} Credits</div>
          </div>
          <div class="stack-2">
            ${(subj.units || []).map((u) => `
              <div class="p-3 rounded-lg bg-subtle border stack-1">
                <div class="text-sm font-semibold" style="color:var(--color-primary);">${esc(u.title)}</div>
                <div class="text-xs text-muted leading-relaxed">${esc(u.topics)}</div>
              </div>
            `).join("") || `<p class="text-xs text-muted">No syllabus units listed yet.</p>`}
          </div>
        </div>
      `;
    }

    const modal = window.UI.Modal.open({
      id: "syllabus-modal",
      title: "Subject Syllabus",
      subtitle: "Updated unit-wise syllabus • Units I–V",
      bodyHtml: buildHtml(initialCode)
    });

    modal.element.addEventListener("click", (e) => {
      const tab = e.target.closest("[data-syl-code]");
      if (tab) {
        modal.element.querySelector(".ui-modal-body").innerHTML = buildHtml(tab.dataset.sylCode);
      }
    });
  }

  // ---------- Export & GitHub Live Sync Helpers ----------
  function buildExportPayload(versionOverride = "") {
    return {
      dataVersion: versionOverride || new Date().toISOString(),
      meta: {
        ...(window.LNCT_DATA?.meta || {}),
        title: state.siteConfig.title,
        author: state.siteConfig.author,
        tagline: state.siteConfig.tagline,
        headline: state.siteConfig.headline,
        college: state.siteConfig.college,
        classCode: state.siteConfig.classCode,
        primaryColor: state.siteConfig.primaryColor,
        showPracticals: state.siteConfig.showPracticals !== false
      },
      subjects: state.subjects,
      assignments: state.assignments.map((a) => {
        const c = { ...a };
        delete c.pdfBlobKey;
        return c;
      }),
      practicals: state.practicals.map((p) => {
        const c = { ...p };
        delete c.pdfBlobKey;
        return c;
      }),
      exams: state.exams,
      uploadPerms: state.uploadPerms,
      sharedSubmissions: state.sharedSubmissions.map((s) => {
        const c = { ...s };
        delete c.fileBlobKey;
        return c;
      })
    };
  }

  const DEFAULT_GH_SYNC = {
    owner: "Gagansuryawanshi206",
    repo: "FREEMARKS-BY-GAGAN",
    branch: "main",
    token: "",
    autoSync: true
  };
  const GH_MAX_FILE_BYTES = 20 * 1024 * 1024;
  const GH_REQUEST_TIMEOUT_MS = 60000;
  let ghSyncQueue = Promise.resolve();
  const ghSyncState = {
    activeCount: 0,
    phase: "idle", // idle | syncing | success | error
    label: "",
    detail: "",
    actionRoute: "",
    hideTimer: null
  };

  function validateGhUploadFile(file) {
    if (!file) return "No file selected.";
    if (file.size === 0) return `"${file.name}" is empty (0 bytes).`;
    if (file.size > GH_MAX_FILE_BYTES) {
      return `"${file.name}" is ${formatFileSize(file.size)} — GitHub upload limit is 20 MB. Please compress it or paste a Google Drive link instead.`;
    }
    return "";
  }

  function updateGhSyncStatusUi() {
    const pill = document.getElementById("ghSyncStatusPill");
    const banner = document.getElementById("ghSyncBanner");
    const st = ghSyncState;
    const isActive = st.activeCount > 0;
    const phase = isActive ? "syncing" : st.phase;

    if (pill) {
      if (phase === "idle") {
        pill.className = "gh-sync-pill hidden";
        pill.innerHTML = "";
      } else if (phase === "syncing") {
        const countLabel = st.activeCount > 1 ? ` (${st.activeCount})` : "";
        pill.className = "gh-sync-pill is-syncing";
        pill.innerHTML = `${window.UI.icon("upload-cloud", { size: 14, className: "gh-sync-spin" })}<span class="gh-sync-pill-text">Syncing to GitHub${countLabel}...</span>`;
      } else if (phase === "success") {
        pill.className = "gh-sync-pill is-success";
        pill.innerHTML = `${window.UI.icon("check-circle-2", { size: 14 })}<span class="gh-sync-pill-text">Synced</span>`;
      } else if (phase === "error") {
        pill.className = "gh-sync-pill is-error";
        pill.innerHTML = `${window.UI.icon("alert-circle", { size: 14 })}<span class="gh-sync-pill-text">Sync error</span>`;
      } else if (phase === "info") {
        pill.className = "gh-sync-pill is-info";
        pill.innerHTML = `${window.UI.icon("info", { size: 14 })}<span class="gh-sync-pill-text">Local only</span>`;
      }
    }

    if (banner) {
      if (phase === "idle") {
        banner.className = "gh-sync-banner hidden";
        banner.innerHTML = "";
      } else {
        const iconName = phase === "syncing" ? "upload-cloud" : phase === "success" ? "check-circle-2" : phase === "info" ? "info" : "alert-circle";
        const msg = phase === "syncing"
          ? `${st.label || "Syncing changes to GitHub..."} — please keep this tab open until complete.`
          : st.detail || (phase === "success" ? "Synced to GitHub! Live for everyone in ~30s." : "GitHub sync failed.");
        const routeBtn = phase !== "error" && st.actionRoute === "assignments" && state.route !== "assignments"
          ? `<button type="button" data-action="go-gh-banner-route" class="ui-btn ui-btn-secondary ui-btn-sm">View in Assignments</button>`
          : "";
        const connectBtn = phase === "info" && isCR() && !isGhAutoSyncReady()
          ? `<button type="button" data-action="open-gh-sync" class="ui-btn ui-btn-primary ui-btn-sm">Connect GitHub Sync</button>`
          : "";
        const closeBtn = phase !== "syncing"
          ? `<button type="button" data-action="dismiss-gh-banner" class="ui-btn ui-btn-ghost ui-btn-sm" aria-label="Dismiss status">${window.UI.icon("x", { size: 14 })}</button>`
          : "";
        banner.className = `gh-sync-banner is-${phase}`;
        banner.innerHTML = `
          <div class="flex items-center gap-2.5 min-w-0 flex-1">
            ${window.UI.icon(iconName, { size: 16, className: phase === "syncing" ? "gh-sync-spin" : "" })}
            <span class="min-w-0" style="word-break:break-word;">${esc(msg)}</span>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">${routeBtn}${connectBtn}${closeBtn}</div>
        `;
      }
    }
  }

  function showLocalOnlyBanner(detail, { actionRoute = "" } = {}) {
    clearTimeout(ghSyncState.hideTimer);
    if (ghSyncState.activeCount > 0) return;
    ghSyncState.phase = "info";
    ghSyncState.detail = detail || "Saved locally only — connect GitHub Sync to publish for everyone.";
    ghSyncState.actionRoute = actionRoute;
    updateGhSyncStatusUi();
  }

  window.addEventListener("beforeunload", (e) => {
    if (ghSyncState.activeCount > 0) {
      e.preventDefault();
      e.returnValue = "A GitHub upload/sync is still in progress. Leaving now may cancel it.";
      return e.returnValue;
    }
  });

  function getGhSyncConfig() {
    try {
      const raw = localStorage.getItem(KEYS.GH_SYNC);
      return raw ? { ...DEFAULT_GH_SYNC, ...JSON.parse(raw) } : { ...DEFAULT_GH_SYNC };
    } catch (_) {
      return { ...DEFAULT_GH_SYNC };
    }
  }

  function saveGhSyncConfig(cfg) {
    localStorage.setItem(KEYS.GH_SYNC, JSON.stringify({ ...DEFAULT_GH_SYNC, ...cfg }));
  }

  function isGhAutoSyncReady() {
    const cfg = getGhSyncConfig();
    return Boolean(cfg.token && cfg.token.trim() && cfg.autoSync !== false && cfg.owner && cfg.repo);
  }

  function encodeRepoPath(p) {
    return String(p || "").split("/").map((seg) => encodeURIComponent(seg)).join("/");
  }

  function textToBase64Utf8(str) {
    const bytes = new TextEncoder().encode(String(str));
    let bin = "";
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(bin);
  }

  function fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const res = String(reader.result || "");
        const comma = res.indexOf(",");
        resolve(comma >= 0 ? res.slice(comma + 1) : res);
      };
      reader.onerror = () => reject(reader.error || new Error("Could not read file"));
      reader.readAsDataURL(file);
    });
  }

  function makeRepoPdfPath(file, prefix) {
    const orig = String(file?.name || "document.pdf");
    const safeOrig = orig.replace(/[^a-zA-Z0-9._-]+/g, "_").replace(/^_+|_+$/g, "") || "document.pdf";
    const safePrefix = String(prefix || "file").replace(/[^a-zA-Z0-9_-]+/g, "_");
    return `pdfs/${safePrefix}_${safeOrig}`;
  }

  async function ghApiFetch(cfg, method, path, bodyObj = null, timeoutMs = GH_REQUEST_TIMEOUT_MS) {
    const cleanToken = String(cfg.token || "").replace(/\s+/g, "");
    const headers = {
      "Accept": "application/vnd.github+json",
      "Authorization": `Bearer ${cleanToken}`,
      "X-GitHub-Api-Version": "2022-11-28"
    };
    if (bodyObj) headers["Content-Type"] = "application/json";
    const cleanPath = String(path || "").replace(/^\/+/, "");
    const baseUrl = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}`;
    const url = cleanPath ? `${baseUrl}/${cleanPath}` : baseUrl;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let res;
    try {
      res = await fetch(url, {
        method,
        headers,
        body: bodyObj ? JSON.stringify(bodyObj) : undefined,
        signal: controller.signal
      });
    } catch (err) {
      if (err?.name === "AbortError") {
        throw new Error(`GitHub request timed out after ${Math.round(timeoutMs / 1000)}s. Please check your connection and try again.`);
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }

    const text = await res.text();
    let json = {};
    try { json = text ? JSON.parse(text) : {}; } catch (_) {}
    if (!res.ok) {
      const err = new Error(json.message || `GitHub API error (${res.status})`);
      err.status = res.status;
      throw err;
    }
    return json;
  }

  async function ghPutRepoFile(cfg, repoPath, base64Content, commitMsg) {
    const approxBytes = Math.ceil((String(base64Content || "").length * 3) / 4);
    if (approxBytes > GH_MAX_FILE_BYTES) {
      throw new Error(`"${repoPath}" exceeds the 20 MB GitHub sync limit (${formatFileSize(approxBytes)}). Use a Google Drive link instead.`);
    }
    let existingSha = null;
    try {
      const info = await ghApiFetch(cfg, "GET", `contents/${encodeRepoPath(repoPath)}?ref=${encodeURIComponent(cfg.branch)}`, null, 30000);
      existingSha = info?.sha || null;
    } catch (err) {
      if (err.status !== 404) throw err;
    }
    const payload = {
      message: commitMsg,
      content: base64Content,
      branch: cfg.branch
    };
    if (existingSha) payload.sha = existingSha;
    return ghApiFetch(cfg, "PUT", `contents/${encodeRepoPath(repoPath)}`, payload, GH_REQUEST_TIMEOUT_MS);
  }

  function normalizeRepoPdfPath(rawUrl) {
    const clean = String(rawUrl || "").trim().replace(/^\/+/, "");
    if (!clean || /^https?:\/\//i.test(clean) || /^blob:/i.test(clean) || /^data:/i.test(clean)) return "";
    return clean.startsWith("pdfs/") ? clean : "";
  }

  function isPdfPathStillReferenced(rawUrl) {
    const target = normalizeRepoPdfPath(rawUrl);
    if (!target) return false;
    return (
      state.assignments.some((a) => normalizeRepoPdfPath(a.pdfUrl) === target) ||
      state.practicals.some((p) => normalizeRepoPdfPath(p.pdfUrl) === target) ||
      state.sharedSubmissions.some((s) => normalizeRepoPdfPath(s.fileUrl) === target)
    );
  }

  async function ghDeleteRepoFile(cfg, repoPath, commitMsg) {
    const cleanPath = normalizeRepoPdfPath(repoPath);
    if (!cleanPath) return { deleted: false, reason: "invalid_path" };
    let info = null;
    try {
      info = await ghApiFetch(cfg, "GET", `contents/${encodeRepoPath(cleanPath)}?ref=${encodeURIComponent(cfg.branch)}`, null, 30000);
    } catch (err) {
      if (err.status === 404) return { deleted: false, reason: "not_found" };
      throw err;
    }
    if (!info?.sha) return { deleted: false, reason: "missing_sha" };
    try {
      await ghApiFetch(cfg, "DELETE", `contents/${encodeRepoPath(cleanPath)}`, {
        message: commitMsg || `Delete ${cleanPath}`,
        sha: info.sha,
        branch: cfg.branch
      }, 30000);
      return { deleted: true, path: cleanPath };
    } catch (err) {
      if (err.status === 404) return { deleted: false, reason: "not_found" };
      throw err;
    }
  }

  function maybeDeleteFilesAndSyncDataToGitHub(candidateUrls, commitMsg) {
    const pathsToDelete = [...new Set(
      (candidateUrls || [])
        .map(normalizeRepoPdfPath)
        .filter((p) => p && !isPdfPathStillReferenced(p))
    )];
    if (!isCR() || !isGhAutoSyncReady()) {
      if (isCR()) {
        const msg = "Deleted locally only — connect GitHub Sync to remove from GitHub & update everyone.";
        window.UI.Toast.info(msg);
        showLocalOnlyBanner(msg);
      }
      return;
    }
    const cfg = getGhSyncConfig();
    enqueueGhSync(pathsToDelete.length ? `Removing ${pathsToDelete.length} PDF${pathsToDelete.length === 1 ? "" : "s"} & updating GitHub` : `Updating data.js on GitHub`, async () => {
      let deletedCount = 0;
      for (const p of pathsToDelete) {
        const res = await ghDeleteRepoFile(cfg, p, `Delete ${p}`);
        if (res?.deleted) deletedCount += 1;
      }
      await pushDataJsSnapshot(cfg, commitMsg);
      const doneMsg = deletedCount > 0
        ? `Deleted ${deletedCount} PDF${deletedCount === 1 ? "" : "s"} & updated data.js on GitHub!`
        : "Updated data.js on GitHub! Live for everyone in ~30s.";
      window.UI.Toast.success(doneMsg);
    });
  }

  async function pushDataJsSnapshot(cfg, commitMsg) {
    const payload = buildExportPayload();
    const content = `window.LNCT_DATA = ${JSON.stringify(payload, null, 2)};\n`;
    await ghPutRepoFile(cfg, "data.js", textToBase64Utf8(content), commitMsg || "Update FreeMarks data.js");
    localStorage.setItem(KEYS.DATA_VERSION, payload.dataVersion);
    return payload.dataVersion;
  }

  function enqueueGhSync(label, taskFn, { actionRoute = "" } = {}) {
    clearTimeout(ghSyncState.hideTimer);
    ghSyncState.activeCount += 1;
    ghSyncState.phase = "syncing";
    ghSyncState.label = label || "Syncing to GitHub...";
    ghSyncState.detail = "";
    if (actionRoute) ghSyncState.actionRoute = actionRoute;
    updateGhSyncStatusUi();

    const run = async () => {
      try {
        await taskFn();
        if (ghSyncState.activeCount <= 1) {
          ghSyncState.phase = "success";
          ghSyncState.detail = "Synced to GitHub! Live for everyone in ~30s.";
          ghSyncState.hideTimer = setTimeout(() => {
            if (ghSyncState.activeCount === 0 && ghSyncState.phase === "success") {
              ghSyncState.phase = "idle";
              ghSyncState.actionRoute = "";
              updateGhSyncStatusUi();
            }
          }, 10000);
        }
      } catch (err) {
        const msg = err?.message || "Unknown GitHub sync error";
        ghSyncState.phase = "error";
        ghSyncState.detail = `GitHub sync failed: ${msg}`;
        window.UI.Toast.error(ghSyncState.detail);
      } finally {
        ghSyncState.activeCount = Math.max(0, ghSyncState.activeCount - 1);
        updateGhSyncStatusUi();
      }
    };
    ghSyncQueue = ghSyncQueue.then(run, run);
    return ghSyncQueue;
  }

  function maybeSyncDataOnlyToGitHub(commitMsg, opts = {}) {
    if (!isCR() || !isGhAutoSyncReady()) return;
    const cfg = getGhSyncConfig();
    enqueueGhSync(`Syncing ${commitMsg || "portal data"} to GitHub`, async () => {
      await pushDataJsSnapshot(cfg, commitMsg);
      window.UI.Toast.success("Synced to GitHub! Live for everyone in ~30s.");
    }, opts);
  }

  function maybeSyncFileAndDataToGitHub({ file, prefix, commitMsg, onRepoPath, actionRoute = "" }) {
    if (!isCR() || !isGhAutoSyncReady() || !file) return;
    const sizeErr = validateGhUploadFile(file);
    if (sizeErr) {
      ghSyncState.phase = "error";
      ghSyncState.detail = sizeErr;
      updateGhSyncStatusUi();
      window.UI.Toast.error(sizeErr);
      return;
    }
    const cfg = getGhSyncConfig();
    enqueueGhSync(`Uploading ${file.name} to GitHub`, async () => {
      const repoPath = makeRepoPdfPath(file, prefix);
      const b64 = await fileToBase64(file);
      await ghPutRepoFile(cfg, repoPath, b64, `Upload ${repoPath}`);
      if (typeof onRepoPath === "function") onRepoPath(repoPath);
      await pushDataJsSnapshot(cfg, commitMsg || `Update data.js (${repoPath})`);
      window.UI.Toast.success(`Uploaded "${file.name}" to GitHub! Anyone can view it in ~30s.`);
      if (!document.querySelector(".ui-modal-backdrop")) renderCurrentScreen();
    }, { actionRoute });
  }

  function openGitHubSyncModal() {
    if (!isCR()) return;
    const cfg = getGhSyncConfig();
    const modal = window.UI.Modal.open({
      id: "gh-sync-modal",
      title: "GitHub Live Auto-Sync",
      subtitle: "Push PDF uploads, edits & deletions straight to GitHub so everyone sees them",
      bodyHtml: `
        <form id="ghSyncForm" class="stack-4">
          <div class="grid grid-cols-1 sm-grid-2 gap-3">
            ${window.UI.Input({ id: "ghOwner", label: "GitHub Username", value: cfg.owner, required: true })}
            ${window.UI.Input({ id: "ghRepo", label: "Repository Name", value: cfg.repo, required: true })}
          </div>
          <div class="grid grid-cols-1 sm-grid-2 gap-3">
            ${window.UI.Input({ id: "ghBranch", label: "Branch", value: cfg.branch, required: true })}
            <div class="ui-field">
              <span class="ui-label">Auto-Sync on Admin Edits</span>
              <label class="toggle-row" style="min-height:44px;padding:8px 12px;">
                <span class="text-xs font-semibold">Enabled</span>
                <span class="toggle-switch">
                  <input id="ghAutoSyncToggle" type="checkbox" ${cfg.autoSync !== false ? "checked" : ""} />
                  <span class="toggle-slider"></span>
                </span>
              </label>
            </div>
          </div>
          ${window.UI.Input({
            id: "ghToken",
            type: "password",
            label: "Fine-Grained GitHub Token (stored only on this device)",
            value: cfg.token,
            placeholder: "github_pat_...",
            helper: "Create at github.com/settings/personal-access-tokens/new → Only select repository FREEMARKS-BY-GAGAN → Contents: Read and write."
          })}
          <div class="text-xs text-muted flex items-start gap-2 p-3 rounded-lg bg-subtle">
            ${window.UI.icon("info", { size: 14 })}
            <span>Your token never leaves your browser's local storage except when authenticating directly with <code>api.github.com</code>. Never share or commit your token.</span>
          </div>
        </form>
      `,
      footerHtml: `
        ${cfg.token ? window.UI.Button({ label: "Disconnect", variant: "ghost", attrs: 'id="btnGhDisconnect"' }) : ""}
        ${window.UI.Button({ label: "Cancel", variant: "secondary", attrs: "data-modal-close" })}
        ${window.UI.Button({ label: "Save & Connect", variant: "primary", type: "submit", icon: "check-circle-2", attrs: 'form="ghSyncForm"' })}
      `
    });

    modal.element.querySelector("#btnGhDisconnect")?.addEventListener("click", () => {
      saveGhSyncConfig({ ...getGhSyncConfig(), token: "" });
      modal.close();
      window.UI.Toast.info("GitHub Auto-Sync disconnected");
      renderCurrentScreen();
    });

    modal.element.querySelector("#ghSyncForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const next = {
        owner: modal.element.querySelector("#ghOwner").value.trim(),
        repo: modal.element.querySelector("#ghRepo").value.trim(),
        branch: modal.element.querySelector("#ghBranch").value.trim() || "main",
        token: modal.element.querySelector("#ghToken").value.replace(/\s+/g, ""),
        autoSync: modal.element.querySelector("#ghAutoSyncToggle").checked
      };
      if (!next.token) {
        window.UI.Toast.error("Paste your GitHub token first.");
        return;
      }
      try {
        const repoInfo = await ghApiFetch(next, "GET", "");
        if (!repoInfo?.permissions?.push) {
          window.UI.Toast.error("Token lacks write (Contents) permission on this repo.");
          return;
        }
        saveGhSyncConfig(next);
        modal.close();
        window.UI.Toast.success(`Connected to ${repoInfo.full_name}!`);
        renderCurrentScreen();
      } catch (err) {
        window.UI.Toast.error(`Connection failed: ${err.message}`);
      }
    });
  }

  function applyRemoteDataSnapshot(remote, opts = {}) {
    if (!remote || typeof remote !== "object") return false;
    const remoteVer = String(remote.dataVersion || "");
    const localVer = localStorage.getItem(KEYS.DATA_VERSION) || "";
    if (opts.onlyIfNewer && (!remoteVer || remoteVer === localVer)) return false;

    if (Array.isArray(remote.subjects)) {
      state.subjects = structuredClone(remote.subjects);
      saveSubjects();
    }
    if (Array.isArray(remote.assignments)) {
      state.assignments = structuredClone(remote.assignments);
      saveAssignments();
    }
    if (Array.isArray(remote.practicals)) {
      state.practicals = structuredClone(remote.practicals);
      savePracticals();
    }
    if (Array.isArray(remote.exams)) {
      state.exams = structuredClone(remote.exams);
      saveExams();
    }
    if (remote.uploadPerms) {
      state.uploadPerms = { ...defaultUploadPerms(), ...remote.uploadPerms };
      saveUploadPerms();
    }
    if (Array.isArray(remote.sharedSubmissions)) {
      const remoteIds = new Set(remote.sharedSubmissions.map((s) => s.id));
      const localPending = state.sharedSubmissions.filter((s) => s.fileBlobKey && !remoteIds.has(s.id));
      state.sharedSubmissions = [...localPending, ...structuredClone(remote.sharedSubmissions)];
      saveSharedSubmissions();
    }
    if (remote.meta) {
      const m = remote.meta;
      state.siteConfig = {
        ...state.siteConfig,
        ...(m.title ? { title: m.title } : {}),
        ...(m.author ? { author: m.author } : {}),
        ...(m.tagline !== undefined ? { tagline: m.tagline } : {}),
        ...(m.headline !== undefined ? { headline: m.headline } : {}),
        ...(m.college !== undefined ? { college: m.college } : {}),
        ...(m.classCode ? { classCode: m.classCode } : {}),
        ...(m.primaryColor ? { primaryColor: m.primaryColor } : {}),
        ...(typeof m.showPracticals === "boolean" ? { showPracticals: m.showPracticals } : {})
      };
      saveSiteConfig();
    }
    if (remoteVer) localStorage.setItem(KEYS.DATA_VERSION, remoteVer);
    applySiteConfigToDom();
    if (!opts.skipRender && !document.querySelector(".ui-modal-backdrop")) {
      renderCurrentScreen();
    }
    return true;
  }

  async function syncLiveDataFromGitHub() {
    if (!navigator.onLine || ghSyncState.activeCount > 0) return;
    const cfg = getGhSyncConfig();
    const rawUrl = `https://raw.githubusercontent.com/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/${encodeURIComponent(cfg.branch)}/data.js?t=${Date.now()}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const res = await fetch(rawUrl, { cache: "no-store", signal: controller.signal });
      if (!res.ok) return;
      const text = await res.text();
      const jsonText = text.replace(/^\s*window\.LNCT_DATA\s*=\s*/, "").replace(/;\s*$/, "");
      const parsed = JSON.parse(jsonText);
      if (ghSyncState.activeCount === 0) applyRemoteDataSnapshot(parsed, { onlyIfNewer: true });
    } catch (_) {} finally {
      clearTimeout(timer);
    }
  }

  function exportFile(content, name, mime) {
    const url = URL.createObjectURL(new Blob([content], { type: mime }));
    triggerDownload(url, name);
    URL.revokeObjectURL(url);
  }

  // ---------- Global Events ----------
  function bindGlobalEvents() {
    const syncLoginRoleFields = () => {
      const roleVal = document.getElementById("loginRoleSelect")?.value || "student";
      const isAdminRole = roleVal === "cr";
      document.querySelectorAll("[data-login-role]").forEach((btn) => {
        const active = btn.dataset.loginRole === roleVal;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-selected", active ? "true" : "false");
      });
      document.getElementById("loginStudentFields")?.classList.toggle("hidden", isAdminRole);
      document.getElementById("loginAdminPassWrap")?.classList.toggle("hidden", !isAdminRole);
      const nameInput = document.getElementById("loginNameInput");
      const rollInput = document.getElementById("loginRollInput");
      const passInput = document.getElementById("loginAdminPassword");
      if (nameInput) nameInput.required = !isAdminRole;
      if (rollInput) rollInput.required = !isAdminRole;
      if (passInput) {
        passInput.required = isAdminRole;
        if (!isAdminRole) passInput.value = "";
      }
    };
    const loginNameIcon = document.getElementById("loginNameIcon");
    if (loginNameIcon) loginNameIcon.innerHTML = window.UI.icon("user", { size: 16 });
    const loginRollIcon = document.getElementById("loginRollIcon");
    if (loginRollIcon) loginRollIcon.innerHTML = window.UI.icon("file-text", { size: 16 });
    const loginPassIcon = document.getElementById("loginPassIcon");
    if (loginPassIcon) loginPassIcon.innerHTML = window.UI.icon("lock", { size: 16 });

    document.querySelectorAll("[data-login-role]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const sel = document.getElementById("loginRoleSelect");
        if (sel) sel.value = btn.dataset.loginRole;
        syncLoginRoleFields();
      });
    });
    document.getElementById("loginRoleSelect")?.addEventListener("change", syncLoginRoleFields);
    syncLoginRoleFields();

    document.getElementById("loginForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const role = document.getElementById("loginRoleSelect").value;
      if (role === "cr") {
        const pass = document.getElementById("loginAdminPassword")?.value.trim() || "";
        if (pass !== ADMIN_PASSWORD) {
          window.UI.Toast.error("Incorrect Admin password.");
          document.getElementById("loginAdminPassword")?.focus();
          return;
        }
        state.user = { name: "Admin", rollNo: "", role: "cr", guest: false };
        localStorage.removeItem(KEYS.LOGGED_OUT);
        localStorage.setItem(KEYS.USER, JSON.stringify(state.user));
        const passInput = document.getElementById("loginAdminPassword");
        if (passInput) passInput.value = "";
        window.UI.Toast.success("Welcome, Admin!");
        navigate("home");
        return;
      }

      const name = document.getElementById("loginNameInput").value.trim();
      const rollNo = document.getElementById("loginRollInput").value.trim();
      if (!name) {
        window.UI.Toast.error("Please enter your Full Name.");
        document.getElementById("loginNameInput")?.focus();
        return;
      }
      if (!rollNo) {
        window.UI.Toast.error("Please enter your Roll / Enrollment No.");
        document.getElementById("loginRollInput")?.focus();
        return;
      }
      state.user = { name, rollNo, role: "student", guest: false };
      localStorage.removeItem(KEYS.LOGGED_OUT);
      localStorage.setItem(KEYS.USER, JSON.stringify(state.user));
      window.UI.Toast.success(`Welcome, ${name.split(" ")[0]}!`);
      navigate("home");
    });

    document.getElementById("btnMobileMenu")?.addEventListener("click", () => {
      const sb = document.getElementById("desktopSidebar");
      if (sb?.classList.contains("is-mobile-open")) closeMobileSidebar();
      else openMobileSidebar();
    });
    document.getElementById("mobileSidebarBackdrop")?.addEventListener("click", closeMobileSidebar);
    document.getElementById("btnMobileSearch")?.addEventListener("click", openCommandPalette);

    document.getElementById("btnCollapseSidebar").addEventListener("click", () => {
      state.sidebarCollapsed = !state.sidebarCollapsed;
      localStorage.setItem(KEYS.SIDEBAR_COLLAPSED, String(state.sidebarCollapsed));
      renderChrome();
    });

    document.getElementById("btnTopTheme").addEventListener("click", () => {
      const current = document.documentElement.getAttribute("data-theme");
      applyTheme(current === "dark" ? "light" : "dark");
      renderCurrentScreen();
    });
    document.getElementById("btnLoginTheme")?.addEventListener("click", () => {
      const current = document.documentElement.getAttribute("data-theme");
      applyTheme(current === "dark" ? "light" : "dark");
    });

    document.getElementById("btnTopUpload")?.addEventListener("click", () => openUploadAssignmentModal());
    document.getElementById("btnTopBell")?.addEventListener("click", () => navigate("assignments"));
    document.getElementById("btnTopProfile")?.addEventListener("click", () => navigate("profile"));
    document.getElementById("btnOpenSyllabusFromSidebar")?.addEventListener("click", () => openSyllabusModal("CY301"));
    document.getElementById("btnCommandPalette")?.addEventListener("click", openCommandPalette);

    document.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && state.user) {
        e.preventDefault();
        openCommandPalette();
      }
    });

    document.getElementById("globalSearchInput").addEventListener("input", (e) => {
      state.feedSearch = e.target.value;
      state.searchQuery = e.target.value;
      if (state.route !== "feed") navigate("feed");
      else {
        const local = document.getElementById("feedSearchInput");
        if (local) local.value = state.feedSearch;
        renderFeedResults();
      }
    });

    document.getElementById("importJsonInput").addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const parsed = JSON.parse(await file.text());
        if (Array.isArray(parsed.assignments)) { state.assignments = parsed.assignments; saveAssignments(); }
        if (Array.isArray(parsed.subjects)) { state.subjects = parsed.subjects; saveSubjects(); }
        if (Array.isArray(parsed.practicals)) { state.practicals = parsed.practicals; savePracticals(); }
        if (Array.isArray(parsed.exams)) { state.exams = parsed.exams; saveExams(); }
        if (Array.isArray(parsed.sharedSubmissions)) { state.sharedSubmissions = parsed.sharedSubmissions; saveSharedSubmissions(); }
        if (parsed.uploadPerms) { state.uploadPerms = { ...defaultUploadPerms(), ...parsed.uploadPerms }; saveUploadPerms(); }
        if (parsed.siteConfig) { state.siteConfig = { ...state.siteConfig, ...parsed.siteConfig }; saveSiteConfig(); }
        window.UI.Toast.success("Backup imported successfully!");
        renderCurrentScreen();
      } catch (_) {
        window.UI.Toast.error("Invalid JSON backup file");
      } finally {
        e.target.value = "";
      }
    });

    document.body.addEventListener("click", async (e) => {
      const navBtn = e.target.closest("[data-nav]");
      if (navBtn) {
        e.preventDefault();
        navigate(navBtn.dataset.nav);
        return;
      }

      const feedCat = e.target.closest("[data-feed-cat]");
      if (feedCat) {
        state.feedCategory = feedCat.dataset.feedCat;
        renderFeed();
        return;
      }

      const feedViewBtn = e.target.closest("[data-feed-view]");
      if (feedViewBtn) {
        state.feedView = feedViewBtn.dataset.feedView;
        renderFeed();
        return;
      }

      const statusBtn = e.target.closest("[data-filter-status]");
      if (statusBtn) {
        state.filterStatus = statusBtn.dataset.filterStatus;
        renderAssignments();
        return;
      }

      const themeBtn = e.target.closest("[data-theme-choice]");
      if (themeBtn) {
        applyTheme(themeBtn.dataset.themeChoice);
        renderProfile();
        return;
      }

      const pracStatusBtn = e.target.closest("[data-prac-status]");
      if (pracStatusBtn) {
        state.practicalStatus = pracStatusBtn.dataset.pracStatus;
        renderPracticals();
        return;
      }

      const pracViewBtn = e.target.closest("[data-prac-view]");
      if (pracViewBtn) {
        const prac = state.practicals.find((p) => p.id === pracViewBtn.dataset.pracView);
        if (!prac) return;
        const resolved = await resolveResourceHref(prac);
        if (!resolved) { window.UI.Toast.error("No PDF available yet."); return; }
        window.UI.Modal.open({
          id: "practical-pdf-modal",
          title: esc(`${prac.number}: ${prac.title}`),
          subtitle: `${esc(getSubject(prac.subjectCode).name)} • Lab Record`,
          badgeHtml: subjectChipHtml(prac.subjectCode),
          size: "lg",
          flushBody: true,
          onClose: revokeObjectUrls,
          headerActions: `
            <a href="${esc(resolved.viewUrl)}" target="_blank" rel="noopener" class="ui-btn ui-btn-secondary ui-btn-sm">${window.UI.icon("external-link", { size: 14 })}<span>Open</span></a>
            <a href="${esc(resolved.downloadUrl)}" download="${esc(resolved.fileName)}" class="ui-btn ui-btn-primary ui-btn-sm">${window.UI.icon("download", { size: 14 })}<span>Download</span></a>
          `,
          bodyHtml: `<iframe src="${esc(resolved.viewUrl)}" title="Practical PDF" class="reader-iframe" style="flex:1;"></iframe>`
        });
        return;
      }

      const pracDlBtn = e.target.closest("[data-prac-download]");
      if (pracDlBtn) {
        const prac = state.practicals.find((p) => p.id === pracDlBtn.dataset.pracDownload);
        const resolved = prac ? await resolveResourceHref(prac) : null;
        if (!resolved) { window.UI.Toast.error("No PDF available."); return; }
        triggerDownload(resolved.downloadUrl, resolved.fileName, resolved.isDrive);
        window.UI.Toast.success(`Downloading ${resolved.fileName}`);
        return;
      }

      const crTabBtn = e.target.closest("[data-cr-tab]");
      if (crTabBtn) { state.crTab = crTabBtn.dataset.crTab; renderCRDashboard(); return; }

      const unblockBtn = e.target.closest("[data-unblock-user]");
      if (unblockBtn && isCR()) {
        const target = normalizeUserKey(unblockBtn.dataset.unblockUser);
        state.uploadPerms.blockedUsers = (state.uploadPerms.blockedUsers || []).filter((u) => normalizeUserKey(u) !== target);
        saveUploadPerms();
        window.UI.Toast.success("Upload access restored");
        renderCRDashboard();
        maybeSyncDataOnlyToGitHub("Restore student upload access");
        return;
      }

      const toggleBlockBtn = e.target.closest("[data-toggle-block-user]");
      if (toggleBlockBtn && isCR()) {
        const name = toggleBlockBtn.dataset.userName || "";
        const roll = toggleBlockBtn.dataset.userRoll || "";
        const token = toggleBlockBtn.dataset.toggleBlockUser || name || roll;
        const currentlyBlocked = isUserBlocked(name, roll);
        if (currentlyBlocked) {
          state.uploadPerms.blockedUsers = (state.uploadPerms.blockedUsers || []).filter((u) => {
            const k = normalizeUserKey(u);
            return k !== normalizeUserKey(name) && k !== normalizeUserKey(roll);
          });
          window.UI.Toast.success(`Allowed uploads for ${name || token}`);
        } else {
          state.uploadPerms.blockedUsers = [...(state.uploadPerms.blockedUsers || []), token];
          window.UI.Toast.info(`Blocked uploads for ${name || token}`);
        }
        saveUploadPerms();
        renderCRDashboard();
        maybeSyncDataOnlyToGitHub(`Toggle upload access for ${name || token}`);
        return;
      }

      const sortTh = e.target.closest("[data-cr-sort]");
      if (sortTh) {
        const key = sortTh.dataset.crSort;
        state.crSortDir = state.crSortKey === key && state.crSortDir === "asc" ? "desc" : "asc";
        state.crSortKey = key;
        renderCRDashboard();
        return;
      }

      const crPracSortTh = e.target.closest("[data-cr-prac-sort]");
      if (crPracSortTh) {
        const key = crPracSortTh.dataset.crPracSort;
        state.crPracSortDir = state.crPracSortKey === key && state.crPracSortDir === "asc" ? "desc" : "asc";
        state.crPracSortKey = key;
        renderCRDashboard();
        return;
      }

      const adminTabBtn = e.target.closest("[data-admin-tab]");
      if (adminTabBtn) { state.adminTab = adminTabBtn.dataset.adminTab; renderAdminEditor(); return; }

      const colorBtn = e.target.closest("[data-color-preset]");
      if (colorBtn) {
        state.siteConfig.primaryColor = colorBtn.dataset.colorPreset;
        saveSiteConfig();
        renderAdminEditor();
        return;
      }

      const delSubjBtn = e.target.closest("[data-del-subject]");
      if (delSubjBtn) {
        if (state.subjects.length <= 1) {
          window.UI.Toast.error("Keep at least one subject.");
          return;
        }
        const code = delSubjBtn.dataset.delSubject;
        if (confirm(`Delete subject ${code}?`)) {
          state.subjects = state.subjects.filter((s) => s.code !== code);
          saveSubjects();
          applySiteConfigToDom();
          window.UI.Toast.success(`Deleted ${code}`);
          renderAdminEditor();
          maybeSyncDataOnlyToGitHub(`Delete subject ${code}`);
        }
        return;
      }

      const togglePracBtn = e.target.closest("[data-toggle-prac]");
      if (togglePracBtn) {
        const pId = togglePracBtn.dataset.togglePrac;
        state.practicals = state.practicals.map((p) =>
          p.id === pId ? { ...p, done: !p.done, completedDate: !p.done ? new Date().toISOString().slice(0, 10) : "" } : p
        );
        savePracticals();
        renderAdminEditor();
        maybeSyncDataOnlyToGitHub(`Toggle practical status ${pId}`);
        return;
      }

      const delPracBtn = e.target.closest("[data-del-prac]");
      if (delPracBtn) {
        if (confirm("Delete this practical record?")) {
          const pId = delPracBtn.dataset.delPrac;
          const prac = state.practicals.find((p) => p.id === pId);
          if (prac?.pdfBlobKey) await deletePdfBlob(prac.pdfBlobKey);
          state.practicals = state.practicals.filter((p) => p.id !== pId);
          state.sharedSubmissions = state.sharedSubmissions.filter((s) => s.id !== `cr-${pId}`);
          savePracticals();
          saveSharedSubmissions();
          window.UI.Toast.success("Practical deleted");
          renderCurrentScreen();
          maybeDeleteFilesAndSyncDataToGitHub([prac?.pdfUrl], `Delete practical ${prac?.subjectCode || ""} ${prac?.number || pId}`.trim());
        }
        return;
      }

      const homeFilterBtn = e.target.closest("[data-home-filter]");
      if (homeFilterBtn) {
        state.homeFilter = homeFilterBtn.dataset.homeFilter;
        state.homeSubject = "ALL";
        renderHome();
        return;
      }

      const actionBtn = e.target.closest("[data-action]");
      if (!actionBtn) {
        if (e.target.closest("[data-external-nav]")) closeMobileSidebar();
        return;
      }
      if (actionBtn.closest("#desktopSidebar")) closeMobileSidebar();
      const { action, id } = actionBtn.dataset;

      if (action === "go-bookmarks") {
        state.feedCategory = "saved";
        navigate("feed");
        return;
      }
      if (action === "show-downloads") {
        window.UI.Toast.info(`You have downloaded ${state.downloadCount} file${state.downloadCount === 1 ? "" : "s"} in this browser.`);
        navigate("feed");
        return;
      }
      if (action === "logout-quick") {
        localStorage.removeItem(KEYS.USER);
        localStorage.setItem(KEYS.LOGGED_OUT, "true");
        state.user = null;
        window.UI.Toast.info("Logged out");
        renderCurrentScreen();
        return;
      }

      if (action === "open-upload-modal") openUploadAssignmentModal();
      else if (action === "upload-for-assignment") {
        const a = state.assignments.find((x) => x.id === id);
        openUploadAssignmentModal(a ? {
          subjectCode: a.subjectCode,
          assignmentId: a.id,
          category: "solved",
          suggestedTitle: `${a.unit}${a.title ? ` — ${a.title}` : ""}`
        } : {});
      } else if (action === "view-submission") await openSubmissionViewerModal(id);
      else if (action === "download-submission") {
        const sub = state.sharedSubmissions.find((s) => s.id === id);
        const resolved = sub ? await resolveResourceHref(sub) : null;
        if (!resolved) { window.UI.Toast.error("File not available to download."); return; }
        triggerDownload(resolved.downloadUrl, resolved.fileName, resolved.isDrive);
        window.UI.Toast.success(`Downloading ${resolved.fileName}`);
      } else if (action === "toggle-helpful") toggleHelpful(id);
      else if (action === "toggle-bookmark") toggleBookmark(id);
      else if (action === "delete-submission") {
        const sub = state.sharedSubmissions.find((s) => s.id === id);
        if (sub && confirm(`Delete "${sub.title}"?`)) {
          const candidateUrl = sub.fileUrl;
          if (sub.fileBlobKey) await deletePdfBlob(sub.fileBlobKey);
          state.sharedSubmissions = state.sharedSubmissions.filter((s) => s.id !== id);
          saveSharedSubmissions();
          window.UI.Toast.success("Upload deleted");
          renderCurrentScreen();
          maybeDeleteFilesAndSyncDataToGitHub([candidateUrl], `Delete upload ${sub.title}`);
        }
      } else if (action === "view-pdf") await openPdfModal(id);
      else if (action === "download-pdf") {
        const a = state.assignments.find((x) => x.id === id);
        const resolved = a ? await resolveResourceHref(a) : null;
        if (!resolved) { window.UI.Toast.error("No PDF attached."); return; }
        triggerDownload(resolved.downloadUrl, resolved.fileName, resolved.isDrive);
        window.UI.Toast.success(`Downloading ${resolved.fileName}`);
      } else if (action === "open-detail") navigate("detail", id);
      else if (action === "open-add-modal") openAssignmentFormModal();
      else if (action === "edit-assignment") {
        const a = state.assignments.find((x) => x.id === id);
        if (a) openAssignmentFormModal(a);
      } else if (action === "delete-assignment") {
        const a = state.assignments.find((x) => x.id === id);
        if (a && confirm(`Delete "${a.unit} ${a.title}"?`)) {
          const linkedSubs = state.sharedSubmissions.filter((s) => s.assignmentId === id);
          const candidateUrls = [a.pdfUrl, ...linkedSubs.map((s) => s.fileUrl)];
          if (a.pdfBlobKey) await deletePdfBlob(a.pdfBlobKey);
          for (const sub of linkedSubs) {
            if (sub.fileBlobKey) await deletePdfBlob(sub.fileBlobKey);
          }
          state.sharedSubmissions = state.sharedSubmissions.filter((s) => s.assignmentId !== id);
          state.assignments = state.assignments.filter((x) => x.id !== id);
          state.submittedIds.delete(id);
          saveSharedSubmissions();
          saveAssignments();
          saveSubmitted();
          window.UI.Toast.success("Assignment deleted");
          renderCurrentScreen();
          maybeDeleteFilesAndSyncDataToGitHub(candidateUrls, `Delete assignment ${a.subjectCode} ${a.unit}`);
        }
      } else if (action === "open-add-practical") openPracticalFormModal();
      else if (action === "edit-practical") {
        const p = state.practicals.find((x) => x.id === id);
        if (p) openPracticalFormModal(p);
      } else if (action === "toggle-complete") {
        if (state.submittedIds.has(id)) {
          state.submittedIds.delete(id);
          window.UI.Toast.info("Marked pending");
        } else {
          state.submittedIds.add(id);
          window.UI.Toast.success("Marked submitted");
        }
        saveSubmitted();
        renderCurrentScreen();
      } else if (action === "clear-filters") {
        state.filterStatus = "all";
        state.filterSubject = "ALL";
        state.filterSem = "ALL";
        state.searchQuery = "";
        document.getElementById("globalSearchInput").value = "";
        renderAssignments();
      } else if (action === "clear-feed-filters") {
        state.feedCategory = "all";
        state.feedSubject = "ALL";
        state.feedSem = "ALL";
        state.feedSearch = "";
        document.getElementById("globalSearchInput").value = "";
        renderFeed();
      } else if (action === "remind-pending") {
        const a = state.assignments.find((x) => x.id === id);
        if (!a) return;
        const msg = `Reminder (${state.siteConfig.title}): ${a.subjectCode} — ${a.unit}${a.title ? ` (${a.title})` : ""} is due on ${formatDate(a.dueDate)}. Upload your copy on the portal!`;
        try {
          await navigator.clipboard.writeText(msg);
          window.UI.Toast.success("Reminder copied to clipboard!");
        } catch (_) {
          window.UI.Toast.info("Reminder ready to share");
        }
      } else if (action === "dismiss-gh-banner") {
        clearTimeout(ghSyncState.hideTimer);
        if (ghSyncState.activeCount === 0) {
          ghSyncState.phase = "idle";
          ghSyncState.actionRoute = "";
          updateGhSyncStatusUi();
        }
      } else if (action === "go-gh-banner-route") {
        const target = ghSyncState.actionRoute || "assignments";
        ghSyncState.actionRoute = "";
        updateGhSyncStatusUi();
        navigate(target);
      } else if (action === "open-gh-sync") {
        openGitHubSyncModal();
      } else if (action === "gh-sync-now") {
        if (!isGhAutoSyncReady()) {
          openGitHubSyncModal();
        } else {
          window.UI.Toast.info("Syncing portal data to GitHub...");
          maybeSyncDataOnlyToGitHub("Sync FreeMarks portal data to GitHub");
        }
      } else if (action === "export-data") {
        exportFile(`window.LNCT_DATA = ${JSON.stringify(buildExportPayload(), null, 2)};\n`, "data.js", "application/javascript");
        window.UI.Toast.success("Exported data.js");
      } else if (action === "export-json") {
        exportFile(JSON.stringify({ ...buildExportPayload(), siteConfig: state.siteConfig }, null, 2), "freemarks-backup.json", "application/json");
        window.UI.Toast.success("Backup JSON downloaded");
      } else if (action === "import-json") {
        document.getElementById("importJsonInput").click();
      } else if (action === "reset-data") {
        if (confirm("Reset assignments to default list?")) {
          localStorage.removeItem(KEYS.ASSIGNMENTS);
          state.assignments = structuredClone(window.LNCT_DATA.assignments);
          renderCurrentScreen();
          window.UI.Toast.success("Reset to default assignments");
        }
      } else if (action === "reset-all-site") {
        if (confirm("Reset portal data and settings back to defaults?")) {
          Object.values(KEYS).forEach((k) => { if (k !== KEYS.USER) localStorage.removeItem(k); });
          loadState();
          renderCurrentScreen();
          window.UI.Toast.success("Portal reset to defaults");
        }
      }
    });

    // Inline practical PDF upload
    document.body.addEventListener("change", async (e) => {
      const pracUpload = e.target.closest("[data-prac-upload]");
      if (pracUpload) {
        const perm = canCurrentUserUpload("practical");
        if (!perm.allowed) {
          pracUpload.value = "";
          window.UI.Toast.error(perm.reason);
          return;
        }
        const file = pracUpload.files?.[0];
        if (!file) return;
        const sizeErr = validateGhUploadFile(file);
        if (sizeErr && isCR() && isGhAutoSyncReady()) {
          pracUpload.value = "";
          window.UI.Toast.error(sizeErr);
          return;
        }
        const pracId = pracUpload.dataset.pracUpload;
        const blobKey = `prac-${pracId}`;
        try {
          await savePdfBlob(blobKey, file);
        } catch (_) {
          window.UI.Toast.error("Could not save PDF locally.");
          return;
        }
        state.practicals = state.practicals.map((p) =>
          p.id === pracId ? { ...p, done: true, pdfBlobKey: blobKey, pdfName: file.name, completedDate: new Date().toISOString().slice(0, 10) } : p
        );
        savePracticals();
        const targetPrac = state.practicals.find((p) => p.id === pracId);
        if (isCR() && targetPrac) {
          upsertCrFeedEntry({
            sourceId: pracId,
            subjectCode: targetPrac.subjectCode,
            assignmentId: "",
            category: "practical",
            title: `${targetPrac.number}${targetPrac.title ? ` — ${targetPrac.title}` : ""}`,
            description: targetPrac.aim || "",
            file,
            fileName: file.name,
            fileBlobKey: blobKey
          });
        }
        if (isCR() && isGhAutoSyncReady()) {
          window.UI.Toast.info(`Saved "${file.name}" locally — uploading to GitHub...`);
          maybeSyncFileAndDataToGitHub({
            file,
            prefix: pracId,
            commitMsg: `Upload practical PDF ${pracId} (${file.name})`,
            onRepoPath: (repoPath) => {
              state.practicals = state.practicals.map((p) =>
                p.id === pracId ? { ...p, pdfUrl: repoPath } : p
              );
              savePracticals();
              state.sharedSubmissions = state.sharedSubmissions.map((s) =>
                s.id === `cr-${pracId}` ? { ...s, fileUrl: repoPath } : s
              );
              saveSharedSubmissions();
            }
          });
        } else if (isCR()) {
          const msg = `Saved "${file.name}" locally only — connect GitHub Sync to publish for everyone.`;
          window.UI.Toast.info(msg);
          showLocalOnlyBanner(msg);
        } else {
          window.UI.Toast.info(`Saved "${file.name}" in this browser only.`);
        }
        renderCurrentScreen();
      }
    });

    window.matchMedia?.("(prefers-color-scheme: dark)")?.addEventListener("change", () => {
      if (state.themePref === "system") {
        applyTheme("system");
        renderCurrentScreen();
      }
    });
  }

  // ---------- Boot ----------
  loadState();
  bindGlobalEvents();
  renderCurrentScreen();
  syncLiveDataFromGitHub();
})();
