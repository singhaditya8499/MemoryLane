import { addTrip, getMemory, listMemories } from "./firebase-store.js";

const formatter = new Intl.DateTimeFormat("en", {
  month: "long",
  day: "numeric",
  year: "numeric",
});

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function formatDate(date) {
  if (!date) return "Date TBD";
  const parsed = new Date(`${date}T12:00:00`);
  return Number.isNaN(parsed.getTime()) ? date : formatter.format(parsed);
}

function createMetaItem(label, value) {
  return `
    <div class="meta-item">
      <span>${escapeHtml(label)}</span>
      <strong>${escapeHtml(value)}</strong>
    </div>
  `;
}

function createSlideshow(images, label, className) {
  const safeImages = images?.length
    ? images
    : [{ src: "assets/memories/forest-overlook.png", alt: "MemoryLane landscape placeholder" }];

  const slides = safeImages
    .map(
      (image, index) => `
        <img
          class="slide ${index === 0 ? "is-active" : ""}"
          src="${escapeHtml(image.src)}"
          alt="${escapeHtml(image.alt)}"
          loading="${index === 0 ? "eager" : "lazy"}"
        >
      `
    )
    .join("");

  const dots = safeImages
    .map(
      (_, index) => `
        <button
          class="slide-dot ${index === 0 ? "is-active" : ""}"
          type="button"
          aria-label="Show image ${index + 1} for ${escapeHtml(label)}"
          data-slide="${index}"
        ></button>
      `
    )
    .join("");

  return `
    <div class="slideshow ${className}" data-slideshow>
      <div class="slide-frame">${slides}</div>
      <div class="slide-controls">
        <button class="slide-button" type="button" data-direction="-1" aria-label="Previous image">‹</button>
        <div class="slide-dots">${dots}</div>
        <button class="slide-button" type="button" data-direction="1" aria-label="Next image">›</button>
      </div>
    </div>
  `;
}

async function renderHome() {
  const grid = document.querySelector("#memory-grid");
  if (!grid) return;

  grid.innerHTML = `<div class="state-panel">Loading memories...</div>`;

  try {
    const memories = await listMemories();
    const uniquePeople = new Set(memories.flatMap((memory) => memory.people));
    const uniqueCategories = new Set(memories.map((memory) => memory.category));

    document.querySelector("#stat-count").textContent = memories.length;
    document.querySelector("#stat-categories").textContent = uniqueCategories.size;
    document.querySelector("#stat-people").textContent = uniquePeople.size;

    if (!memories.length) {
      grid.innerHTML = `
        <div class="state-panel">
          <h3>No memories yet</h3>
          <p>Add your first trip when you are ready.</p>
          <a class="card-link" href="add.html">Add trip</a>
        </div>
      `;
      return;
    }

    grid.innerHTML = memories
      .map(
        (memory) => `
          <article class="memory-card">
            ${createSlideshow(memory.images, memory.title, "card-slideshow")}
            <div class="memory-card-body">
              <div>
                <p class="eyebrow">${escapeHtml(memory.category)} · ${escapeHtml(memory.location)}</p>
                <h3>${escapeHtml(memory.title)}</h3>
              </div>
              <p>${escapeHtml(memory.summary)}</p>
              <div class="card-meta">
                <span>${escapeHtml(formatDate(memory.date))}</span>
                <span>${escapeHtml(memory.people.join(", ") || "People TBD")}</span>
                <span>${escapeHtml(memory.location)}</span>
              </div>
              <a class="card-link" href="memory.html?id=${encodeURIComponent(memory.id)}">
                Open memory
              </a>
            </div>
          </article>
        `
      )
      .join("");
  } catch (error) {
    grid.innerHTML = `
      <div class="state-panel error-panel">
        <h3>Firebase is not ready yet</h3>
        <p>${escapeHtml(error.message)}</p>
      </div>
    `;
  }
}

