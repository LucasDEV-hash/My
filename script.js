const videoInput = document.getElementById("videoFile");
const video = document.getElementById("videoPreview");
const videoArea = document.getElementById("videoArea");
const dropZone = document.getElementById("dropZone");

const startRange = document.getElementById("startRange");
const endRange = document.getElementById("endRange");
const startLabel = document.getElementById("startLabel");
const endLabel = document.getElementById("endLabel");

const previewButton = document.getElementById("previewClip");
const downloadButton = document.getElementById("downloadClip");
const clipLength = document.getElementById("clipLength");

const fileName = document.getElementById("fileName");
const fileDuration = document.getElementById("fileDuration");
const trimHint = document.getElementById("trimHint");
const status = document.getElementById("status");

const MAX_DURATION = 60;
let videoURL = null;
let audioContext = null;
let analyser = null;
let audioSource = null;
let scanning = false;

document.getElementById("year").textContent = new Date().getFullYear();

function formatTime(seconds) {
  const value = Math.max(0, Math.floor(seconds || 0));
  const minutes = Math.floor(value / 60);
  const secs = value % 60;
  return String(minutes).padStart(2, "0") + ":" +
         String(secs).padStart(2, "0");
}

function getClipDuration() {
  return Math.min(
    MAX_DURATION,
    Number(clipLength.value) || 30,
    video.duration || MAX_DURATION
  );
}

function updateLabels() {
  startLabel.textContent = formatTime(Number(startRange.value));
  endLabel.textContent = formatTime(Number(endRange.value));
}

function setClip(start) {
  const duration = getClipDuration();
  const maxStart = Math.max(0, video.duration - duration);

  start = Math.max(0, Math.min(start, maxStart));

  startRange.value = start;
  endRange.value = Math.min(video.duration, start + duration);

  updateLabels();
}

function loadVideo(file) {
  if (!file || !file.type.startsWith("video/")) {
    alert("Choisis un fichier vidéo valide.");
    return;
  }

  if (videoURL) URL.revokeObjectURL(videoURL);

  videoURL = URL.createObjectURL(file);
  video.src = videoURL;
  video.load();

  fileName.textContent = file.name;
  videoArea.classList.remove("hidden");
  dropZone.classList.add("hidden");

  status.textContent = "Vidéo importée ! Tu peux préparer ton extrait.";
}

videoInput.addEventListener("change", () => {
  loadVideo(videoInput.files[0]);
});

video.addEventListener("loadedmetadata", () => {
  const duration = video.duration;

  startRange.disabled = false;
  endRange.disabled = false;
  previewButton.disabled = false;

  startRange.min = 0;
  startRange.max = duration;
  endRange.min = 0;
  endRange.max = duration;

  fileDuration.textContent = formatTime(duration);

  setClip(0);

  trimHint.textContent =
    "Ton extrait ne peut pas dépasser 60 secondes.";

  status.textContent = "Vidéo prête ! Choisis ton passage.";
});

startRange.addEventListener("input", () => {
  const duration = getClipDuration();
  const start = Number(startRange.value);

  endRange.value = Math.min(video.duration, start + duration);

  updateLabels();
});

endRange.addEventListener("input", () => {
  const start = Number(startRange.value);
  const maxEnd = Math.min(video.duration, start + MAX_DURATION);

  endRange.value = Math.min(
    maxEnd,
    Math.max(start, Number(endRange.value))
  );

  updateLabels();
});

clipLength.addEventListener("change", () => {
  if (video.duration) setClip(Number(startRange.value));
});

function previewSelectedClip() {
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

  video.currentTime = start;
  video.play();
}

previewButton.addEventListener("click", previewSelectedClip);

video.addEventListener("timeupdate", () => {
  if (video.currentTime >= Number(endRange.value)) {
    video.pause();
  }
});

// Add the two viral buttons
const viralButtons = document.createElement("div");

viralButtons.style.cssText =
  "display:flex;flex-wrap:wrap;gap:10px;margin:18px 0;";

viralButtons.innerHTML = `
  <button id="bestMomentButton" class="primary-btn">
    ✂️ CUT BEST MOMENT
  </button>
  <button id="viralMomentButton" class="secondary-btn">
    🔥 VIRAL MOMENT
  </button>
`;

previewButton.parentNode.insertBefore(viralButtons, previewButton);

const bestButton = document.getElementById("bestMomentButton");
const viralButton = document.getElementById("viralMomentButton");

async function analyseBestMoment() {
  if (!video.src || !video.duration) {
    alert("Importe d'abord une vidéo !");
    return;
  }

  if (scanning) return;

  if (video.duration <= getClipDuration()) {
    setClip(0);
    alert("Ta vidéo entière peut tenir dans un seul extrait !");
    return;
  }

  scanning = true;
  bestButton.disabled = true;
  viralButton.disabled = true;
  status.textContent = "Analyse du son en cours...";

  const originalTime = video.currentTime;
  const originalRate = video.playbackRate;
  const samples = [];

  try {
    if (!audioContext) {
      audioContext = new AudioContext();
      analyser = audioContext.createAnalyser();
      analyser.fftSize = 2048;

      audioSource = audioContext.createMediaElementSource(video);
      audioSource.connect(analyser);
      analyser.connect(audioContext.destination);
    }

    await audioContext.resume();

    const data = new Uint8Array(analyser.fftSize);
    const duration = video.duration;
    const step = 2;

    video.pause();

    // Measure sound level at different moments
    for (let time = 0; time < duration; time += step) {
      video.currentTime = time;

      await new Promise(resolve => {
        video.addEventListener("seeked", resolve, { once: true });
      });

      analyser.getByteTimeDomainData(data);

      let sum = 0;

      for (let i = 0; i < data.length; i++) {
        const value = (data[i] - 128) / 128;
        sum += value * value;
      }

      samples.push({
        time,
        score: Math.sqrt(sum / data.length)
      });
    }

    const clipDuration = getClipDuration();
    let bestStart = 0;
    let bestScore = -1;

    for (let start = 0; start <= duration - clipDuration; start += step) {
      const window = samples.filter(
        sample =>
          sample.time >= start &&
          sample.time < start + clipDuration
      );

      if (!window.length) continue;

      const score = window.reduce(
        (total, sample) => total + sample.score,
        0
      ) / window.length;

      if (score > bestScore) {
        bestScore = score;
        bestStart = start;
      }
    }

    setClip(bestStart);
    video.currentTime = bestStart;

    status.textContent =
      "Meilleur passage sonore trouvé ! Vérifie ton extrait.";

  } catch (error) {
    video.pause();
    video.currentTime = originalTime;
    status.textContent = "L'analyse audio n'a pas fonctionné.";
    alert("Impossible d'analyser cette vidéo. Réessaie avec une vidéo contenant du son.");
  } finally {
    video.playbackRate = originalRate;
    scanning = false;
    bestButton.disabled = false;
    viralButton.disabled = false;
  }
}

bestButton.addEventListener("click", analyseBestMoment);
viralButton.addEventListener("click", analyseBestMoment);
