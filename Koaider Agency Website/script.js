const yearEl = document.getElementById("year");
const projectBoard = document.getElementById("projectBoard");
const projectTemplate = document.getElementById("projectTemplate");
const navToggleEl = document.querySelector(".nav-toggle");
const navLinksEl = document.getElementById("primaryNav");
const hireFormEl = document.getElementById("hireForm");
const hireStatusEl = document.getElementById("hireStatus");
const hireToastEl = document.getElementById("hireToast");
const DATA_SOURCE_DEFAULTS = Object.freeze({
  remoteJsonUrl: "",
  requestTimeoutMs: 8000,
});
let hireToastTimerId = 0;

if (yearEl) {
  yearEl.textContent = String(new Date().getFullYear());
}

function normalizeUrl(rawUrl) {
  const value = String(rawUrl || "").trim();
  if (!value) {
    return "";
  }
  if (value.startsWith("http://") || value.startsWith("https://")) {
    return value;
  }
  return `https://${value}`;
}

function isValidProject(project) {
  return (
    project &&
    typeof project === "object" &&
    typeof project.title === "string" &&
    typeof project.description === "string"
  );
}

function getDataSourceConfig() {
  const rawConfig = window.PORTFOLIO_DATA_SOURCE || {};
  const remoteJsonUrl = typeof rawConfig.remoteJsonUrl === "string"
    ? rawConfig.remoteJsonUrl.trim()
    : DATA_SOURCE_DEFAULTS.remoteJsonUrl;

  const timeoutValue = Number(rawConfig.requestTimeoutMs);
  const requestTimeoutMs = Number.isFinite(timeoutValue)
    ? Math.max(1200, timeoutValue)
    : DATA_SOURCE_DEFAULTS.requestTimeoutMs;

  return {
    remoteJsonUrl,
    requestTimeoutMs,
  };
}

function getLocalProjects() {
  const local = Array.isArray(window.PROJECTS_DATA) ? window.PROJECTS_DATA : [];
  return local.filter(isValidProject);
}

async function fetchWithTimeout(url, timeoutMs) {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, {
      method: "GET",
      cache: "no-store",
      signal: controller.signal,
    });
  } finally {
    window.clearTimeout(timeoutId);
  }
}

async function fetchRemoteProjects() {
  const config = getDataSourceConfig();
  if (!config.remoteJsonUrl) {
    return null;
  }

  try {
    const response = await fetchWithTimeout(config.remoteJsonUrl, config.requestTimeoutMs);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const payload = await response.json();
    if (!Array.isArray(payload)) {
      throw new Error("Remote data is not an array.");
    }

    return payload.filter(isValidProject);
  } catch (error) {
    console.warn("Remote portfolio data load failed. Using local fallback data.", error);
    return null;
  }
}

async function loadProjects() {
  const remoteProjects = await fetchRemoteProjects();
  if (Array.isArray(remoteProjects)) {
    return remoteProjects;
  }
  return getLocalProjects();
}

function closeAllCards(exceptCard) {
  if (!projectBoard) {
    return;
  }

  const openCards = projectBoard.querySelectorAll(".project-card.is-open");
  openCards.forEach((card) => {
    if (card === exceptCard) {
      return;
    }
    const toggle = card.querySelector(".project-toggle");
    card.classList.remove("is-open");
    if (toggle) {
      toggle.setAttribute("aria-expanded", "false");
    }
  });
}

function attachCardBehavior(card) {
  const toggle = card.querySelector(".project-toggle");
  const panel = card.querySelector(".project-panel");

  if (!toggle || !panel) {
    return;
  }

  toggle.addEventListener("click", () => {
    const opening = !card.classList.contains("is-open");
    closeAllCards(card);

    if (!opening) {
      card.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
      return;
    }

    card.classList.add("is-open");
    toggle.setAttribute("aria-expanded", "true");

    panel.classList.remove("animate-bounce");
    void panel.offsetWidth;
    panel.classList.add("animate-bounce");
  });

  panel.addEventListener("animationend", () => {
    panel.classList.remove("animate-bounce");
  });
}