async function renderDetail() {
  const detail = document.querySelector("#memory-detail");
  if (!detail) return;

  detail.innerHTML = `<section class="not-found"><p class="eyebrow">Loading</p><h1>Opening memory...</h1></section>`;

  try {
    const id = new URLSearchParams(window.location.search).get("id");
    const memory = await getMemory(id);

    if (!memory) {
      detail.innerHTML = `
        <section class="not-found">
          <p class="eyebrow">Memory not found</p>
          <h1>That memory is not in MemoryLane yet.</h1>
          <a class="card-link" href="index.html#memories">Back to all memories</a>
        </section>
      `;
      return;
    }

    const detailItems = [
      { label: "Date", value: formatDate(memory.date) },
      { label: "With", value: memory.people.join(", ") || "People TBD" },
      { label: "Location", value: memory.location },
      ...(memory.details || []),
    ];

    document.title = `${memory.title} | MemoryLane`;
    detail.innerHTML = `
      <article class="detail-layout">
        <section class="detail-copy" aria-labelledby="memory-title">
          <a class="back-link" href="index.html#memories">← All memories</a>
          <p class="eyebrow">${escapeHtml(memory.category)}</p>
          <h1 id="memory-title">${escapeHtml(memory.title)}</h1>
          <p class="detail-summary">${escapeHtml(memory.summary)}</p>
          <div class="detail-meta">
            ${detailItems.map((item) => createMetaItem(item.label, item.value)).join("")}
          </div>
        </section>
        <section aria-label="${escapeHtml(memory.title)} photos">
          ${createSlideshow(memory.images, memory.title, "detail-slideshow")}
        </section>
      </article>
    `;
  } catch (error) {
    detail.innerHTML = `
      <section class="not-found">
        <p class="eyebrow">Firebase error</p>
        <h1>MemoryLane could not load this memory.</h1>
        <p class="detail-summary">${escapeHtml(error.message)}</p>
        <a class="card-link" href="index.html#memories">Back to all memories</a>
      </section>
    `;
  }
}

function wireAddTripForm() {
  const form = document.querySelector("#add-trip-form");
  if (!form) return;

  const status = document.querySelector("#form-status");

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const submitButton = form.querySelector("button[type='submit']");
    submitButton.disabled = true;
    status.textContent = "Saving trip...";
    status.classList.remove("is-error");

    try {
      const result = await addTrip(new FormData(form));
      status.innerHTML = `Saved. <a href="memory.html?id=${encodeURIComponent(result.id)}">Open memory</a>`;
      form.reset();
    } catch (error) {
      status.textContent = error.message;
      status.classList.add("is-error");
    } finally {
      submitButton.disabled = false;
    }
  });
}

function setSlide(slideshow, nextIndex) {
  const slides = Array.from(slideshow.querySelectorAll(".slide"));
  const dots = Array.from(slideshow.querySelectorAll(".slide-dot"));
  if (!slides.length) return;

  const currentIndex = slides.findIndex((slide) => slide.classList.contains("is-active"));
  const normalizedIndex = (nextIndex + slides.length) % slides.length;

  if (currentIndex >= 0) {
    slides[currentIndex].classList.remove("is-active");
    dots[currentIndex].classList.remove("is-active");
  }

  slides[normalizedIndex].classList.add("is-active");
  dots[normalizedIndex].classList.add("is-active");
}

function wireSlideshows() {
  document.addEventListener("click", (event) => {
    const directionButton = event.target.closest("[data-direction]");
    const dotButton = event.target.closest("[data-slide]");
    const control = directionButton || dotButton;
    if (!control) return;

    const slideshow = control.closest("[data-slideshow]");
    const slides = Array.from(slideshow.querySelectorAll(".slide"));
    const currentIndex = slides.findIndex((slide) => slide.classList.contains("is-active"));

    if (directionButton) {
      setSlide(slideshow, currentIndex + Number(directionButton.dataset.direction));
    } else {
      setSlide(slideshow, Number(dotButton.dataset.slide));
    }
  });

  window.setInterval(() => {
    document.querySelectorAll("[data-slideshow]").forEach((slideshow) => {
      const slides = Array.from(slideshow.querySelectorAll(".slide"));
      const currentIndex = slides.findIndex((slide) => slide.classList.contains("is-active"));
      setSlide(slideshow, currentIndex + 1);
    });
  }, 6000);
}

renderHome();
renderDetail();
wireAddTripForm();
wireSlideshows();
