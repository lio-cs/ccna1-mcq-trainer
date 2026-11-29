#!/usr/bin/env python3
"""
Extracts all 17 verified Cisco NetAcad CCNA 1 (ITN v7.02) module summaries
from Google Drive (folder 1_HVXIewxxyG52-M9STiekCmm53Vq_o0J) and combines
them with the University of Pécs IP Based Systems 1 (IVB127ANMI) syllabus
into src/data/curriculum.json.
"""

import json
import os
import re
import subprocess
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
from pathlib import Path

DRIVE_FOLDER_ID = "1_HVXIewxxyG52-M9STiekCmm53Vq_o0J"
CACHE_DIR = Path("/tmp/netacad_curriculum_html")
OUT_PATH = Path(__file__).resolve().parent.parent / "src" / "data" / "curriculum.json"

RECOMMENDED_STYLES = {
    1: ["conceptual", "troubleshooting"],
    2: ["cli", "conceptual", "troubleshooting"],
    3: ["conceptual", "troubleshooting"],
    4: ["conceptual", "math", "troubleshooting"],
    5: ["math", "conceptual"],
    6: ["conceptual", "troubleshooting"],
    7: ["conceptual", "troubleshooting"],
    8: ["conceptual", "troubleshooting"],
    9: ["conceptual", "troubleshooting"],
    10: ["cli", "conceptual", "troubleshooting"],
    11: ["math", "conceptual", "troubleshooting"],
    12: ["math", "conceptual", "cli"],
    13: ["conceptual", "cli", "troubleshooting"],
    14: ["conceptual", "troubleshooting"],
    15: ["conceptual", "troubleshooting"],
    16: ["conceptual", "cli", "troubleshooting"],
    17: ["cli", "troubleshooting", "conceptual"],
}

SYLLABUS = {
    "institution": "University of Pécs",
    "term": "2026/27/1",
    "subjectName": "IP Based Systems 1.",
    "subjectCode": "IVB127ANMI",
    "unit": "MIK-IV",
    "lecturer": "GYURÁK Gábor",
    "requirement": "Exam (Written)",
    "classesPerWeek": "0/2/2",
    "classesPerTerm": "0/10/10",
    "purpose": (
        "This course is intended to help students understand the mechanisms of upper OSI layers. "
        "It focuses on an overview of network, transport, and application layers, giving students "
        "conceptual and theoretical knowledge of building, operating, and managing computer networks, "
        "along with hands-on experience configuring active network devices, switches, and routers."
    ),
    "learningOutcomes": [
        "Design physical and logical plans of LAN networks",
        "Calculate with IP addresses and create subnets",
        "Select devices appropriate to network requirements",
        "Build and configure SOHO networks",
        "Build and configure enterprise networks",
        "Configure routing and switching",
    ],
    "signatureRequirements": [
        "Attendance: absences must not exceed 30% of contact hours",
        "Minimum 40% on the Midterm Test",
        "Completion of the online course badge (Huawei course)",
    ],
    "examDetails": {
        "type": "Written",
        "passingPercent": 40,
        "midtermWeightPercent": 0,
        "finalExamWeightPercent": 100,
    },
    "gradingScale": [
        {"grade": 5, "label": "Excellent", "minPercent": 85, "maxPercent": 100},
        {"grade": 4, "label": "Good", "minPercent": 70, "maxPercent": 84.99},
        {"grade": 3, "label": "Satisfactory", "minPercent": 55, "maxPercent": 69.99},
        {"grade": 2, "label": "Pass", "minPercent": 40, "maxPercent": 54.99},
        {"grade": 1, "label": "Fail", "minPercent": 0, "maxPercent": 39.99},
    ],
    "bibliography": [
        "James F. Kurose & Keith W. Ross: Computer Networking: A Top-Down Approach, 7th edition, Pearson, 2016 (ISBN-13: 978-0133594140)",
        "Cisco Networking Academy — Introduction to Networks ITN v7.02",
        "moodle.mik.pte.hu Presentation slides",
        "Andrew S. Tanenbaum — Computer Networks",
    ],
}


class StructuredHTMLParser(HTMLParser):
    """Extracts block-level elements with tag type so we preserve headings and list items."""

    BLOCK_TAGS = {"h1", "h2", "h3", "h4", "h5", "h6", "p", "li", "dt", "dd", "tr", "div", "title"}
    SKIP_TAGS = {"script", "style", "svg", "noscript"}

    def __init__(self):
        super().__init__()
        self.skip_depth = 0
        self.stack = []
        self.blocks = []  # list of (tag, text)
        self._cur_text = []

    def _flush(self):
        text = " ".join("".join(self._cur_text).split()).strip()
        self._cur_text = []
        if text:
            tag = self.stack[-1] if self.stack else "text"
            self.blocks.append((tag, text))

    def handle_starttag(self, tag, attrs):
        if tag in self.SKIP_TAGS:
            self.skip_depth += 1
            return
        if self.skip_depth > 0:
            return
        if tag in self.BLOCK_TAGS:
            self._flush()
            self.stack.append(tag)
        elif tag == "br":
            self._cur_text.append(" ")

    def handle_endtag(self, tag):
        if tag in self.SKIP_TAGS:
            if self.skip_depth > 0:
                self.skip_depth -= 1
            return
        if self.skip_depth > 0:
            return
        if tag in self.BLOCK_TAGS:
            self._flush()
            if tag in self.stack:
                while self.stack and self.stack[-1] != tag:
                    self.stack.pop()
                if self.stack:
                    self.stack.pop()

    def handle_data(self, data):
        if self.skip_depth == 0:
            self._cur_text.append(data)


