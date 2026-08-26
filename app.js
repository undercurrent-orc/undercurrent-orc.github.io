const SHEET_ID = "1usgXV0Heyf1VD4YlU5sf1MOKwCmxn5TcsPeY8bA-qXY";
const LIVE_SHEET_NAME = "LIVE";
const VIDEO_SHEET_NAME = "VIDEO";

const menuButton = document.querySelector(".menu-button");
const mobileMenu = document.querySelector(".mobile-menu");

function setMenu(open) {
  menuButton.setAttribute("aria-expanded", String(open));
  menuButton.setAttribute("aria-label", open ? "メニューを閉じる" : "メニューを開く");
  mobileMenu.classList.toggle("is-open", open);
  document.body.style.overflow = open ? "hidden" : "";
}

menuButton.addEventListener("click", () => setMenu(menuButton.getAttribute("aria-expanded") !== "true"));
mobileMenu.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => setMenu(false)));
window.addEventListener("keydown", (event) => {
  if (event.key === "Escape") setMenu(false);
});

document.documentElement.classList.add("motion-ready");
const revealObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        revealObserver.unobserve(entry.target);
      }
    });
  },
  { rootMargin: "0px 0px -12%", threshold: 0.08 },
);
document.querySelectorAll(".reveal").forEach((element) => revealObserver.observe(element));
document.querySelector("#year").textContent = new Date().getFullYear();

function cellValue(cell) {
  if (!cell) return "";
  if (cell.f !== undefined && cell.f !== null) return String(cell.f).trim();
  if (cell.v !== undefined && cell.v !== null) return String(cell.v).trim();
  return "";
}

function isPublished(cell) {
  const value = cell?.v ?? cell?.f;
  return value === true || ["true", "yes", "公開", "1"].includes(String(value).trim().toLowerCase());
}

function dateSortValue(cell) {
  const raw = String(cell?.v ?? "");
  const match = raw.match(/^Date\((\d+),(\d+),(\d+)\)$/);
  if (match) return new Date(Number(match[1]), Number(match[2]), Number(match[3])).getTime();
  const parsed = Date.parse(cellValue(cell).replace(/\./g, "/"));
  return Number.isNaN(parsed) ? Number.MAX_SAFE_INTEGER : parsed;
}

function safeHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

function youtubeVideoId(value) {
  const url = safeHttpUrl(value);
  if (!url) return null;

  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "");
    let id = null;

    if (host === "youtu.be") id = parsed.pathname.split("/").filter(Boolean)[0];
    if (["youtube.com", "m.youtube.com"].includes(host)) {
      if (parsed.pathname === "/watch") id = parsed.searchParams.get("v");
      if (["/embed/", "/shorts/", "/live/"].some((prefix) => parsed.pathname.startsWith(prefix))) {
        id = parsed.pathname.split("/").filter(Boolean)[1];
      }
    }

    return id && /^[\w-]{6,}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

