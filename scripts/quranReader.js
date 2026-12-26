// Quran page reader: shows the mushaf page and highlights the verse being recited

const API = "https://www.mp3quran.net/api";
const LAST_PAGE = 604;
const STORAGE_KEY = "quranPage";

// The pages are the Hafs text. Other rewayat number and word some verses
// differently, so highlighting them here would point at the wrong verse.
const HAFS = "حفص عن عاصم";

// Every Hafs recitation shares the same verse positions, but only some of the
// API's entries include them. These ones cover all 6236 verses.
const POSITION_READS = [20, 33, 56];

const messages = {
  en: {
    chooseReciter: "Choose a reciter above, then tap a verse to hear it.",
    tapVerse: "Tap a verse to hear it.",
    otherRewaya:
      "This page shows the Hafs text, so verses can't be highlighted or played one by one for other rewayat.",
    noTiming: "Verse timing isn't available for this recitation.",
    noRecording: "This reciter has no recording of this surah.",
    pageError: "This page couldn't be loaded. Check your connection.",
    audioError: "This recitation couldn't be played. Try another reciter.",
    pressPlay: "Press play to start the recitation.",
    next: "Next page",
    previous: "Previous page",
    play: "Play",
    pause: "Pause",
    verses: "Verses on this page",
    page: (n) => `Quran page ${n}`,
    verse: (surah, n) => `${surah}, verse ${n}`,
  },
  ar: {
    chooseReciter: "اختر قارئًا من الأعلى، ثم اضغط على آية لسماعها.",
    tapVerse: "اضغط على آية لسماعها.",
    otherRewaya:
      "تعرض هذه الصفحة رواية حفص، لذلك لا يتوفر تظليل الآيات أو تشغيلها منفردة مع الروايات الأخرى.",
    noTiming: "توقيت الآيات غير متوفر لهذه التلاوة.",
    noRecording: "لا يوجد تسجيل لهذه السورة لدى هذا القارئ.",
    pageError: "تعذر تحميل هذه الصفحة. تحقق من اتصالك بالإنترنت.",
    audioError: "تعذر تشغيل هذه التلاوة. جرّب قارئًا آخر.",
    pressPlay: "اضغط على زر التشغيل لبدء التلاوة.",
    next: "الصفحة التالية",
    previous: "الصفحة السابقة",
    play: "تشغيل",
    pause: "إيقاف مؤقت",
    verses: "آيات هذه الصفحة",
    page: (n) => `صفحة ${n} من القرآن`,
    verse: (surah, n) => `${surah}، الآية ${n}`,
  },
};

const playIconUrl = new URL("../assets/play-audio.svg", import.meta.url);
const pauseIconUrl = new URL("../assets/pause-audio.svg", import.meta.url);

const audioPlayer = document.getElementById("audioPlayer");
const section = document.getElementById("quran");
const stage = document.getElementById("quranStage");
const pageFrame = document.getElementById("quranPage");
const pageImage = document.getElementById("quranPageImage");
const verseLayer = document.getElementById("quranVerses");
const surahSelect = document.getElementById("quranSurahSelect");
const pageInput = document.getElementById("quranPageInput");
const nextBtn = document.getElementById("quranNextBtn");
const prevBtn = document.getElementById("quranPrevBtn");
const playBtn = document.getElementById("quranPlayBtn");
const playIcon = document.getElementById("quranPlayIcon");
const followBtn = document.getElementById("quranFollowBtn");
const statusText = document.getElementById("quranStatus");

let currentPage = clampPage(localStorage.getItem(STORAGE_KEY));
let activeVerse = null; // "surah:ayah"
let following = true;
let started = false;
let statusKey = null;
let pendingSeek = null; // { src, seconds } to apply once the audio is ready
let retryAt = 0; // no new requests while following until then

const text = () =>
  messages[localStorage.getItem("language")] || messages.en;
const surahs = () => window.surahData?.suwar || [];
const verseKey = (surah, ayah) => `${surah}:${ayah}`;

function clampPage(value) {
  const page = Math.round(Number(value)) || 1;
  return Math.min(LAST_PAGE, Math.max(1, page));
}

function setStatus(key) {
  statusKey = key;
  statusText.textContent = key ? text()[key] : "";
}

// The hint to show when nothing is wrong
function showHint() {
  setStatus(window.allSurahs?.length ? "tapVerse" : "chooseReciter");
}

// -- API --

const cache = new Map();

