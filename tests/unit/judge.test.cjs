const assert = require("node:assert/strict");
const { test } = require("node:test");
const {
  askFollowUp,
  isJudgeConfigured,
  judgeRecording,
} = require("../../lib/judge");

const verdict = {
  overallScore: 8,
  summary: "Clear and focused.",
  rubric: {
    clarity: { score: 4, justification: "The key point is easy to follow." },
    structure: { score: 4, justification: "Ideas follow a clear order." },
    deliveryPace: { score: 3, justification: "A few sections move quickly." },
    fillerControl: { score: 5, justification: "Few distracting fillers." },
    lessonGoalFit: { score: 4, justification: "The exercise goal is apparent." },
  },
  strengths: ["Clear opening"],
  improvements: ["Pause before the close"],
  nextDrill: "Repeat the close with one deliberate pause.",
  progressNote: "Opening clarity is a strength.",
};

function toolUse(id, name, input = {}) {
  return { type: "tool_use", id, name, input };
}

function mockClient(responses) {
  const requests = [];
  return {
    requests,
    messages: {
      create: async (request) => {
        requests.push(structuredClone(request));
        const response = responses.shift();
        if (response instanceof Error) throw response;
        return response;
      },
    },
  };
}

function judgeInput(overrides = {}) {
  return {
    recording: { id: "recording" },
    lesson: { key: "1.1" },
    transcript: "Today I learned to pause.",
    segments: [{ start: 0, end: 3, text: "Today I learned to pause." }],
    metrics: { wordsPerMinute: 100 },
    reflection: { selfRating: 6 },
    previousTakes: [],
    ...overrides,
  };
}

test("judgeRecording runs lesson and evidence tools before submitting a verdict", async () => {
  const client = mockClient([
    {
      content: [
        toolUse("lesson", "get_lesson_rubric"),
        toolUse("metrics", "get_delivery_metrics"),
      ],
    },
    {
      content: [
        toolUse("reflection", "get_user_reflection"),
        toolUse("takes", "get_previous_takes"),
      ],
    },
    { content: [toolUse("verdict", "submit_verdict", verdict)] },
  ]);

  assert.deepEqual(await judgeRecording({ ...judgeInput(), client, model: "test-model" }), verdict);
  assert.equal(client.requests.length, 3);
  assert.equal(client.requests[0].model, "test-model");
  assert.equal(client.requests[0].tools.length, 5);
  assert.deepEqual(
    client.requests[2].messages.at(-1).content.map((result) => result.type),
    ["tool_result", "tool_result"],
  );
  const rubricResult = JSON.parse(client.requests[1].messages.at(-1).content[0].content);
  assert.equal(rubricResult.title, "Past, Present, Future");
  assert.equal(rubricResult.focus, "Structure stories into clear, logical narratives.");
});

test("judgeRecording accepts valid JSON text when the tool verdict is skipped", async () => {
  const client = mockClient([
    {
      content: [
        {
          type: "text",
          text: `\`\`\`json\n${JSON.stringify(verdict)}\n\`\`\``,
        },
      ],
    },
  ]);
  assert.deepEqual(await judgeRecording({ ...judgeInput(), client }), verdict);
});

test("judgeRecording rejects malformed verdicts and propagates client failures", async () => {
  const invalidClient = mockClient([
    { content: [{ type: "text", text: '{"overallScore": 11}' }] },
  ]);
  await assert.rejects(
    judgeRecording({ ...judgeInput(), client: invalidClient }),
    /invalid verdict/i,
  );

  const failingClient = mockClient([new Error("provider failure")]);
  await assert.rejects(
    judgeRecording({ ...judgeInput(), client: failingClient }),
    /provider failure/,
  );
});

test("askFollowUp carries chat history through tool calls and answers the latest question", async () => {
  const client = mockClient([
    { content: [toolUse("metrics", "get_delivery_metrics")] },
    { content: [{ type: "text", text: "Try a slower pace in the final sentence." }] },
  ]);
  const answer = await askFollowUp({
    ...judgeInput(),
    verdict,
    messages: [
      { role: "user", content: "What went well?" },
      { role: "assistant", content: "Your opening was clear." },
    ],
    question: "How should I improve the close?",
    client,
    model: "test-model",
  });
  assert.equal(answer, "Try a slower pace in the final sentence.");
  assert.deepEqual(
    client.requests[0].messages.slice(0, 3).map((message) => message.content),
    [
      "What went well?",
      "Your opening was clear.",
      "How should I improve the close?",
    ],
  );
  assert.equal(client.requests[1].messages.at(-1).content[0].type, "tool_result");
  assert.equal(client.requests[0].tools.some((tool) => tool.name === "submit_verdict"), false);
});

test("judge configuration reports the default model and missing-key reason", () => {
  assert.deepEqual(isJudgeConfigured({}), {
    available: false,
    model: "claude-sonnet-4-5",
    reason: "ANTHROPIC_API_KEY is not configured.",
  });
  assert.deepEqual(isJudgeConfigured({ ANTHROPIC_API_KEY: "test", ANTHROPIC_MODEL: "custom" }), {
    available: true,
    model: "custom",
  });
});