function driveVideoId(value) {
  const url = safeHttpUrl(value);
  if (!url) return null;

  try {
    const parsed = new URL(url);
    if (parsed.hostname !== "drive.google.com") return null;
    const pathMatch = parsed.pathname.match(/\/file\/d\/([\w-]+)/);
    const id = pathMatch?.[1] || parsed.searchParams.get("id");
    return id && /^[\w-]{10,}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

function videoEmbedUrl(value) {
  const youtubeId = youtubeVideoId(value);
  if (youtubeId) return `https://www.youtube-nocookie.com/embed/${youtubeId}`;

  const driveId = driveVideoId(value);
  if (driveId) return `https://drive.google.com/file/d/${driveId}/preview`;

  return null;
}

function addDetail(parent, label, value) {
  if (!value) return;
  const item = document.createElement("div");
  const term = document.createElement("span");
  const content = document.createElement("strong");
  term.textContent = label;
  content.textContent = value;
  item.append(term, content);
  parent.append(item);
}

function renderLives(rows) {
  const section = document.querySelector("#live");
  const list = document.querySelector("#live-list");
  const published = rows
    .filter((row) => isPublished(row.c?.[0]) && cellValue(row.c?.[1]) && cellValue(row.c?.[2]))
    .sort((a, b) => dateSortValue(a.c?.[1]) - dateSortValue(b.c?.[1]));

  if (!published.length) return;

  published.forEach((row) => {
    const cells = row.c || [];
    const article = document.createElement("article");
    article.className = "live-item reveal is-visible";

    const date = document.createElement("time");
    date.textContent = cellValue(cells[1]);

    const body = document.createElement("div");
    body.className = "live-item-body";
    const title = document.createElement("h3");
    title.textContent = cellValue(cells[2]);
    const venue = document.createElement("p");
    venue.className = "live-venue";
    venue.textContent = cellValue(cells[3]);
    body.append(title);
    if (venue.textContent) body.append(venue);

    const details = document.createElement("div");
    details.className = "live-details";
    addDetail(details, "OPEN", cellValue(cells[4]));
    addDetail(details, "START", cellValue(cells[5]));
    addDetail(details, "PRICE", cellValue(cells[6]));
    if (details.children.length) body.append(details);

    const note = cellValue(cells[8]);
    if (note) {
      const noteElement = document.createElement("p");
      noteElement.className = "live-note";
      noteElement.textContent = note;
      body.append(noteElement);
    }

    const reservationUrl = safeHttpUrl(cellValue(cells[7]));
    if (reservationUrl) {
      const link = document.createElement("a");
      link.className = "live-link";
      link.href = reservationUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = "Details / Ticket →";
      body.append(link);
    }

    article.append(date, body);
    list.append(article);
  });

  section.hidden = false;
}

function renderVideos(rows) {
  const section = document.querySelector("#video");
  const list = document.querySelector("#video-list");
  const published = rows.filter((row) => {
    const cells = row.c || [];
    return isPublished(cells[0]) && cellValue(cells[1]) && safeHttpUrl(cellValue(cells[3]));
  });

  if (!published.length) return;

  published.forEach((row, index) => {
    const cells = row.c || [];
    const titleText = cellValue(cells[1]);
    const dateText = cellValue(cells[2]);
    const sourceUrl = safeHttpUrl(cellValue(cells[3]));
    const descriptionText = cellValue(cells[4]);
    const embedUrl = videoEmbedUrl(sourceUrl);

    const article = document.createElement("article");
    article.className = "video-item reveal is-visible";

    const frame = document.createElement("div");
    frame.className = "video-frame";

    if (embedUrl) {
      const iframe = document.createElement("iframe");
      iframe.src = embedUrl;
      iframe.title = `${titleText} 動画プレーヤー`;
      iframe.loading = "lazy";
      iframe.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
      iframe.allowFullscreen = true;
      frame.append(iframe);
    } else {
      const link = document.createElement("a");
      link.className = "video-fallback";
      link.href = sourceUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = "Watch video →";
      frame.append(link);
    }

    const meta = document.createElement("div");
    meta.className = "video-meta";
    const number = document.createElement("span");
    number.className = "video-number";
    number.textContent = String(index + 1).padStart(2, "0");
    const title = document.createElement("h3");
    title.textContent = titleText;
    meta.append(number, title);

    if (dateText) {
      const date = document.createElement("time");
      date.textContent = dateText;
      meta.append(date);
    }

    if (descriptionText) {
      const description = document.createElement("p");
      description.textContent = descriptionText;
      meta.append(description);
    }

    const sourceLink = document.createElement("a");
    sourceLink.className = "video-source-link";
    sourceLink.href = sourceUrl;
    sourceLink.target = "_blank";
    sourceLink.rel = "noopener noreferrer";
    sourceLink.textContent = "Open video →";
    meta.append(sourceLink);

    article.append(frame, meta);
    list.append(article);
  });

  section.hidden = false;
}

async function loadSheetRows(sheetName) {
  const query = encodeURIComponent("select * where A = true");
  const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json&sheet=${encodeURIComponent(sheetName)}&tq=${query}`;
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) throw new Error(`Sheet request failed: ${response.status}`);
  const text = await response.text();
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end === -1) throw new Error("Unexpected sheet response");
  const payload = JSON.parse(text.slice(start, end + 1));
  return payload.table?.rows || [];
}

async function loadLives() {
  try {
    renderLives(await loadSheetRows(LIVE_SHEET_NAME));
  } catch (error) {
    console.warn("Live schedule is temporarily unavailable.", error);
  }
}

async function loadVideos() {
  try {
    renderVideos(await loadSheetRows(VIDEO_SHEET_NAME));
  } catch (error) {
    console.warn("Video archive is temporarily unavailable.", error);
  }
}

loadLives();
loadVideos();
