const Anthropic = require("@anthropic-ai/sdk");
const { findLesson, modules, speakingRubricCriteria } = require("../data/courseSeed");

const DEFAULT_MODEL = "claude-sonnet-4-5";
const MAX_TURNS = 6;
const RUBRIC_KEYS = [
  "clarity",
  "structure",
  "deliveryPace",
  "fillerControl",
  "lessonGoalFit",
];

const verdictSchema = {
  type: "object",
  properties: {
    overallScore: { type: "integer", minimum: 1, maximum: 10 },
    summary: { type: "string" },
    rubric: {
      type: "object",
      properties: Object.fromEntries(
        RUBRIC_KEYS.map((key) => [
          key,
          {
            type: "object",
            properties: {
              score: { type: "integer", minimum: 1, maximum: 5 },
              justification: { type: "string" },
            },
            required: ["score", "justification"],
            additionalProperties: false,
          },
        ]),
      ),
      required: RUBRIC_KEYS,
      additionalProperties: false,
    },
    strengths: { type: "array", items: { type: "string" } },
    improvements: { type: "array", items: { type: "string" } },
    nextDrill: { type: "string" },
    progressNote: { type: ["string", "null"] },
  },
  required: [
    "overallScore",
    "summary",
    "rubric",
    "strengths",
    "improvements",
    "nextDrill",
    "progressNote",
  ],
  additionalProperties: false,
};

function isJudgeConfigured(env = process.env) {
  const model =
    typeof env.ANTHROPIC_MODEL === "string" && env.ANTHROPIC_MODEL.trim()
      ? env.ANTHROPIC_MODEL.trim()
      : DEFAULT_MODEL;
  if (typeof env.ANTHROPIC_API_KEY !== "string" || !env.ANTHROPIC_API_KEY.trim()) {
    return {
      available: false,
      model,
      reason: "ANTHROPIC_API_KEY is not configured.",
    };
  }
  return { available: true, model };
}

function createClient() {
  const configuration = isJudgeConfigured();
  if (!configuration.available) {
    throw new Error(configuration.reason);
  }
  return new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
}

function lessonRubric(lessonKey) {
  const lesson = findLesson(lessonKey);
  if (!lesson) throw new Error("Lesson not found.");
  const module = modules.find((item) => item.lessons.includes(lesson));
  return {
    title: lesson.title,
    module: module?.title || lesson.pillar || lesson.category || null,
    pillar: lesson.pillar || module?.pillar || null,
    focus: lesson.focus,
    presentation: lesson.presentation,
    exercisePrompt: lesson.exercise,
    reflectionPrompts: lesson.reflection,
    rubricCriteria: Object.fromEntries(
      RUBRIC_KEYS.map((key) => [key, speakingRubricCriteria[key]]),
    ),
  };
}

function toolDefinitions(includeSubmit) {
  const definitions = [
    {
      name: "get_lesson_rubric",
      description: "Get the canonical lesson goal, exercise and evaluation criteria.",
      input_schema: { type: "object", properties: {}, additionalProperties: false },
    },
    {
      name: "get_delivery_metrics",
      description: "Get deterministic speaking metrics and timestamped transcript segments.",
      input_schema: { type: "object", properties: {}, additionalProperties: false },
    },
    {
      name: "get_user_reflection",
      description: "Get this user's notes, self-rating and recent practice logs for the lesson.",
      input_schema: { type: "object", properties: {}, additionalProperties: false },
    },
    {
      name: "get_previous_takes",
      description: "Compare earlier takes recorded by this user for the same lesson.",
      input_schema: { type: "object", properties: {}, additionalProperties: false },
    },
  ];
  if (includeSubmit) {
    definitions.push({
      name: "submit_verdict",
      description: "Submit the final structured speaking feedback verdict.",
      input_schema: verdictSchema,
    });
  }
  return definitions;
}

function normalizeVerdict(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("The judge returned an invalid verdict.");
  }
  const validText = (valueToCheck) => typeof valueToCheck === "string";
  if (
    !Number.isInteger(value.overallScore) ||
    value.overallScore < 1 ||
    value.overallScore > 10 ||
    !validText(value.summary) ||
    !value.rubric ||
    typeof value.rubric !== "object" ||
    !Array.isArray(value.strengths) ||
    !value.strengths.every(validText) ||
    !Array.isArray(value.improvements) ||
    !value.improvements.every(validText) ||
    !validText(value.nextDrill) ||
    !(value.progressNote === null || validText(value.progressNote))
  ) {
    throw new Error("The judge returned an invalid verdict.");
  }
  const rubric = {};
  for (const key of RUBRIC_KEYS) {
    const item = value.rubric[key];
    if (
      !item ||
      !Number.isInteger(item.score) ||
      item.score < 1 ||
      item.score > 5 ||
      !validText(item.justification)
    ) {
      throw new Error("The judge returned an invalid rubric.");
    }
    rubric[key] = { score: item.score, justification: item.justification };
  }
  return {
    overallScore: value.overallScore,
    summary: value.summary,
    rubric,
    strengths: value.strengths,
    improvements: value.improvements,
    nextDrill: value.nextDrill,
    progressNote: value.progressNote,
  };
}

