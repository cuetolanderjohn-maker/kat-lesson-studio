import test from "node:test";
import assert from "node:assert";
import {
  buildInitialLessonOutline,
  generateStyleDesignPlan,
  generateSlideBotSlideImage,
  generateSlideBotEditablePptx,
  stripAnswerHints,
  splitSentencesSafely,
  toStudentFacingClassroomText,
  getDefaultPresetForPlan,
  SLIDEBOT_STYLE_PRESETS,
  type SlideBotSettings,
} from "../lib/slideBotEngine";
import {
  sampleMatatagPlan,
  sampleK2SciencePlan,
  sampleK2RvePlan,
  defaultTeacherProfile,
} from "../lib/sampleData";

const playfulSettings: SlideBotSettings = {
  stylePreset: "playful",
  designPrinciples: SLIDEBOT_STYLE_PRESETS.playful.principles,
  contentRichness: "default",
  quality: "high",
  colorSchemeId: "playful",
  useCustomColors: false,
  customColors: {
    background: "#F4F7FE",
    primary: "#FFCA00",
    secondary: "#9B7EDE",
    accent: "#EB4E3D",
    textPrimary: "#0F0F0F",
  },
  fontSchemeId: "playful",
  logoDataUri: null,
  logoPosition: "none",
  pageNumberPosition: "bottom-center",
  templateDataUri: null,
  templateAnalysis: null,
};

test("SlideBot AI defaults to Playful Kids Doodle preset and 10-slide classroom standard", () => {
  assert.strictEqual(getDefaultPresetForPlan(sampleMatatagPlan), "playful");
  assert.strictEqual(getDefaultPresetForPlan(sampleK2SciencePlan), "playful");

  // 1. Filipino lesson WITH story ("Iyan ang lider") -> 10 slides including Story Part 1 & Part 2
  const filipinoOutline = buildInitialLessonOutline(
    sampleMatatagPlan,
    defaultTeacherProfile
  );
  assert.strictEqual(filipinoOutline.length, 10);
  assert.strictEqual(filipinoOutline[1].theme, "Mga Layunin");
  assert.strictEqual(filipinoOutline[3].theme, "Unang Bahagi ng Kuwento");
  assert.strictEqual(filipinoOutline[4].theme, "Ikalawang Bahagi ng Kuwento");
  assert.ok(filipinoOutline[7].theme.includes("Gawain 1"));
  assert.ok(filipinoOutline[8].theme.includes("Gawain 2"));

  // 2. Science lesson WITHOUT story ("Care for the Sense Organs") -> 10 slides focused on Concepts & Activities
  const scienceOutline = buildInitialLessonOutline(
    sampleK2SciencePlan,
    defaultTeacherProfile
  );
  assert.strictEqual(scienceOutline.length, 10);
  assert.strictEqual(scienceOutline[1].theme, "Learning Objectives");
  assert.strictEqual(scienceOutline[3].theme, "Lesson Context: Concept 1");
  assert.strictEqual(scienceOutline[4].theme, "Lesson Context: Concept 2");
  assert.strictEqual(scienceOutline[5].theme, "Deepening & Examples");
  assert.strictEqual(scienceOutline[7].theme, "Classroom Activity 1");
  assert.strictEqual(scienceOutline[8].theme, "Classroom Activity 2");

  // 3. English RVE lesson WITH story ("God Gives Us Jesus") -> 10 slides including Story Part 1 & Part 2
  const rveOutline = buildInitialLessonOutline(
    sampleK2RvePlan,
    defaultTeacherProfile
  );
  assert.strictEqual(rveOutline.length, 10);
  assert.strictEqual(rveOutline[3].theme, "Story Part 1");
  assert.strictEqual(rveOutline[4].theme, "Story Part 2");

  // 4. Quiz answer stripping
  assert.strictEqual(
    stripAnswerHints("Which organ helps us see? (Answer: Eyes)"),
    "Which organ helps us see?"
  );
  assert.strictEqual(
    stripAnswerHints("1. Anong bahagi ang ginagamit sa pandinig? - Sagot: Tainga"),
    "1. Anong bahagi ang ginagamit sa pandinig?"
  );
});

