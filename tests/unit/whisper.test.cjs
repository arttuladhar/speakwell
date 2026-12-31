const assert = require("node:assert/strict");
const fs = require("node:fs");
const { mkdtemp, rm, writeFile } = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { test } = require("node:test");
const {
  isWhisperConfigured,
  parseWhisperJson,
  transcribeAudioBuffer,
} = require("../../lib/whisper");

test("reports missing model, whisper binary, and ffmpeg configuration", async () => {
  const missingModel = isWhisperConfigured({});
  assert.equal(missingModel.available, false);
  assert.match(missingModel.reason, /WHISPER_MODEL/);
  const directory = await mkdtemp(path.join(os.tmpdir(), "speakwell-config-test-"));
  try {
    const model = path.join(directory, "model.bin");
    const whisperBinary = path.join(directory, "whisper-cli");
    const ffmpegBinary = path.join(directory, "ffmpeg");
    await writeFile(model, "model");
    const missingBinary = isWhisperConfigured({
      WHISPER_MODEL: model,
      WHISPER_BIN: path.join(directory, "missing-whisper"),
      FFMPEG_BIN: ffmpegBinary,
    });
    assert.equal(missingBinary.available, false);
    assert.match(missingBinary.reason, /whisper-cli or whisper-cpp/);

    await writeFile(whisperBinary, "");
    const missingFfmpeg = isWhisperConfigured({
      WHISPER_MODEL: model,
      WHISPER_BIN: whisperBinary,
      FFMPEG_BIN: path.join(directory, "missing-ffmpeg"),
    });
    assert.equal(missingFfmpeg.available, false);
    assert.match(missingFfmpeg.reason, /ffmpeg/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("parses whisper.cpp JSON output into transcript and second-based segments", () => {
  const parsed = parseWhisperJson({
    transcription: [
      {
        timestamps: { from: "00:00:00,000", to: "00:00:01,250" },
        offsets: { from: 0, to: 1250 },
        text: " Hello",
      },
      {
        timestamps: { from: "00:00:02,000", to: "00:00:03,000" },
        offsets: { from: 2000, to: 3000 },
        text: "world.",
      },
    ],
    result: { language: "en" },
  });
  assert.equal(parsed.text, "Hello world.");
  assert.deepEqual(parsed.segments, [
    { start: 0, end: 1.25, text: "Hello" },
    { start: 2, end: 3, text: "world." },
  ]);
});

test("converts audio, reads whisper output, and removes the temporary directory", async () => {
  const configDirectory = await mkdtemp(path.join(os.tmpdir(), "speakwell-whisper-test-"));
  try {
    const model = path.join(configDirectory, "model.bin");
    const whisperBinary = path.join(configDirectory, "whisper-cli");
    const ffmpegBinary = path.join(configDirectory, "ffmpeg");
    await Promise.all([
      writeFile(model, "model"),
      writeFile(whisperBinary, ""),
      writeFile(ffmpegBinary, ""),
    ]);
    assert.deepEqual(
      isWhisperConfigured({
        WHISPER_MODEL: model,
        WHISPER_BIN: whisperBinary,
        FFMPEG_BIN: ffmpegBinary,
      }),
      { available: true },
    );
    const commands = [];
    let temporaryDirectory;
    const execFileImpl = (command, args, options, callback) => {
      commands.push({ command, args });
      assert.equal(options.timeout, 5000);
      if (command === ffmpegBinary) {
        const inputPath = args[args.indexOf("-i") + 1];
        temporaryDirectory = path.dirname(inputPath);
        assert.deepEqual(fs.readFileSync(inputPath), Buffer.from("audio bytes"));
        assert.deepEqual(args, [
          "-y",
          "-i",
          inputPath,
          "-ar",
          "16000",
          "-ac",
          "1",
          "-c:a",
          "pcm_s16le",
          path.join(temporaryDirectory, "audio.wav"),
        ]);
        callback(null, "", "");
        return;
      }
      assert.equal(command, whisperBinary);
      assert.deepEqual(args, [
        "-m",
        model,
        "-f",
        path.join(temporaryDirectory, "audio.wav"),
        "-oj",
        "-of",
        path.join(temporaryDirectory, "transcription"),
        "-np",
      ]);
      fs.writeFileSync(
        `${args[args.indexOf("-of") + 1]}.json`,
        JSON.stringify({
          transcription: [
            {
              offsets: { from: 250, to: 1500 },
              text: "Test result",
            },
          ],
        }),
      );
      callback(null, "", "");
    };

    const result = await transcribeAudioBuffer(
      Buffer.from("audio bytes"),
      "audio/webm",
      {
        env: {
          WHISPER_MODEL: model,
          WHISPER_BIN: whisperBinary,
          FFMPEG_BIN: ffmpegBinary,
          WHISPER_TIMEOUT_MS: "5000",
        },
        execFileImpl,
      },
    );
    assert.deepEqual(result, {
      text: "Test result",
      segments: [{ start: 0.25, end: 1.5, text: "Test result" }],
    });
    assert.equal(commands.length, 2);
    assert.equal(fs.existsSync(temporaryDirectory), false);
  } finally {
    await rm(configDirectory, { recursive: true, force: true });
  }
});