function parseJsonText(text) {
  const source = String(text || "").trim();
  const fenced = source.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : source;
  try {
    return JSON.parse(candidate);
  } catch {
    const start = candidate.indexOf("{");
    const end = candidate.lastIndexOf("}");
    if (start < 0 || end < start) throw new Error("The judge did not return a verdict.");
    return JSON.parse(candidate.slice(start, end + 1));
  }
}

function getToolValue(name, context) {
  if (name === "get_lesson_rubric") return lessonRubric(context.lesson?.key);
  if (name === "get_delivery_metrics") {
    return { metrics: context.metrics, segments: context.segments, transcript: context.transcript };
  }
  if (name === "get_user_reflection") return context.reflection;
  if (name === "get_previous_takes") return context.previousTakes;
  throw new Error(`Unknown judge tool: ${name}`);
}

function toolResultContent(value) {
  return JSON.stringify(value ?? null);
}

async function runToolLoop({ client, model, context, messages, includeSubmit, system }) {
  const tools = toolDefinitions(includeSubmit);
  for (let turn = 0; turn < MAX_TURNS; turn += 1) {
    const response = await client.messages.create({
      model,
      max_tokens: 1800,
      system,
      tools,
      messages,
    });
    const blocks = Array.isArray(response?.content) ? response.content : [];
    const toolUses = blocks.filter((block) => block.type === "tool_use");
    const text = blocks
      .filter((block) => block.type === "text")
      .map((block) => block.text)
      .join("\n")
      .trim();

    if (!toolUses.length) {
      if (includeSubmit && text) return normalizeVerdict(parseJsonText(text));
      if (!includeSubmit && text) return text;
      throw new Error("The judge returned no usable response.");
    }

    messages.push({ role: "assistant", content: blocks });
    const results = [];
    for (const toolUse of toolUses) {
      if (toolUse.name === "submit_verdict" && includeSubmit) {
        return normalizeVerdict(toolUse.input);
      }
      const result = getToolValue(toolUse.name, context);
      results.push({
        type: "tool_result",
        tool_use_id: toolUse.id,
        content: toolResultContent(result),
      });
    }
    messages.push({ role: "user", content: results });
  }
  throw new Error("The judge exceeded the tool-use turn limit.");
}

function buildContext({
  recording,
  lesson,
  transcript,
  segments,
  metrics,
  reflection,
  previousTakes,
  verdict,
}) {
  return {
    recording,
    lesson,
    transcript,
    segments,
    metrics,
    reflection,
    previousTakes,
    verdict,
  };
}

function judgeSystemPrompt() {
  return [
    "You are Speakwell's supportive speaking-practice coach. Assess only what the transcript,",
    "timestamped segments, deterministic metrics, lesson goals, reflection, and prior takes support.",
    "Be specific, constructive, and respectful. Do not infer personal traits or evaluate protected",
    "characteristics. Use the lesson rubric and delivery tools before submitting a verdict.",
    "Overall score is 1-10; each rubric score is 1-5. Keep progressNote concise or null.",
  ].join(" ");
}

async function judgeRecording(options) {
  const config = isJudgeConfigured();
  const model = options.model || config.model;
  const client = options.client || createClient();
  const context = buildContext(options);
  const messages = [
    {
      role: "user",
      content: `Evaluate this speaking practice for lesson ${options.lesson?.key || "unknown"}. Use the available tools, then submit exactly one structured verdict.`,
    },
  ];
  return runToolLoop({
    client,
    model,
    context,
    messages,
    includeSubmit: true,
    system: judgeSystemPrompt(),
  });
}

async function askFollowUp(options) {
  const config = isJudgeConfigured();
  const model = options.model || config.model;
  const client = options.client || createClient();
  const context = buildContext(options);
  const history = Array.isArray(options.messages)
    ? options.messages
        .filter(
          (message) =>
            ["user", "assistant"].includes(message?.role) &&
            typeof message.content === "string",
        )
        .map(({ role, content }) => ({ role, content }))
    : [];
  history.push({
    role: "user",
    content: String(options.question || ""),
  });
  const system = [
    judgeSystemPrompt(),
    "Answer the user's follow-up using the submitted verdict and the available lesson, metrics,",
    "reflection, and previous-take tools. Keep the answer practical and concise. Do not submit a new verdict.",
    `Existing verdict: ${JSON.stringify(options.verdict ?? null)}`,
  ].join(" ");
  return runToolLoop({
    client,
    model,
    context,
    messages: history,
    includeSubmit: false,
    system,
  });
}

module.exports = {
  askFollowUp,
  isJudgeConfigured,
  judgeRecording,
};
