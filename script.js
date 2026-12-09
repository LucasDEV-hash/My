
const videoInput = document.getElementById("videoInput");
const video = document.getElementById("video");
const emptyVideo = document.getElementById("emptyVideo");
const startSlider = document.getElementById("startSlider");
const endSlider = document.getElementById("endSlider");
const startLabel = document.getElementById("startLabel");
const endLabel = document.getElementById("endLabel");
const previewButton = document.getElementById("previewButton");

const MAX_CLIP_DURATION = 60;

let videoURL = null;
let audioContext = null;
let analyser = null;
let source = null;
let scanning = false;

// Create the two buttons automatically
const viralButtons = document.createElement("div");
viralButtons.style.cssText = "display:flex;gap:10px;flex-wrap:wrap;margin:15px 0;";

viralButtons.innerHTML = `
  <button id="bestMomentButton" style="padding:13px;border:0;border-radius:12px;background:linear-gradient(90deg,#8b5cf6,#ec4899);color:white;font-weight:bold;">
    ✂️ CUT BEST MOMENT
  </button>
  <button id="viralMomentButton" style="padding:13px;border:0;border-radius:12px;background:#242038;color:white;font-weight:bold;">
    🔥 VIRAL MOMENT
  </button>
`;

if (previewButton) {
  previewButton.parentNode.insertBefore(viralButtons, previewButton);
} else {
  video.parentNode.insertBefore(viralButtons, video.nextSibling);
}

const bestMomentButton = document.getElementById("bestMomentButton");
const viralMomentButton = document.getElementById("viralMomentButton");

function updateLabels() {
  if (!video.duration) return;

  const start = Number(startSlider.value);
  const end = Number(endSlider.value);

  startLabel.textContent = start.toFixed(1) + " s";
  endLabel.textContent = end.toFixed(1) + " s";
}

function setClip(start, end) {
  const duration = Math.min(MAX_CLIP_DURATION, video.duration);
  start = Math.max(0, Math.min(start, video.duration - duration));
  end = Math.min(video.duration, start + duration);

  startSlider.value = start;
  endSlider.value = end;

  updateLabels();
}

videoInput.addEventListener("change", () => {
  const file = videoInput.files[0];
  if (!file) return;

  if (videoURL) URL.revokeObjectURL(videoURL);

  videoURL = URL.createObjectURL(file);
  video.src = videoURL;
  video.load();

  video.style.display = "block";
  if (emptyVideo) emptyVideo.style.display = "none";
});

video.addEventListener("loadedmetadata", () => {
  const duration = video.duration;

  startSlider.min = 0;
  startSlider.max = duration;
  endSlider.min = 0;
  endSlider.max = duration;

  setClip(0, Math.min(MAX_CLIP_DURATION, duration));
});

startSlider.addEventListener("input", updateLabels);
endSlider.addEventListener("input", updateLabels);

// Preview the selected clip
function previewClip() {
  if (!video.duration) return;

  const start = Number(startSlider.value);
  const end = Number(endSlider.value);

  if (end <= start) {
    alert("Choisis une fin après le début.");
    return;
  }

  if (end - start > MAX_CLIP_DURATION) {
    alert("Maximum 60 secondes !");
    endSlider.value = start + MAX_CLIP_DURATION;
    updateLabels();
  }

  video.currentTime = start;
  video.play();
}

if (previewButton) {
  previewButton.addEventListener("click", previewClip);
}

video.addEventListener("timeupdate", () => {
  const end = Number(endSlider.value);

  if (video.currentTime >= end) {
    video.pause();
  }
});

// Prepare audio analysis
async function prepareAudioAnalysis() {
  if (!audioContext) {
    audioContext = new AudioContext();
    analyser = audioContext.createAnalyser();
    analyser.fftSize = 2048;

    source = audioContext.createMediaElementSource(video);
    source.connect(analyser);
    analyser.connect(audioContext.destination);
  }

  await audioContext.resume();
}

// Scan the video and find the loudest 60-second window
async function findBestMoment() {
  if (!video.src || !video.duration) {
    alert("Importe d'abord une vidéo !");
    return;
  }

  if (scanning) return;

  if (video.duration <= MAX_CLIP_DURATION) {
    setClip(0, video.duration);
    alert("Ta vidéo entière fait déjà 60 secondes ou moins !");
    return;
  }

  scanning = true;
  bestMomentButton.disabled = true;
  viralMomentButton.disabled = true;

  const originalRate = video.playbackRate;
  const samples = [];
  const data = new Uint8Array( analyser ? analyser.fftSize : 2048 );

  try {
    await prepareAudioAnalysis();

    video.pause();
    video.currentTime = 0;
    video.playbackRate = 4;

    await video.play();

    await new Promise((resolve) => {
      function sample() {
        if (!scanning) {
          resolve();
          return;
        }

        analyser.getByteTimeDomainData(data);

        let sum = 0;
        for (let i = 0; i < data.length; i++) {
          const value = (data[i] - 128) / 128;
          sum += value * value;
        }

        const rms = Math.sqrt(sum / data.length);

        samples.push({
          time: video.currentTime,
          score: rms
        });

        if (video.ended) {
          resolve();
        } else {
          requestAnimationFrame(sample);
        }
      }

      requestAnimationFrame(sample);
    });

    video.pause();
    video.playbackRate = originalRate;

    if (!samples.length) {
      throw new Error("Aucun son détecté.");
    }

    // Find the 60-second window with the highest average sound level
    let bestStart = 0;
    let bestScore = -1;

    const step = 5;

    for (let start = 0; start <= video.duration - MAX_CLIP_DURATION; start += step) {
      const windowSamples = samples.filter(
        item => item.time >= start && item.time < start + MAX_CLIP_DURATION
      );

      if (!windowSamples.length) continue;

      const average = windowSamples.reduce(
        (total, item) => total + item.score, 0
      ) / windowSamples.length;

      if (average > bestScore) {
        bestScore = average;
        bestStart = start;
      }
    }

    setClip(bestStart, bestStart + MAX_CLIP_DURATION);
    video.currentTime = bestStart;

    alert("🔥 Meilleur passage détecté ! Durée : 60 secondes maximum.");

  } catch (error) {
    video.pause();
    video.playbackRate = originalRate;
    alert("Impossible d'analyser le son de cette vidéo. Vérifie qu'elle contient une piste audio.");
  } finally {
    scanning = false;
    bestMomentButton.disabled = false;
    viralMomentButton.disabled = false;
  }
}

bestMomentButton.addEventListener("click", findBestMoment);
viralMomentButton.addEventListener("click", findBestMoment);
