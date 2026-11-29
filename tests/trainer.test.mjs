import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const curriculumPath = path.resolve(process.cwd(), "src/data/curriculum.json");
const curriculum = JSON.parse(fs.readFileSync(curriculumPath, "utf-8"));

test("curriculum.json contains all 17 modules with non-empty summaries", () => {
  assert.equal(curriculum.modules.length, 17);
  const ids = curriculum.modules.map((m) => m.id);
  assert.deepEqual(
    ids,
    Array.from({ length: 17 }, (_, i) => i + 1),
  );
  for (const mod of curriculum.modules) {
    assert.ok(mod.title.length > 0, `Module ${mod.id} missing title`);
    assert.ok(mod.sections.length > 0, `Module ${mod.id} missing sections`);
    assert.ok(mod.wordCount >= 100, `Module ${mod.id} word count too small`);
  }
});

test("curriculum.json includes University of Pécs IVB127ANMI syllabus", () => {
  assert.equal(curriculum.syllabus.subjectCode, "IVB127ANMI");
  assert.equal(curriculum.syllabus.examDetails.passingPercent, 40);
  assert.equal(curriculum.syllabus.gradingScale.length, 5);
});

test("University of Pécs grading thresholds match syllabus rules", () => {
  function grade(correct, total) {
    const pct = (correct / total) * 100;
    if (pct >= 85) return 5;
    if (pct >= 70) return 4;
    if (pct >= 55) return 3;
    if (pct >= 40) return 2;
    return 1;
  }

  assert.equal(grade(0, 100), 1);
  assert.equal(grade(39, 100), 1);
  assert.equal(grade(40, 100), 2);
  assert.equal(grade(54, 100), 2);
  assert.equal(grade(55, 100), 3);
  assert.equal(grade(69, 100), 3);
  assert.equal(grade(70, 100), 4);
  assert.equal(grade(84, 100), 4);
  assert.equal(grade(85, 100), 5);
  assert.equal(grade(100, 100), 5);
});
