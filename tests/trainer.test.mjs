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

test("note bullet splitter preserves IPv4 addresses, domains, and covers all 17 modules", () => {
  function splitToBullets(content) {
    const bullets = [];
    for (const line of content.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)) {
      if (line.startsWith("- ") || line.startsWith("• ")) {
        bullets.push({ text: line.slice(2).trim(), isSubItem: true });
        continue;
      }
      const protectedLine = line
        .replace(/\b(\d+)\.(\d+)/g, "$1\u0000$2")
        .replace(/\b(www|netacad|cisco|e\.g|i\.e|vs|etc|v\d+)\./gi, (m) =>
          m.replace(/\./g, "\u0000"),
        )
        .replace(/\.([a-z]{2,4})\b/gi, "\u0000$1");
      const sentences = protectedLine
        .split(/(?<=[.!?])\s+(?=[A-Z0-9"“(\[])/)
        .map((s) => s.replace(/\u0000/g, ".").trim())
        .filter(Boolean);
      for (const s of sentences) bullets.push({ text: s, isSubItem: false });
    }
    return bullets;
  }

  const sample =
    "Use 192.168.1.1 as the default gateway. Visit www.netacad.com for labs.\n- Antivirus\n- Firewall";
  const bullets = splitToBullets(sample);
  assert.equal(bullets.length, 4);
  assert.equal(bullets[0].text, "Use 192.168.1.1 as the default gateway.");
  assert.equal(bullets[1].text, "Visit www.netacad.com for labs.");
  assert.equal(bullets[2].isSubItem, true);

  for (const mod of curriculum.modules) {
    const totalBullets = mod.sections.reduce(
      (sum, s) => sum + splitToBullets(s.content).length,
      0,
    );
    assert.ok(totalBullets >= 5, `Module ${mod.id} should produce >= 5 note bullets`);
  }
});

test("all registered section diagrams exist in public/diagrams and match curriculum sections", () => {
  const diagramsSrc = fs.readFileSync(
    path.resolve(process.cwd(), "src/lib/diagrams.ts"),
    "utf-8",
  );
  const matches = [
    ...diagramsSrc.matchAll(
      /moduleId:\s*(\d+),\s*sectionHeading:\s*"([^"]+)",\s*src:\s*"([^"]+)"/g,
    ),
  ];
  assert.equal(matches.length, 12, "Expected 12 registered concept diagrams");

  for (const [, modIdStr, heading, src] of matches) {
    const modId = Number(modIdStr);
    const mod = curriculum.modules.find((m) => m.id === modId);
    assert.ok(mod, `Module ${modId} not found in curriculum.json`);
    const hasHeading = mod.sections.some(
      (s) => s.heading.toLowerCase() === heading.toLowerCase(),
    );
    assert.ok(
      hasHeading,
      `Heading "${heading}" not found in Module ${modId}`,
    );
    const assetPath = path.resolve(process.cwd(), "public", src.replace(/^\//, ""));
    assert.ok(fs.existsSync(assetPath), `Diagram asset missing: ${assetPath}`);
  }
});
