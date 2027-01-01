const { execFile } = require("node:child_process");
const fs = require("node:fs");
const { mkdtemp, readFile, rm, writeFile } = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");

const DEFAULT_TIMEOUT_MS = 300000;

function resolveBinary(command, fallbackCommands = [], searchPath = process.env.PATH || "") {
  const candidates = command ? [command] : fallbackCommands;
  for (const candidate of candidates) {
    if (candidate.includes(path.sep)) {
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        return candidate;
      }
      continue;
    }
    for (const directory of searchPath.split(path.delimiter)) {
      if (!directory) continue;
      const resolved = path.join(directory, candidate);
      if (fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
        return resolved;
      }
    }
  }
  return null;
}

function whisperConfiguration(env = process.env) {
  const model = typeof env.WHISPER_MODEL === "string" ? env.WHISPER_MODEL.trim() : "";
  const searchPath = env.PATH || process.env.PATH || "";
  const whisperBin = resolveBinary(env.WHISPER_BIN, [
    "whisper-cli",
    "/opt/homebrew/bin/whisper-cli",
    "whisper-cpp",
  ], searchPath);
  const ffmpegBin = resolveBinary(env.FFMPEG_BIN, [
    "ffmpeg",
    "/opt/homebrew/bin/ffmpeg",
  ], searchPath);

  if (!model) return { available: false, reason: "WHISPER_MODEL is not configured." };
  if (!fs.existsSync(model) || !fs.statSync(model).isFile()) {
    return { available: false, reason: "The configured WHISPER_MODEL file is missing." };
  }
  if (!whisperBin) {
    return { available: false, reason: "whisper-cli or whisper-cpp was not found." };
  }
  if (!ffmpegBin) {
    return { available: false, reason: "ffmpeg was not found." };
  }
  return { available: true, model, whisperBin, ffmpegBin };
}

function isWhisperConfigured(env = process.env) {
  const { available, reason } = whisperConfiguration(env);
  return available ? { available: true } : { available: false, reason };
}

function parseTimestamp(value) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value !== "string") return null;
  const match = /^(\d+):([0-5]\d):([0-5]\d)[,.](\d+)$/.exec(value.trim());
  if (!match) return null;
  const fraction = Number(`0.${match[4]}`);
  return (
    Number(match[1]) * 3600 +
    Number(match[2]) * 60 +
    Number(match[3]) +
    fraction
  );
}

function segmentTime(segment, edge) {
  const offset = segment?.offsets?.[edge];
  if (Number.isFinite(offset)) return offset / 1000;
  const timestamp = parseTimestamp(segment?.timestamps?.[edge]);
  if (timestamp !== null) return timestamp;
  const directValue = segment?.[edge] ?? segment?.[edge === "from" ? "start" : "end"];
  const direct = Number(directValue);
  return Number.isFinite(direct) ? direct : null;
}

function parseWhisperJson(payload) {
  const data = typeof payload === "string" ? JSON.parse(payload) : payload;
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new TypeError("Whisper output must be a JSON object.");
  }
  const entries = Array.isArray(data.transcription) ? data.transcription : [];
  const segments = entries.map((entry) => {
    const start = segmentTime(entry, "from");
    const end = segmentTime(entry, "to");
    if (start === null || end === null || end < start) {
      throw new TypeError("Whisper output contains a segment with invalid timestamps.");
    }
    return {
      start,
      end,
      text: typeof entry.text === "string" ? entry.text.trim() : "",
    };
  });
  const text =
    segments.length > 0
      ? segments.map((segment) => segment.text).filter(Boolean).join(" ")
      : typeof data.text === "string"
        ? data.text.trim()
        : "";
  return { text, segments };
}

function execFileAsync(execFileImpl, command, args, options) {
  return new Promise((resolve, reject) => {
    execFileImpl(command, args, options, (error, stdout, stderr) => {
      if (error) {
        if (stderr) error.stderr = stderr;
        reject(error);
      } else {
        resolve({ stdout, stderr });
      }
    });
  });
}

function audioExtension(mimeType) {
  const mime = String(mimeType || "").split(";")[0].trim().toLowerCase();
  return (
    {
      "audio/mp4": ".mp4",
      "audio/ogg": ".ogg",
      "audio/wav": ".wav",
      "video/mp4": ".mp4",
      "video/webm": ".webm",
      "audio/webm": ".webm",
    }[mime] || ".audio"
  );
}

async function transcribeAudioBuffer(buffer, mimeType, options = {}) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new TypeError("Audio input must be a non-empty Buffer.");
  }
  const env = options.env || process.env;
  const config = whisperConfiguration(env);
  if (!config.available) {
    throw new Error(`Whisper transcription is unavailable: ${config.reason}`);
  }
  const parsedTimeout = Number(env.WHISPER_TIMEOUT_MS);
  const timeout =
    Number.isSafeInteger(parsedTimeout) && parsedTimeout > 0
      ? parsedTimeout
      : DEFAULT_TIMEOUT_MS;
  const execFileImpl = options.execFileImpl || execFile;
  const directory = await mkdtemp(path.join(os.tmpdir(), "speakwell-whisper-"));

  try {
    const inputPath = path.join(directory, `input${audioExtension(mimeType)}`);
    const wavPath = path.join(directory, "audio.wav");
    const outputPrefix = path.join(directory, "transcription");
    await writeFile(inputPath, buffer);
    await execFileAsync(
      execFileImpl,
      config.ffmpegBin,
      ["-y", "-i", inputPath, "-ar", "16000", "-ac", "1", "-c:a", "pcm_s16le", wavPath],
      { timeout, maxBuffer: 10 * 1024 * 1024 },
    );
    await execFileAsync(
      execFileImpl,
      config.whisperBin,
      ["-m", config.model, "-f", wavPath, "-oj", "-of", outputPrefix, "-np"],
      { timeout, maxBuffer: 10 * 1024 * 1024 },
    );
    return parseWhisperJson(await readFile(`${outputPrefix}.json`, "utf8"));
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

module.exports = {
  isWhisperConfigured,
  parseWhisperJson,
  transcribeAudioBuffer,
};