function buildProjectCard(project) {
  if (!projectTemplate || !projectTemplate.content.firstElementChild) {
    return null;
  }

  const node = projectTemplate.content.firstElementChild.cloneNode(true);
  const title = node.querySelector(".project-title");
  const board = node.querySelector(".project-board-name");
  const description = node.querySelector(".project-description");
  const desktopFrame = node.querySelector(".desktop-frame");
  const phoneFrame = node.querySelector(".phone-frame");
  const projectOpen = node.querySelector(".project-open");

  title.textContent = project.title || "Untitled Website";
  board.textContent = (project.board || "Web Project").trim() || "Web Project";
  description.textContent = project.description || "No description provided.";

  const desktopUrl = normalizeUrl(project.desktop || "");
  const phoneUrl = normalizeUrl(project.phone || "");

  function applyPreview(frameEl, url) {
    if (!frameEl) {
      return;
    }

    if (!url) {
      frameEl.removeAttribute("src");
      frameEl.hidden = true;
      return;
    }

    frameEl.hidden = false;
    frameEl.src = url;
  }

  applyPreview(desktopFrame, desktopUrl);
  applyPreview(phoneFrame, phoneUrl);

  if (projectOpen) {
    function setSplitLabel(leftWord, rightWord) {
      projectOpen.innerHTML = "";
      const left = document.createElement("span");
      left.className = "open-word";
      left.textContent = leftWord;
      const right = document.createElement("span");
      right.className = "website-word";
      right.textContent = rightWord;
      projectOpen.appendChild(left);
      projectOpen.appendChild(right);
    }

    const openUrl = desktopUrl || phoneUrl;
    if (!openUrl) {
      projectOpen.removeAttribute("href");
      setSplitLabel("URL", "MISSING");
      projectOpen.classList.add("is-disabled");
      projectOpen.setAttribute("aria-disabled", "true");
    } else {
      projectOpen.href = openUrl;
      setSplitLabel("OPEN", "WEBSITE");
      projectOpen.classList.remove("is-disabled");
      projectOpen.removeAttribute("aria-disabled");
    }
  }

  attachCardBehavior(node);
  return node;
}

function renderEmptyState(message) {
  if (!projectBoard) {
    return;
  }
  projectBoard.innerHTML = "";
  const empty = document.createElement("p");
  empty.className = "empty-state";
  empty.textContent = message;
  projectBoard.appendChild(empty);
}

function renderProjects(projects) {
  if (!projectBoard) {
    return;
  }

  projectBoard.innerHTML = "";

  if (!projects.length) {
    renderEmptyState("No websites added yet. Add your latest built work to this site and republish.");
    return;
  }

  projects.forEach((project) => {
    const card = buildProjectCard(project);
    if (card) {
      projectBoard.appendChild(card);
    }
  });
}

function initBackgroundShapeSpin() {
  const shapes = Array.from(document.querySelectorAll(".shape"));
  if (!shapes.length) {
    return;
  }

  let ticking = false;

  function update() {
    const y = window.scrollY || window.pageYOffset || 0;
    shapes.forEach((shape, index) => {
      const direction = index % 2 === 0 ? 1 : -1;
      const base = (index + 1) * 12;
      const spin = y * 0.08 * direction + base;
      shape.style.transform = `rotate(${spin}deg)`;
    });
    ticking = false;
  }

  function onScroll() {
    if (ticking) {
      return;
    }
    ticking = true;
    window.requestAnimationFrame(update);
  }

  update();
  window.addEventListener("scroll", onScroll, { passive: true });
}

