import test from "node:test";
import assert from "node:assert";
import {
  BLINKSHOT_PRIMARY_MODEL,
  BLINKSHOT_WIDTH,
  BLINKSHOT_HEIGHT,
  BLINKSHOT_STEPS,
  BLINKSHOT_ITERATIVE_SEED,
  extractBlinkshotLessonContext,
  buildBlinkshotPromptFromPlan,
  buildBlinkshotPayload,
  buildLessonImageCacheKey,
  generateBlinkshotImage,
  sanitizeToWordlessVisualPrompt,
} from "../lib/blinkshotGenerator";
import { generatePlanFromExtractedText } from "../lib/freeLessonPlanner";
import {
  sampleMatatagPlan,
  sampleKinder2FilipinoPlan,
  sampleLccpPlan,
  sampleK2SciencePlan,
  sampleK2RvePlan,
} from "../lib/sampleData";

test("BlinkShot accurately detects story vs non-story lesson plans across Filipino and English subjects", () => {
  const filStory = extractBlinkshotLessonContext(sampleMatatagPlan);
  assert.strictEqual(filStory.hasStory, true);
  assert.strictEqual(filStory.subject, "Filipino");
  assert.ok(filStory.caption.includes("Kuwento"));

  const k2FilStory = extractBlinkshotLessonContext(sampleKinder2FilipinoPlan);
  assert.strictEqual(k2FilStory.hasStory, true);

  const rveStory = extractBlinkshotLessonContext(sampleK2RvePlan);
  assert.strictEqual(rveStory.hasStory, true);

  const sciNoStory = extractBlinkshotLessonContext(sampleK2SciencePlan);
  assert.strictEqual(sciNoStory.hasStory, false);
  assert.strictEqual(sciNoStory.subject, "Science");

  const langNoStory = extractBlinkshotLessonContext(sampleLccpPlan);
  assert.strictEqual(langNoStory.hasStory, false);
});

test("BlinkShot builds Flux payload matching Nutlope/blinkshot specs and iterative seed", () => {
  const prompt = buildBlinkshotPromptFromPlan(sampleMatatagPlan);
  assert.ok(!/["“”]/.test(prompt), "Prompt must contain no quotes");
  assert.ok(!/\d/.test(prompt), "Prompt must contain no digits");

  const customPrompt = buildBlinkshotPromptFromPlan({
    ...sampleK2SciencePlan,
    blinkshotPrompt: "Young Kinder 2 children washing hands and caring for eyes in bright classroom",
  });
  assert.strictEqual(
    customPrompt,
    "Young Kinder children washing hands and caring for eyes in bright classroom"
  );

  const payload = buildBlinkshotPayload({
    prompt,
    style: "storybook",
    iterativeMode: true,
  });
  assert.strictEqual(payload.model, BLINKSHOT_PRIMARY_MODEL);
  assert.strictEqual(payload.width, BLINKSHOT_WIDTH);
  assert.strictEqual(payload.height, BLINKSHOT_HEIGHT);
  assert.strictEqual(payload.steps, BLINKSHOT_STEPS);
  assert.strictEqual(payload.seed, BLINKSHOT_ITERATIVE_SEED);
});

test("BlinkShot primary model uses keyless FLUX.1-schnell engine", () => {
  assert.strictEqual(BLINKSHOT_PRIMARY_MODEL, "black-forest-labs/FLUX.1-schnell");
});

test("Wordless sanitizer strips titles, quotes, lesson numbers and text props for all subjects", () => {
  const dirty = sanitizeToWordlessVisualPrompt(
    'Lesson 12: "Time to Learn from Jesus" - Show and Tell: The teacher will show flashcards and books on the board'
  );
  assert.ok(!/["“”]/.test(dirty));
  assert.ok(!/\d/.test(dirty));
  assert.ok(!/\b(lesson|flashcards?|books?|board)\b/i.test(dirty));

  for (const p of [sampleMatatagPlan, sampleKinder2FilipinoPlan, sampleLccpPlan, sampleK2SciencePlan, sampleK2RvePlan]) {
    const out = buildBlinkshotPromptFromPlan(p);
    assert.ok(out.length > 20);
    assert.ok(!/["“”\d]/.test(out));
  }
});

test("Selecting Filipino first and switching to Language, Science, Math, or RVE never gets stuck on Filipino", () => {
  const subjects: Array<{
    subject: "language" | "science" | "math" | "rve";
    expected: string;
  }> = [
    { subject: "language", expected: "Language" },
    { subject: "science", expected: "Science" },
    { subject: "math", expected: "Mathematics" },
    { subject: "rve", expected: "RVE" },
  ];

  for (const s of subjects) {
    const plan = generatePlanFromExtractedText("Lesson 12: Time to Learn in School", {
      gradeLevel: "grade1",
      subject: s.subject,
    });
    assert.strictEqual(plan.templateType, "lccp");
    assert.strictEqual(plan.subject, s.expected);
  }

  const fil = generatePlanFromExtractedText("Aralin 1: Mabuting Bata", {
    gradeLevel: "grade1",
    subject: "filipino",
  });
  assert.strictEqual(fil.templateType, "matatag");
  assert.strictEqual(fil.subject, "FILIPINO");
});

test("buildLessonImageCacheKey produces deterministic normalized keys across subjects", () => {
  const k1 = buildLessonImageCacheKey("Language", "Children tidying classroom!", "storybook");
  const k2 = buildLessonImageCacheKey("Language", "Children tidying classroom!", "storybook");
  const k3 = buildLessonImageCacheKey("Science", "Children tidying classroom!", "storybook");
  assert.strictEqual(k1, k2);
  assert.notStrictEqual(k1, k3);
});
