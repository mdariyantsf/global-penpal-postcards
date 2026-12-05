import { validGuideFile } from "./ai-guide";

async function imageText(source: string) {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("eng+ben");
  try { return (await worker.recognize(source)).data.text; }
  finally { await worker.terminate(); }
}

function mediaEvent(video: HTMLVideoElement, name: "loadeddata" | "seeked") {
  return new Promise<void>((resolve, reject) => {
    const clean = () => { video.removeEventListener(name, done); video.removeEventListener("error", fail); };
    const done = () => { clean(); resolve(); };
    const fail = () => { clean(); reject(new Error("This video format could not be read.")); };
    video.addEventListener(name, done, { once: true });
    video.addEventListener("error", fail, { once: true });
  });
}

export async function extractGuideFile(file: File): Promise<string> {
  if (!validGuideFile(file)) throw new Error("Choose a supported PDF, image or video up to 25 MB.");
  if (file.type === "application/pdf") {
    const pdfjs = await import("pdfjs-dist");
    pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
    const loadingTask = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
    try {
      const doc = await loadingTask.promise;
      let text = "";
      for (let page = 1; page <= doc.numPages; page++) {
        const content = await (await doc.getPage(page)).getTextContent();
        text += `\nPage ${page}: ${content.items.map((item) => "str" in item ? item.str : "").join(" ")}`;
      }
      return text;
    } finally { await loadingTask.destroy(); }
  }
  const url = URL.createObjectURL(file);
  try {
    if (file.type.startsWith("image/")) return await imageText(url);
    const video = document.createElement("video");
    video.muted = true; video.preload = "auto"; video.playsInline = true;
    const loaded = mediaEvent(video, "loadeddata"); video.src = url;
    try {
      await loaded;
      const duration = Number.isFinite(video.duration) ? video.duration : 0;
      const canvas = document.createElement("canvas");
      const scale = Math.min(1, 1280 / Math.max(video.videoWidth, video.videoHeight));
      canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
      canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Video frames could not be read.");
      let text = "Video: text extracted from three sampled frames only. No scene or audio analysis.\n";
      for (const time of [0, duration / 2, Math.max(0, duration - 0.2)]) {
        if (Math.abs(video.currentTime - time) > 0.05) { const sought = mediaEvent(video, "seeked"); video.currentTime = time; await sought; }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        text += `\nFrame ${time.toFixed(1)}s: ${await imageText(canvas.toDataURL("image/png"))}`;
      }
      return text;
    } finally { video.removeAttribute("src"); video.load(); }
  } finally { URL.revokeObjectURL(url); }
}