function getJSON(path) {
  if (!cache.has(path)) {
    const request = fetch(`${API}/${path}`).then((res) => {
      if (!res.ok) throw new Error(`${path} returned status: ${res.status}`);
      return res.json();
    });
    request.catch(() => cache.delete(path)); // allow a retry
    cache.set(path, request);
  }
  return cache.get(path);
}

const getVerses = (readId, surahId) =>
  getJSON(`v3/ayat_timing?surah=${surahId}&read=${readId}`);

// Returns a Map of ayah number -> { page, polygon }
async function getPositions(surahId) {
  for (const readId of POSITION_READS) {
    try {
      const verses = (await getVerses(readId, surahId)).filter((v) => v.ayah > 0);
      if (verses.length && verses.every((v) => v.polygon && v.page)) {
        return new Map(
          verses.map((v) => [
            v.ayah,
            {
              page: Number(v.page.match(/(\d+)\.svg$/)[1]),
              polygon: v.polygon,
            },
          ]),
        );
      }
    } catch (error) {
      console.error("Error fetching verse positions:", error);
    }
  }
  return new Map();
}

// Splits ".../reciter/002.mp3" into the recitation folder and surah number
function parseRecording(src) {
  const match = /^(.+\/)(\d{3})\.mp3$/.exec(src || "");
  return match ? { folder: match[1], surahId: Number(match[2]) } : null;
}

// Returns { verses } or { reason } explaining why there is nothing to follow
async function getTiming(recording) {
  const reads = await getJSON("v3/ayat_timing/reads");
  const read = reads.find((r) => r.folder_url === recording.folder);

  if (!read) return { reason: "noTiming" };
  if (read.rewaya.trim() !== HAFS) return { reason: "otherRewaya" };

  const verses = await getVerses(read.id, recording.surahId);
  return verses?.length ? { verses } : { reason: "noTiming" };
}

// -- Page --

function showPage(page) {
  currentPage = clampPage(page);
  localStorage.setItem(STORAGE_KEY, currentPage);

  // The old page stays visible while the new one loads, so hide the verses
  // until then or they would mark the wrong text
  pageFrame.classList.add("quran__page--loading");
  pageImage.src = pageUrl(currentPage);
  // The two opening pages are square, all others share one size
  verseLayer.setAttribute(
    "viewBox",
    currentPage <= 2 ? "0 0 235 235" : "0 0 345 550",
  );
  updateLabels();
  drawVerses();
}

function pageUrl(page) {
  return `${API}/quran_pages_svg/${String(page).padStart(3, "0")}.svg`;
}

function updateLabels() {
  const t = text();
  pageImage.alt = t.page(currentPage);
  pageInput.value = currentPage;
  nextBtn.disabled = currentPage === LAST_PAGE;
  prevBtn.disabled = currentPage === 1;
  nextBtn.setAttribute("aria-label", t.next);
  prevBtn.setAttribute("aria-label", t.previous);
  verseLayer.setAttribute("aria-label", t.verses);
  playBtn.setAttribute("aria-label", audioPlayer.paused ? t.play : t.pause);

  // Keep the chosen surah selected when several share this page
  const onPage = surahsOnPage(currentPage);
  if (onPage.length && !onPage.some((s) => String(s.id) === surahSelect.value)) {
    surahSelect.value = String(onPage[0].id);
  }
}

function surahsOnPage(page) {
  return surahs().filter((s) => s.start_page <= page && page <= s.end_page);
}

// Browsers may refuse to play audio if a tap is followed by a slow download,
// so have the timings of this page's surahs ready beforehand
function preloadTimings() {
  surahsOnPage(currentPage).forEach(({ id }) => {
    const surah = window.allSurahs?.find((s) => Number(s.id) === id);
    const recording = parseRecording(surah?.value);
    if (recording) getTiming(recording).catch(() => {}); // retried on tap
  });
}

async function drawVerses() {
  const page = currentPage;
  verseLayer.replaceChildren();
  preloadTimings();

  const onPage = surahsOnPage(page);
  const positions = await Promise.all(onPage.map((s) => getPositions(s.id)));
  if (page !== currentPage) return; // the reader moved on meanwhile

  const shapes = [];
  onPage.forEach((surah, i) => {
    positions[i].forEach((position, ayah) => {
      if (position.page !== page) return;
      const shape = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "polygon",
      );
      shape.setAttribute("points", position.polygon);
      shape.setAttribute("class", "quran__verse");
      shape.setAttribute("role", "button");
      shape.setAttribute("aria-label", text().verse(surah.name.trim(), ayah));
      // One tab stop for the page; the up/down arrows move between verses
      shape.setAttribute("tabindex", shapes.length === 0 ? "0" : "-1");
      shape.dataset.surah = surah.id;
      shape.dataset.ayah = ayah;
      shapes.push(shape);
    });
  });
  verseLayer.replaceChildren(...shapes);
  paintActiveVerse();
}