function initMobileNav() {
  if (!navToggleEl || !navLinksEl) {
    return;
  }

  function closeMenu() {
    navLinksEl.classList.remove("is-open");
    navToggleEl.classList.remove("is-active");
    navToggleEl.setAttribute("aria-expanded", "false");
    document.body.classList.remove("menu-open");
  }

  navToggleEl.addEventListener("click", () => {
    const opening = !navLinksEl.classList.contains("is-open");
    navLinksEl.classList.toggle("is-open", opening);
    navToggleEl.classList.toggle("is-active", opening);
    navToggleEl.setAttribute("aria-expanded", opening ? "true" : "false");
    document.body.classList.toggle("menu-open", opening);
  });

  navLinksEl.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", closeMenu);
  });

  document.addEventListener("click", (event) => {
    if (!navLinksEl.classList.contains("is-open")) {
      return;
    }

    const target = event.target;
    if (!(target instanceof Element)) {
      return;
    }

    if (navLinksEl.contains(target) || navToggleEl.contains(target)) {
      return;
    }

    closeMenu();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeMenu();
    }
  });

  window.addEventListener("resize", () => {
    if (window.innerWidth > 740) {
      closeMenu();
    }
  });
}

function setHireStatus(message, state = "") {
  if (!hireStatusEl) {
    return;
  }

  hireStatusEl.textContent = message || "";
  hireStatusEl.classList.remove("is-error", "is-success");

  if (state === "error") {
    hireStatusEl.classList.add("is-error");
  } else if (state === "success") {
    hireStatusEl.classList.add("is-success");
  }
}

function showHireToast(message) {
  if (!hireToastEl) {
    return;
  }

  const textNode = hireToastEl.querySelector(".hire-toast-text");
  if (textNode && message) {
    textNode.textContent = message;
  }

  hireToastEl.setAttribute("aria-hidden", "false");
  hireToastEl.classList.add("is-visible");

  window.clearTimeout(hireToastTimerId);
  hireToastTimerId = window.setTimeout(() => {
    hireToastEl.classList.remove("is-visible");
    hireToastEl.setAttribute("aria-hidden", "true");
  }, 5000);
}

function readHireField(formData, key) {
  return String(formData.get(key) || "").trim();
}

async function sendHireRequest(payload) {
  const response = await fetch("/.netlify/functions/hire-request", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(typeof data.error === "string" ? data.error : "Could not send your request right now.");
  }
}

function initHireForm() {
  if (!hireFormEl) {
    return;
  }

  hireFormEl.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!(hireFormEl instanceof HTMLFormElement)) {
      return;
    }

    if (!hireFormEl.reportValidity()) {
      return;
    }

    const formData = new FormData(hireFormEl);
    const payload = {
      name: readHireField(formData, "name"),
      email: readHireField(formData, "email"),
      projectType: readHireField(formData, "projectType"),
      budget: readHireField(formData, "budget"),
      contactInfo: readHireField(formData, "contactInfo"),
      projectBrief: readHireField(formData, "projectBrief"),
      company: readHireField(formData, "company"),
    };

    const submitButton = hireFormEl.querySelector("button[type=\"submit\"]");
    if (submitButton instanceof HTMLButtonElement) {
      submitButton.disabled = true;
    }

    setHireStatus("Sending your request...");

    try {
      await sendHireRequest(payload);
      hireFormEl.reset();
      setHireStatus("Request sent successfully.", "success");
      showHireToast("Thanks for reaching out. Our agency will review your request shortly.");
    } catch (error) {
      const isLocalFile = window.location.protocol === "file:";
      const message = isLocalFile
        ? "Secure email sending works on the deployed site."
        : (error instanceof Error && error.message) || "Could not send your request right now.";
      setHireStatus(message, "error");
    } finally {
      if (submitButton instanceof HTMLButtonElement) {
        submitButton.disabled = false;
      }
    }
  });
}

async function initPortfolio() {
  initMobileNav();
  initHireForm();
  renderEmptyState("Loading websites...");
  const projects = await loadProjects();
  renderProjects(projects);
  initBackgroundShapeSpin();
}

initPortfolio();