test("SlideBot AI maps every slide to distinct playful visual layouts (zero plain bullet slides) and exports valid PPTX", async () => {
  // Story deck layout mapping
  const filOutline = buildInitialLessonOutline(
    sampleMatatagPlan,
    defaultTeacherProfile
  );
  const filDesign = await generateStyleDesignPlan(
    filOutline,
    playfulSettings,
    sampleMatatagPlan
  );
  assert.strictEqual(filDesign.length, 10);
  assert.strictEqual(filDesign[0].layoutKind, "cover");
  assert.strictEqual(filDesign[1].layoutKind, "numbered-grid");
  assert.strictEqual(filDesign[2].layoutKind, "split-visual");
  assert.strictEqual(filDesign[3].layoutKind, "split-visual");
  assert.strictEqual(filDesign[4].layoutKind, "centered-story");
  assert.strictEqual(filDesign[5].layoutKind, "three-columns");
  assert.strictEqual(filDesign[6].layoutKind, "numbered-grid");
  assert.strictEqual(filDesign[7].layoutKind, "activity-grid");
  assert.strictEqual(filDesign[8].layoutKind, "activity-grid");
  assert.strictEqual(filDesign[9].layoutKind, "starburst-banner");

  // Non-story deck layout mapping
  const sciOutline = buildInitialLessonOutline(
    sampleK2SciencePlan,
    defaultTeacherProfile
  );
  const sciDesign = await generateStyleDesignPlan(
    sciOutline,
    playfulSettings,
    sampleK2SciencePlan
  );
  assert.strictEqual(sciDesign.length, 10);
  assert.strictEqual(sciDesign[3].layoutKind, "three-columns");
  assert.strictEqual(sciDesign[4].layoutKind, "centered-story");
  assert.strictEqual(sciDesign[5].layoutKind, "three-columns");

  const renderedSlide = await generateSlideBotSlideImage(
    sciDesign[0],
    sciDesign.length,
    playfulSettings
  );
  assert.ok(renderedSlide.imageDataUri.startsWith("data:image/"));

  const pptxBuffer = (await generateSlideBotEditablePptx(
    filDesign,
    playfulSettings,
    sampleMatatagPlan,
    defaultTeacherProfile
  )) as ArrayBuffer;
  const bytes = new Uint8Array(pptxBuffer);
  assert.ok(bytes.length > 10000, `Expected PPTX > 10KB, got ${bytes.length}`);
  assert.strictEqual(bytes[0], 0x50); // 'P'
  assert.strictEqual(bytes[1], 0x4b); // 'K'
});

test("SlideBot never splits abbreviations like pp. across activity cards and converts teacher scripts to student-facing prompts", () => {
  const safeParts = splitSentencesSafely(
    "Worktext Activity A & B: Drawing school and school bag items (pp. 133-134)."
  );
  assert.strictEqual(safeParts.length, 1);
  assert.ok(!safeParts.some((p) => /\(pp\.$/.test(p)));

  const studentActivity = toStudentFacingClassroomText(
    "Worktext Activity A & B: Drawing school and school bag items (pp. 133-134)",
    false,
    "activity"
  );
  assert.ok(!/\bpp\.\b/i.test(studentActivity));
  assert.ok(studentActivity.includes("Pages 133-134"));
  assert.ok(!/^Worktext Activity/i.test(studentActivity));

  for (const p of [sampleMatatagPlan, sampleK2SciencePlan, sampleK2RvePlan]) {
    const slides = buildInitialLessonOutline(p, defaultTeacherProfile);
    for (const slide of slides) {
      assert.ok(
        !/\bthe teacher will\b/i.test(slide.content),
        `Found teacher-facing phrasing on Slide ${slide.page}: ${slide.content}`
      );
      assert.ok(
        !/\bpp\.\b/i.test(slide.content),
        `Found raw 'pp.' abbreviation on Slide ${slide.page}: ${slide.content}`
      );
    }
  }
});
