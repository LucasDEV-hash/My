
"use strict";

// =====================================
// MONCLIPVIRAL - STUDIO VIDEO
// =====================================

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
const downloadButton = $("downloadClip");
const clipLength = $("clipLength");

const fileName = $("fileName");
const fileDuration = $("fileDuration");
const trimHint = $("trimHint");
const status = $("status");

const MAX_DURATION = 60;

let videoURL = null;
let ffmpegInstance = null;
let exporting = false;

// =====================================
// AFFICHAGE
// =====================================

function message(text) {
  if (status) status.textContent = text;
}

function formatTime(seconds) {
  seconds = Math.max(0, Math.floor(seconds || 0));

  const minutes = Math.floor(seconds / 60);
  const secs = seconds % 60;

  return String(minutes).padStart(2, "0") + ":" +
    String(secs).padStart(2, "0");
}

function getClipDuration() {
  const requested = clipLength
    ? Number(clipLength.value) || 30
    : 30;

  return Math.min(
    MAX_DURATION,
    requested,
    video.duration || MAX_DURATION
  );
}

function updateLabels() {
  if (!video.duration) return;

  startLabel.textContent = formatTime(startRange.value);
  endLabel.textContent = formatTime(endRange.value);
}

function setClip(start) {
  const duration = getClipDuration();

  const maxStart = Math.max(
    0,
    video.duration - duration
  );

  start = Math.max(0, Math.min(start, maxStart));

  startRange.value = start;
  endRange.value = Math.min(
    video.duration,
    start + duration
  );

  updateLabels();
}

// =====================================
// IMPORTATION VIDEO
// =====================================

function importVideo(file) {
  if (!file) return;

  if (!file.type.startsWith("video/")) {
    alert("Choisis un fichier vidéo valide.");
    return;
  }

  if (videoURL) {
    URL.revokeObjectURL(videoURL);
  }

  videoURL = URL.createObjectURL(file);

  video.pause();
  video.src = videoURL;
  video.load();

  fileName.textContent = file.name;

  videoArea.classList.remove("hidden");
  dropZone.classList.add("hidden");

  message("Chargement de ta vidéo...");
}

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
  downloadButton.disabled = false;

  fileDuration.textContent = formatTime(duration);

  setClip(0);

  trimHint.textContent =
    "Ton extrait est limité à 60 secondes maximum.";

  message("Vidéo prête ! Choisis ton extrait.");
});

video.addEventListener("error", () => {
  message("Impossible de lire cette vidéo.");
});

// =====================================
// REGLAGE DE L'EXTRAIT
// =====================================