function paintActiveVerse() {
  verseLayer.querySelectorAll(".quran__verse").forEach((shape) => {
    const isActive =
      verseKey(shape.dataset.surah, shape.dataset.ayah) === activeVerse;
    shape.classList.toggle("quran__verse--active", isActive);
    if (isActive) shape.setAttribute("aria-current", "true");
    else shape.removeAttribute("aria-current");
  });
}

// Page turns made by the reader stop the page from jumping back to the recitation
function turnTo(page) {
  if (!audioPlayer.paused) setFollowing(false);
  showPage(page);
}

// -- Following the recitation --

function setFollowing(value) {
  following = value;
  followBtn.setAttribute("aria-pressed", String(value));
}

function setActiveVerse(key) {
  if (key === activeVerse) return;
  activeVerse = key;
  paintActiveVerse();
}

async function followRecitation() {
  if (!started || Date.now() < retryAt) return;

  const src = audioPlayer.src;
  const recording = parseRecording(src);
  if (!recording) return;

  try {
    const { verses, reason } = await getTiming(recording);
    if (audioPlayer.src !== src) return; // another surah was chosen meanwhile

    if (reason) {
      setActiveVerse(null);
      if (statusKey !== reason) setStatus(reason);
      return;
    }
    if (statusKey === "otherRewaya" || statusKey === "noTiming") showHint();

    // Entry 0 is the basmala before verse 1; it has no position on the page
    const now = audioPlayer.currentTime * 1000;
    let ayah = 0;
    for (const verse of verses) {
      if (verse.start_time > now) break;
      ayah = verse.ayah;
    }
    setActiveVerse(ayah > 0 ? verseKey(recording.surahId, ayah) : null);

    if (following && !audioPlayer.paused) {
      const positions = await getPositions(recording.surahId);
      if (!positions.size) retryAt = Date.now() + 5000;
      const page = positions.get(Math.max(1, ayah))?.page;
      const stillCurrent = audioPlayer.src === src && following;
      if (page && stillCurrent) {
        if (page !== currentPage) showPage(page);
        // An earlier request for this page's verses failed
        else if (!verseLayer.childElementCount) drawVerses();
        const surahId = String(recording.surahId);
        if (surahSelect.value !== surahId) surahSelect.value = surahId;
      }
    }
  } catch (error) {
    console.error("Error following the recitation:", error);
    retryAt = Date.now() + 5000;
    setActiveVerse(null);
  }
}

function startAudio() {
  audioPlayer.play().catch((error) => {
    // AbortError only means another surah was chosen before this one started
    if (error.name === "AbortError") return;
    setStatus(error.name === "NotAllowedError" ? "pressPlay" : "audioError");
  });
}

async function playVerse(surahId, ayah) {
  const recordings = window.allSurahs || [];
  if (!recordings.length) return setStatus("chooseReciter");

  const surah = recordings.find((s) => Number(s.id) === surahId);
  if (!surah) return setStatus("noRecording");

  let timing;
  try {
    timing = await getTiming(parseRecording(surah.value));
  } catch (error) {
    console.error("Error fetching verse timing:", error);
    timing = { reason: "noTiming" };
  }
  const verse = timing.verses?.find((v) => v.ayah === ayah);
  if (!verse) return setStatus(timing.reason || "noTiming");

  showHint();
  setFollowing(true);

  const seconds = verse.start_time / 1000;
  if (audioPlayer.src !== surah.value) window.selectSurah(surah, false);

  if (audioPlayer.readyState >= HTMLMediaElement.HAVE_METADATA) {
    pendingSeek = null;
    audioPlayer.currentTime = seconds;
  } else {
    pendingSeek = { src: surah.value, seconds };
  }
  startAudio();
}

// -- Listeners --

nextBtn.addEventListener("click", () => turnTo(currentPage + 1));
prevBtn.addEventListener("click", () => turnTo(currentPage - 1));
pageInput.addEventListener("change", () => turnTo(pageInput.value));

surahSelect.addEventListener("change", () => {
  const surah = surahs().find((s) => String(s.id) === surahSelect.value);
  if (surah) turnTo(surah.start_page);
});