def parse_module_html(html_path: Path, folder_name: str):
    parser = StructuredHTMLParser()
    parser.feed(html_path.read_text(encoding="utf-8", errors="replace"))
    blocks = parser.blocks

    # Extract module number and title from <title> or folder name
    title_block = next((t for tag, t in blocks if tag == "title"), "")
    # Example: "Module {{_globals._moduleNumber}}: Networking Today | 1.10. Module Practice and Quiz"
    m_mod = re.search(r"\|\s*(\d+)\.(\d+)", title_block)
    if not m_mod:
        m_mod = re.search(r"-\s*(\d+)\.(\d+)", folder_name)
    mod_num = int(m_mod.group(1))

    m_title = re.search(r":\s*([^|]+)", title_block)
    mod_title = m_title.group(1).strip() if m_title else f"Module {mod_num}"

    # Find the "What did I learn in this module?" section
    # Usually appears twice (page TOC / block header); take the last occurrence before "Module Quiz"
    summary_indices = [
        idx for idx, (_, txt) in enumerate(blocks) if "What did I learn in this module?" in txt
    ]
    start_idx = summary_indices[-1] + 1 if summary_indices else 0

    section_code = f"{mod_num}"
    if summary_indices:
        m_sec = re.search(r"(\d+\.\d+\.\d+)", blocks[summary_indices[-1]][1])
        if m_sec:
            section_code = m_sec.group(1)

    end_idx = len(blocks)
    for idx in range(start_idx, len(blocks)):
        txt = blocks[idx][1]
        if txt.startswith("Module Quiz") or txt.startswith("Instructions:"):
            end_idx = idx
            break

    raw_slice = blocks[start_idx:end_idx]

    # Group into { heading, content } sections
    sections = []
    current_heading = None
    current_lines = []

    for tag, txt in raw_slice:
        if txt in ("Complete", "Incomplete", "Scroll to begin", "Start"):
            continue
        # Treat headings (h2-h6) or short bold-like standalone lines (<= 85 chars, no ending period) before paragraphs as headings
        is_heading_tag = tag in ("h1", "h2", "h3", "h4", "h5", "h6")
        is_short_label = (
            tag in ("div", "p")
            and len(txt) <= 80
            and not txt.endswith((".", ":", "?", "!"))
            and not txt.startswith(("•", "-"))
            and (current_heading is None or len(current_lines) > 0)
        )
        if is_heading_tag or (is_short_label and tag != "li"):
            if current_heading and current_lines:
                sections.append(
                    {"heading": current_heading, "content": "\n".join(current_lines)}
                )
            elif current_lines:
                sections.append(
                    {"heading": "Overview", "content": "\n".join(current_lines)}
                )
            current_heading = txt
            current_lines = []
        else:
            prefix = "- " if tag == "li" else ""
            current_lines.append(f"{prefix}{txt}")

    if current_heading and current_lines:
        sections.append({"heading": current_heading, "content": "\n".join(current_lines)})
    elif current_lines:
        sections.append({"heading": "Summary", "content": "\n".join(current_lines)})

    # If a heading was followed immediately by another heading with no body, merge cleanly
    cleaned_sections = []
    for sec in sections:
        if sec["content"].strip():
            cleaned_sections.append(sec)

    word_count = sum(len(s["content"].split()) for s in cleaned_sections)

    return {
        "id": mod_num,
        "sectionCode": section_code,
        "title": mod_title,
        "recommendedStyles": RECOMMENDED_STYLES.get(mod_num, ["conceptual"]),
        "wordCount": word_count,
        "sections": cleaned_sections,
    }


def download_folder_html(folder):
    fid = folder["id"]
    fname = folder["name"]
    out_file = CACHE_DIR / f"{fid}.html"
    if not out_file.exists():
        sub_out = subprocess.check_output(
            ["gdrive", "readonly", "ls", fid, "--max", "0", "--json"], text=True
        )
        sub_items = json.loads(sub_out)
        target = next((s for s in sub_items if s["name"] == "index.html"), None)
        if not target:
            raise RuntimeError(f"No index.html in folder {fname} ({fid})")
        subprocess.check_call(
            ["gdrive", "readonly", "download", target["id"], "--out", str(out_file)],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
    return parse_module_html(out_file, fname)


def main():
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)

    out = subprocess.check_output(
        ["gdrive", "readonly", "ls", DRIVE_FOLDER_ID, "--max", "0", "--json"],
        text=True,
    )
    items = json.loads(out)
    folders = [i for i in items if i.get("mimeType") == "application/vnd.google-apps.folder"]

    with ThreadPoolExecutor(max_workers=6) as ex:
        modules = list(ex.map(download_folder_html, folders))

    modules.sort(key=lambda m: m["id"])
    assert [m["id"] for m in modules] == list(range(1, 18)), (
        f"Expected modules 1..17, got {[m['id'] for m in modules]}"
    )

    payload = {
        "course": "Cisco CCNA 1: Introduction to Networks (ITN v7.02)",
        "syllabus": SYLLABUS,
        "modules": modules,
    }

    OUT_PATH.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Wrote {OUT_PATH} ({OUT_PATH.stat().st_size:,} bytes) with {len(modules)} modules:")
    for m in modules:
        print(f"  Mod {m['id']:2d} ({m['sectionCode']:6s}): {m['title']} — {len(m['sections'])} sections, {m['wordCount']} words")


if __name__ == "__main__":
    main()
