
const videoInput = document.getElementById("videoInput");
const video = document.getElementById("video");
const emptyVideo = document.getElementById("emptyVideo");

const startSlider = document.getElementById("startSlider");
const endSlider = document.getElementById("endSlider");

const startLabel = document.getElementById("startLabel");
const endLabel = document.getElementById("endLabel");

const previewButton = document.getElementById("previewButton");

let videoUrl = null;

// Convertit les secondes en minutes:secondes
function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return "0:00";

  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60);

  return `${minutes}:${String(remainingSeconds).padStart(2, "0")}`;
}

// Actualise les horaires affichés
function updateRangeLabels() {
  if (!startSlider || !endSlider) return;

  if (Number(startSlider.value) > Number(endSlider.value)) {
    endSlider.value = startSlider.value;
  }

  if (startLabel) {
    startLabel.textContent = formatTime(Number(startSlider.value));
  }

  if (endLabel) {
    endLabel.textContent = formatTime(Number(endSlider.value));
  }
}

// Importer une vidéo
if (videoInput && video) {
  videoInput.addEventListener("change", (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("video/")) {
      alert("Choisis un fichier vidéo valide.");
      return;
    }

    if (videoUrl) {
      URL.revokeObjectURL(videoUrl);
    }

    videoUrl = URL.createObjectURL(file);
    video.src = videoUrl;
    video.load();

    if (emptyVideo) {
      emptyVideo.hidden = true;
    }
  });

  // Détecter la durée de la vidéo
  video.addEventListener("loadedmetadata", () => {
    const duration = Math.floor(video.duration || 0);

    if (startSlider && endSlider) {
      startSlider.max = duration;
      endSlider.max = duration;

      startSlider.value = 0;
      endSlider.value = duration;
    }

    updateRangeLabels();
  });
}

// Modifier le début et la fin
if (startSlider) {
  startSlider.addEventListener("input", updateRangeLabels);
}

if (endSlider) {
  endSlider.addEventListener("input", updateRangeLabels);
}

// Prévisualiser l'extrait sélectionné
if (previewButton && video) {
  previewButton.addEventListener("click", () => {
    if (!video.src) {
      alert("Ajoute d'abord une vidéo.");
      return;
    }

    const start = Number(startSlider?.value || 0);
    const end = Number(endSlider?.value || video.duration);

    if (end <= start) {
      alert("La fin doit être après le début.");
      return;
    }

    video.currentTime = start;
    video.play();

    const stopAtEnd = () => {
      if (video.currentTime >= end) {
        video.pause();
        video.removeEventListener("timeupdate", stopAtEnd);
      }
    };

    video.addEventListener("timeupdate", stopAtEnd);
  });
}

updateRangeLabels();
