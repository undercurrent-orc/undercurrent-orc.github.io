const SHEET_ID = "1usgXV0Heyf1VD4YlU5sf1MOKwCmxn5TcsPeY8bA-qXY";
const SHEET_NAME = "LIVE";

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

async function loadLives() {
  const query = encodeURIComponent("select * where A = true");
  const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json&sheet=${encodeURIComponent(SHEET_NAME)}&tq=${query}`;
  try {
    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok) throw new Error(`Sheet request failed: ${response.status}`);
    const text = await response.text();
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start === -1 || end === -1) throw new Error("Unexpected sheet response");
    const payload = JSON.parse(text.slice(start, end + 1));
    renderLives(payload.table?.rows || []);
  } catch (error) {
    console.warn("Live schedule is temporarily unavailable.", error);
  }
}

loadLives();