playBtn.addEventListener("click", () => {
  if (!audioPlayer.paused) return audioPlayer.pause();
  if (parseRecording(audioPlayer.src)) return startAudio();

  // Nothing is loaded yet, so start with the first verse on this page
  const first = verseLayer.querySelector(".quran__verse");
  if (first) playVerse(Number(first.dataset.surah), Number(first.dataset.ayah));
  else showHint();
});

followBtn.addEventListener("click", () => {
  setFollowing(!following);
  followRecitation();
});

function playShape(shape) {
  playVerse(Number(shape.dataset.surah), Number(shape.dataset.ayah));
}

verseLayer.addEventListener("click", (e) => {
  const shape = e.target.closest(".quran__verse");
  if (shape) playShape(shape);
});

stage.addEventListener("keydown", (e) => {
  // The mushaf reads right to left, so the next page is on the left
  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
    const page = currentPage + (e.key === "ArrowLeft" ? 1 : -1);
    if (page < 1 || page > LAST_PAGE) return;
    e.preventDefault();
    turnTo(page);
    stage.focus({ preventScroll: true });
    return;
  }

  const shape = e.target.closest(".quran__verse");
  if (!shape) return;

  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    playShape(shape);
  } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    const target =
      e.key === "ArrowDown"
        ? shape.nextElementSibling
        : shape.previousElementSibling;
    if (!target) return;
    shape.setAttribute("tabindex", "-1");
    target.setAttribute("tabindex", "0");
    target.focus();
  }
});

// Swipe like a real mushaf: dragging to the right reveals the next page
let swipeStart = null;

stage.addEventListener(
  "touchstart",
  (e) => {
    const zoomed = (window.visualViewport?.scale || 1) > 1.05;
    swipeStart = e.touches.length === 1 && !zoomed ? e.touches[0] : null;
  },
  { passive: true },
);

stage.addEventListener(
  "touchend",
  (e) => {
    if (!swipeStart) return;
    const dx = e.changedTouches[0].clientX - swipeStart.clientX;
    const dy = e.changedTouches[0].clientY - swipeStart.clientY;
    swipeStart = null;
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return;

    const page = currentPage + (dx > 0 ? 1 : -1);
    if (page >= 1 && page <= LAST_PAGE) turnTo(page);
  },
  { passive: true },
);

pageImage.addEventListener("load", () => {
  pageImage.hidden = false;
  pageFrame.classList.remove("quran__page--loading");
  if (statusKey === "pageError") showHint();
  // Have the next page ready so turning it is instant
  if (currentPage < LAST_PAGE) new Image().src = pageUrl(currentPage + 1);
});
pageImage.addEventListener("error", () => {
  pageImage.hidden = true;
  setStatus("pageError");
});

window.addEventListener("online", () => {
  if (started) showPage(currentPage);
});

audioPlayer.addEventListener("loadedmetadata", () => {
  if (pendingSeek && audioPlayer.src === pendingSeek.src) {
    audioPlayer.currentTime = pendingSeek.seconds;
  }
  pendingSeek = null;
});

["play", "pause"].forEach((name) =>
  audioPlayer.addEventListener(name, () => {
    playIcon.src = audioPlayer.paused ? playIconUrl.href : pauseIconUrl.href;
    updateLabels();
  }),
);

["play", "timeupdate", "seeked", "loadedmetadata"].forEach((name) =>
  audioPlayer.addEventListener(name, followRecitation),
);

// -- Reciter, surah names and language --

function fillSurahSelect() {
  const selected = surahSelect.value;
  surahSelect.replaceChildren(
    ...surahs().map(
      (s) => new Option(`${s.id}. ${s.name.trim()}`, String(s.id)),
    ),
  );
  surahSelect.disabled = surahs().length === 0;
  if (selected) surahSelect.value = selected;
}

function refresh() {
  if (!started) return;
  fillSurahSelect();
  updateLabels();
  drawVerses();
}

window.addEventListener("surahNamesLoaded", refresh);
window.addEventListener("languageChanged", () => {
  if (!started) return;
  updateLabels();
  setStatus(statusKey);
});
window.addEventListener("surahListUpdated", () => {
  if (!started) return;
  showHint();
  preloadTimings();
});

// Wait until the section is near the screen, so it doesn't slow the home page
function start() {
  if (started) return;
  started = true;
  fillSurahSelect();
  showPage(currentPage);
  showHint();
  followRecitation();
}

new IntersectionObserver(
  (entries, observer) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    observer.disconnect();
    start();
  },
  { rootMargin: "400px" },
).observe(section);