startRange.addEventListener("input", () => {
  const start = Number(startRange.value);

  endRange.value = Math.min(
    video.duration,
    start + getClipDuration()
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

clipLength.addEventListener("change", () => {
  if (video.duration) {
    setClip(Number(startRange.value));
  }
});

// =====================================
// PREVISUALISATION
// =====================================

previewButton.addEventListener("click", async () => {
  if (!video.src || !video.duration) {
    alert("Importe d'abord une vidéo !");
    return;
  }

  const start = Number(startRange.value);
  const end = Number(endRange.value);

  if (end <= start || end - start > MAX_DURATION) {
    alert("Choisis un extrait entre 1 et 60 secondes.");
    return;
  }

  video.pause();

  try {
    video.currentTime = start;

    await new Promise((resolve, reject) => {
      if (Math.abs(video.currentTime - start) < 0.05) {
        resolve();
        return;
      }

      video.addEventListener("seeked", resolve, {
        once: true
      });

      video.addEventListener("error", reject, {
        once: true
      });
    });

    await video.play();

    message("Lecture de ton extrait...");
  } catch (error) {
    message("Impossible de lancer la prévisualisation.");
  }
});

video.addEventListener("timeupdate", () => {
  const end = Number(endRange.value);

  if (!video.paused && video.currentTime >= end) {
    video.pause();
    video.currentTime = end;

    message("Prévisualisation terminée !");
  }
});

// =====================================
// CUT BEST MOMENT / VIRAL MOMENT
// =====================================

const viralButtons = document.createElement("div");

viralButtons.style.cssText =
  "display:flex;gap:10px;flex-wrap:wrap;margin:15px 0;";

viralButtons.innerHTML = `
  <button id="bestMomentButton" type="button"
    style="padding:13px;border:0;border-radius:12px;background:linear-gradient(90deg,#8b5cf6,#ec4899);color:white;font-weight:bold;">
    ✂️ CUT BEST MOMENT
  </button>

  <button id="viralMomentButton" type="button"
    style="padding:13px;border:0;border-radius:12px;background:#28213d;color:white;font-weight:bold;">
    🔥 VIRAL MOMENT
  </button>
`;

previewButton.parentNode.insertBefore(
  viralButtons,
  previewButton
);

function findBestMoment() {
  if (!video.src || !video.duration) {
    alert("Importe d'abord une vidéo !");
    return;
  }

  const duration = getClipDuration();

  // Temporary suggestion: middle of the video.
  // This is not AI detection.
  const start = Math.max(
    0,
    (video.duration - duration) / 2
  );

  video.pause();
  setClip(start);
  video.currentTime = start;

  message("Passage sélectionné ! Prévisualise-le.");
}

$("bestMomentButton").addEventListener(
  "click",
  findBestMoment
);

$("viralMomentButton").addEventListener(
  "click",
  findBestMoment
);

// =====================================
// EXPORT MP4 AVEC FFMPEG
// =====================================

async function exportMP4() {
  if (exporting) return;

  const file = videoInput.files[0];

  if (!file || !video.duration) {
    alert("Importe d'abord une vidéo !");
    return;
  }

  const start = Number(startRange.value);
  const end = Number(endRange.value);
  const duration = end - start;

  if (duration <= 0 || duration > MAX_DURATION) {
    alert("Ton extrait doit durer entre 1 et 60 secondes.");
    return;
  }

  if (!window.FFmpeg) {
    alert("Le moteur MP4 n'est pas chargé. Recharge le site.");
    return;
  }

  exporting = true;
  downloadButton.disabled = true;

  try {
    message("Chargement du moteur MP4...");

    if (!ffmpegInstance) {
      const { createFFmpeg } = window.FFmpeg;

      ffmpegInstance = createFFmpeg({
        log: false,
        corePath:
          "https://unpkg.com/@ffmpeg/core@0.11.0/dist/ffmpeg-core.js"
      });

      await ffmpegInstance.load();
    }

    const { fetchFile } = window.FFmpeg;

    const inputName = "input_video.mp4";
    const outputName = "monclipviral.mp4";

    message("Préparation de ta vidéo...");

    ffmpegInstance.FS(
      "writeFile",
      inputName,
      await fetchFile(file)
    );

    message("Découpage MP4 en cours...");

    await ffmpegInstance.run(
      "-i", inputName,
      "-ss", String(start),
      "-t", String(duration),
      "-map", "0:v:0",
      "-map", "0:a?",
      "-c:v", "libx264",
      "-preset", "ultrafast",
      "-crf", "28",
      "-c:a", "aac",
      "-b:a", "128k",
      "-movflags", "+faststart",
      outputName
    );

    const data = ffmpegInstance.FS(
      "readFile",
      outputName
    );

    const blob = new Blob([data], {
      type: "video/mp4"
    });

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.download = "MonClipViral.mp4";

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 60000);

    message("Ton clip MP4 est prêt !");

    ffmpegInstance.FS("unlink", inputName);
    ffmpegInstance.FS("unlink", outputName);

  } catch (error) {
    console.error(error);

    message("Erreur pendant l'export MP4.");

    alert(
      "L'export a échoué. Essaie avec une vidéo plus courte ou plus légère."
    );

  } finally {
    exporting = false;
    downloadButton.disabled = false;
  }
}

downloadButton.addEventListener("click", exportMP4);

// =====================================
// PIED DE PAGE
// =====================================

if ($("year")) {
  $("year").textContent = new Date().getFullYear();
}

console.log("MonClipViral est prêt !");
