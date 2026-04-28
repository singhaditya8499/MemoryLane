import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";
import { firebaseConfig, memoryLaneCollections } from "./firebase-config.generated.js";

const fallbackImage = {
  src: "assets/memories/forest-overlook.png",
  alt: "MemoryLane landscape placeholder",
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

export async function listMemories() {
  const memoriesRef = collection(db, memoryLaneCollections.memories);
  const snapshot = await getDocs(query(memoriesRef, orderBy("start_date", "desc")));
  return snapshot.docs.map((entry) => normalizeMemory(entry.id, entry.data()));
}

export async function getMemory(id) {
  if (!id) return null;

  const memoryRef = doc(db, memoryLaneCollections.memories, id);
  const snapshot = await getDoc(memoryRef);
  return snapshot.exists() ? normalizeMemory(snapshot.id, snapshot.data()) : null;
}

export async function addTrip(formData) {
  const people = splitList(formData.get("people"));
  const imageUrls = splitLines(formData.get("imageUrls"));
  const title = cleanText(formData.get("title")) || "Untitled memory";
  const category = cleanText(formData.get("category")) || "Trip";
  const location = cleanText(formData.get("location"));
  const date = cleanText(formData.get("date"));
  const summary = cleanText(formData.get("summary"));
  const details = parseDetails(formData.get("details"));

  const companions = people.map((name) => ({
    display_name: name,
    normalized_name: name.toLowerCase(),
  }));

  const memoryRef = await addDoc(collection(db, memoryLaneCollections.memories), {
    title,
    category,
    description: summary,
    summary,
    start_date: date,
    end_date: date,
    location,
    route_summary: location,
    transport_mode: category,
    companions,
    companion_search_keys: companions.map((person) => person.normalized_name),
    images: imageUrls.map((src, index) => ({
      src,
      alt: `${title} photo ${index + 1}`,
    })),
    details,
    status: "completed",
    completed_at: date || null,
    created_at: serverTimestamp(),
    updated_at: serverTimestamp(),
  });

  await Promise.all(
    companions.map((person) =>
      setDoc(doc(db, memoryLaneCollections.people, toDocumentId(person.normalized_name)), {
        display_name: person.display_name,
        normalized_name: person.normalized_name,
        updated_at: serverTimestamp(),
      }, { merge: true })
    )
  );

  return { id: memoryRef.id };
}

function normalizeMemory(id, raw) {
  const title = raw.title || raw.name || "Untitled memory";
  const category = raw.category || raw.memory_type || raw.transport_mode || "Trip";
  const people = normalizePeople(raw.people || raw.companions || []);
  const date = normalizeDate(raw.date || raw.start_date || raw.completed_at);
  const location =
    raw.location ||
    raw.route_summary ||
    raw.start_destination?.name ||
    raw.end_destination?.name ||
    "Location TBD";
  const summary = raw.summary || raw.description || raw.route_summary || "";
  const details = normalizeDetails(raw);
  const images = normalizeImages(raw, title);

  return {
    id,
    title,
    category,
    people,
    date,
    location,
    details,
    summary,
    images,
  };
}

function normalizePeople(people) {
  return people
    .map((person) => {
      if (typeof person === "string") return person;
      return person.display_name || person.name || "";
    })
    .map(cleanText)
    .filter(Boolean);
}

function normalizeDate(value) {
  if (!value) return "";
  if (typeof value === "string") return value.slice(0, 10);
  if (typeof value.toDate === "function") return value.toDate().toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

function normalizeDetails(raw) {
  const details = Array.isArray(raw.details) ? raw.details : [];
  const normalized = details
    .map((item) => ({
      label: cleanText(item.label),
      value: cleanText(item.value),
    }))
    .filter((item) => item.label && item.value);

  if (raw.transport_mode && !normalized.some((item) => item.label === "Memory type")) {
    normalized.unshift({ label: "Memory type", value: raw.transport_mode });
  }

  if (raw.total_duration_minutes) {
    normalized.push({ label: "Time spent", value: formatMinutes(raw.total_duration_minutes) });
  }

  if (raw.end_date && raw.end_date !== raw.start_date) {
    normalized.push({ label: "End date", value: normalizeDate(raw.end_date) });
  }

  return normalized;
}

function normalizeImages(raw, title) {
  const fromImages = Array.isArray(raw.images) ? raw.images : [];
  const fromUrls = Array.isArray(raw.image_urls) ? raw.image_urls : [];
  const fromStops = Array.isArray(raw.stops)
    ? raw.stops.flatMap((stop) => stop.photos || stop.image_urls || [])
    : [];

  const images = [...fromImages, ...fromUrls, ...fromStops]
    .map((image, index) => {
      if (typeof image === "string") {
        return { src: image, alt: `${title} photo ${index + 1}` };
      }

      return {
        src: image.src || image.url || image.path || "",
        alt: image.alt || image.caption || `${title} photo ${index + 1}`,
      };
    })
    .filter((image) => image.src);

  return images.length ? images : [fallbackImage];
}

function parseDetails(value) {
  return splitLines(value)
    .map((line) => {
      const separatorIndex = line.indexOf(":");
      if (separatorIndex === -1) return null;
      return {
        label: cleanText(line.slice(0, separatorIndex)),
        value: cleanText(line.slice(separatorIndex + 1)),
      };
    })
    .filter((item) => item?.label && item?.value);
}

function splitList(value) {
  return cleanText(value)
    .split(",")
    .map(cleanText)
    .filter(Boolean);
}

function splitLines(value) {
  return cleanText(value)
    .split(/\r?\n/)
    .map(cleanText)
    .filter(Boolean);
}

function cleanText(value) {
  return String(value || "").trim();
}

function formatMinutes(minutes) {
  const total = Number(minutes);
  if (!Number.isFinite(total) || total <= 0) return "";
  const hours = Math.floor(total / 60);
  const remainder = total % 60;
  if (!hours) return `${remainder} min`;
  if (!remainder) return `${hours} hr`;
  return `${hours} hr ${remainder} min`;
}

function toDocumentId(value) {
  return cleanText(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || crypto.randomUUID();
}
