# FreeMarks by Gagan.S

Share • Learn • Excel — A fast, clean, zero-build study portal designed for students to browse, upload, bookmark, filter, and preview **PYQs, notes, unit-wise syllabus, practical records, and assignments** in one organized workspace.

Live Site: **[FreeMarks on GitHub Pages](https://gagansuryawanshi206.github.io/NOTSS-BY-GAGAN/)**

---

## Features

- **Study Resources & PYQs**: Direct one-click **PYQ** link on the login screen and sidebar navigation, plus unit-wise subject syllabus modal (`Ctrl + K` quick jump supported).
- **Unified PDF List & Reader**: Clean horizontal file rows across Dashboard, Assignments, Practicals, Class Feed, and Assignment Detail with folded-corner file badges (`PDF`, `DOC`, `PPT`, `IMG`), one-click **View** modal, and direct download.
- **Semester & Subject Filtering/Sorting**: Filter and sort materials by **Semester (`Sem 1`–`Sem 8`)**, **Subject**, **Category** (`Solved Assignment`, `Notes & Summary`, `Practical Lab Record`, `Question Paper`), status, or recency.
- **Quick Upload & Bookmarks**: Drag-and-drop upload card, bookmarks filter, downloads counter, and helpful upvotes/comments on shared files.
- **Role-Based Access**:
  - **Student Sign-In**: Clean single-card login with compulsory Full Name & Enrollment Number, plus direct **PYQ** access.
  - **CR / Admin Console**: Password-protected management for Assignments, Practicals, Student Uploads, and **Upload Access** permissions (global toggles + per-student restrict/allow).
  - **Site Editor**: Customize portal branding, accent color with live preview, subjects & semesters, exam dates, and full JSON/`data.js` export/import.
- **Responsive & Theme-Ready**: Full **Light** and **Dark** mode, desktop collapsible sidebar, mobile slide-over navigation drawer, swipeable filter pills, and a 5-tab mobile bottom dock.

---

## Project Structure

```text
├── index.html               # App shell, single-card login page, topbar & views
├── theme.js                 # Theme tokens, subject badge colors, and brand defaults
├── theme.css                # Complete self-contained light/dark & responsive stylesheet
├── data.js                  # Starter subjects, syllabus units, assignments, practicals & exams
├── app.js                   # State persistence, rendering, PDF viewer, upload permissions & Site Editor
├── assets/
│   ├── unishare-logo.svg    # Original graduation cap & open book emblem & favicon
│   └── hero-student.jpg     # Dashboard welcome illustration
├── components/ui/           # Zero-build UI primitives (Button, Input, Modal, Toast, FileDropzone, etc.)
└── pdfs/                    # Starter assignment & practical PDFs
```

---

## Running Locally

Because FreeMarks is a pure static HTML/CSS/JavaScript app with zero build dependencies:

1. Download or clone this repository.
2. Open `index.html` directly in Chrome, Edge, or Firefox (or serve the folder with any static server such as VS Code Live Server).

---

## Updating Content for Everyone

Changes made in the browser are saved locally in `localStorage` / `IndexedDB` first. To publish updated assignments, practicals, subjects, or branding to all users on GitHub Pages:

1. Sign in as **Admin / CR** and make your changes in **CR Console** or **Site Editor**.
2. Go to **Site Editor → Publish & Reset → Export Full `data.js`**.
3. Commit the updated `data.js` (and any new files inside `pdfs/`) to the `main` branch.
