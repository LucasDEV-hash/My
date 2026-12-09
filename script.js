"use strict";

// MONCLIPVIRAL - VERSION CORRIGEE

const $ = (id) => document.getElementById(id);

const videoInput = $("videoFile");
const video = $("videoPreview");
const videoArea = $("videoArea");
const dropZone = $("dropZone");

const startRange = $("startRange");
const endRange = $("endRange");
const startLabel = $("startLabel");
const endLabel = $("endLabel");

const previewButton = $("previewClip");
const clipLength = $("clipLength");

const fileName = $("fileName");
const fileDuration = $("fileDuration");
const trimHint = $("trimHint");
const status = $("status");

const MAX_DURATION = 60;

let videoURL = null;
let stopPreview = false;
let scanBusy = false;

function message(text) {
  if (status) status.textContent = text;
}

function formatTime(seconds) {
  seconds = Math.max(0, Math.floor(seconds || 0));
  const min = Math.floor(seconds / 60);
  const sec = seconds % 60;
  return String(min).padStart(2, "0") + ":" +
    String(sec).padStart(2, "0");
}

function clipDuration() {
  const requested = clipLength
    ? Number(clipLength.value) || 30
    : 30;

  return Math.min(MAX_DURATION, requested, video.duration);
}

function updateLabels() {
  if (!video || !video.duration) return;

  if (startLabel) {
    startLabel.textContent = formatTime(startRange.value);
  }

  if (endLabel) {
    endLabel.textContent = formatTime(endRange.value);
  }
}

function setClip(start) {
  const duration = clipDuration();
  const maxStart = Math.max(0, video.duration - duration);

  start = Math.max(0, Math.min(start, maxStart));

  startRange.value = start;
  endRange.value = Math.min(video.duration, start + duration);

  updateLabels();
}

function importVideo(file) {
  if (!file) return;

  if (!file.type.startsWith("video/")) {
    alert("Choisis un fichier vidéo.");
    return;
  }

  if (videoURL) URL.revokeObjectURL(videoURL);

  videoURL = URL.createObjectURL(file);

  video.pause();
  video.src = videoURL;
  video.load();

  if (fileName) fileName.textContent = file.name;

  if (videoArea) videoArea.classList.remove("hidden");
  if (dropZone) dropZone.classList.add("hidden");

  message("Chargement de la vidéo...");
}

if (!videoInput || !video || !startRange || !endRange || !previewButton) {
  console.error("MonClipViral : un élément HTML est introuvable.");
  message("Erreur : vérifie les identifiants dans index.html.");
} else {

  videoInput.addEventListener("change", () => {
    importVideo(videoInput.files[0]);
  });

  video.addEventListener("loadedmetadata", () => {
    const duration = video.duration;

    startRange.min = 0;
    startRange.max = duration;
    endRange.min = 0;
    endRange.max = duration;

    startRange.disabled = false;
    endRange.disabled = false;
    previewButton.disabled = false;

    if (fileDuration) {
      fileDuration.textContent = formatTime(duration);
    }

    setClip(0);

    message("Vidéo prête ! Tu peux prévisualiser ton extrait.");
  });

  video.addEventListener("error", () => {
    message("Impossible de lire cette vidéo. Essaie un autre fichier.");
  });

  startRange.addEventListener("input", () => {
    const start = Number(startRange.value);
    endRange.value = Math.min(
      video.duration,
      start + clipDuration()
    );
    updateLabels();
  });

  endRange.addEventListener("input", () => {
    const start = Number(startRange.value);
    const maximum = Math.min(
      video.duration,
      start + MAX_DURATION
    );

    endRange.value = Math.max(
      start,
      Math.min(maximum, Number(endRange.value))
    );

    updateLabels();
  });

  if (clipLength) {
    clipLength.addEventListener("change", () => {
      if (video.duration) setClip(Number(startRange.value));
    });
  }

  // PREVIEW CLIP
  previewButton.addEventListener("click", async () => {
    if (!video.src || !video.duration) {
      alert("Importe d'abord une vidéo !");
      return;
    }

    const start = Number(startRange.value);
    const end = Number(endRange.value);

    if (end <= start) {
      alert("Choisis un passage valide.");
      return;
    }

    if (end - start > MAX_DURATION) {
      alert("Maximum 60 secondes !");
      setClip(start);
      return;
    }

    stopPreview = false;
    video.pause();

    video.currentTime = start;

    try {
      await new Promise((resolve, reject) => {
        if (Math.abs(video.currentTime - start) < 0.05) {
          resolve();
          return;
        }

        video.addEventListener("seeked", resolve, { once: true });
        video.addEventListener("error", reject, { once: true });
      });

      await video.play();
      message("Prévisualisation de ton extrait...");
    } catch (error) {
      message("Appuie sur lecture pour lancer la vidéo.");
    }
  });

  // Stop exactly at the selected end
  video.addEventListener("timeupdate", () => {
    if (
      !video.paused &&
      video.currentTime >= Number(endRange.value)
    ) {
      video.pause();
      video.currentTime = Number(endRange.value);
      message("Prévisualisation terminée !");
    }
  });
}

// VIRAL BUTTONS
const buttons = document.createElement("div");

buttons.style.cssText =
  "display:flex;gap:10px;flex-wrap:wrap;margin:15px 0;";

buttons.innerHTML = `
  <button id="bestMomentButton" type="button"
    style="padding:13px;border:0;border-radius:12px;background:linear-gradient(90deg,#8b5cf6,#ec4899);color:white;font-weight:bold;">
    ✂️ CUT BEST MOMENT
  </button>
  <button id="viralMomentButton" type="button"
    style="padding:13px;border:0;border-radius:12px;background:#28213d;color:white;font-weight:bold;">
    🔥 VIRAL MOMENT
  </button>
`;

if (previewButton && previewButton.parentNode) {
  previewButton.parentNode.insertBefore(buttons, previewButton);
}

function findLoudMoment() {
  if (!video || !video.duration || !video.src) {
    alert("Importe d'abord une vidéo !");
    return;
  }

  if (scanBusy) return;

  const duration = clipDuration();

  if (video.duration <= duration) {
    setClip(0);
    alert("Ta vidéo entière tient dans la limite !");
    return;
  }

  // Temporary basic selection:
  // choose the middle of the video.
  // This is NOT AI or audio analysis.
  const suggestedStart = Math.max(
    0,
    (video.duration - duration) / 2
  );

  setClip(suggestedStart);
  video.currentTime = suggestedStart;

  message("Passage sélectionné. Prévisualise-le !");
}

const bestButton = $("bestMomentButton");
const viralButton = $("viralMomentButton");

if (bestButton) {
  bestButton.addEventListener("click", findLoudMoment);
}

if (viralButton) {
  viralButton.addEventListener("click", findLoudMoment);
}

if ($("year")) {
  $("year").textContent = new Date().getFullYear();
}

console.log("MonClipViral est prêt !");
