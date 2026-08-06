"""Tests for the Fieldpacket library index builder.

Runs the builder as a subprocess against a temporary library root, so the tests
exercise the same entry point the CLI and the publish workflow use.
"""
import json
import os
import re
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
BUILDER = REPO / "lib" / "build_index.py"


def build(root: Path, env_extra=None):
    env = dict(os.environ)
    env["FIELDPACKET_ROOT"] = str(root)
    env.update(env_extra or {})
    proc = subprocess.run(
        [sys.executable, str(BUILDER)],
        capture_output=True, text=True, env=env, check=False,
    )
    if proc.returncode != 0:
        raise AssertionError(f"builder failed: {proc.stderr}")
    return (root / "index.html").read_text(), proc.stdout


def add_report(root: Path, slug: str, **meta):
    (root / "reports").mkdir(parents=True, exist_ok=True)
    (root / "meta").mkdir(parents=True, exist_ok=True)
    (root / "reports" / f"{slug}.html").write_text(
        f"<!doctype html><html><body><h1>{slug}</h1></body></html>"
    )
    payload = {
        "slug": slug,
        "title": meta.get("title", slug),
        "subtitle": meta.get("subtitle", ""),
        "date": meta.get("date", "2026-01-01"),
        "tags": meta.get("tags", ["research"]),
        "summary": meta.get("summary", "A summary."),
        "sources": meta.get("sources", 10),
        "method": meta.get("method", "publish-report workflow"),
    }
    (root / "meta" / f"{slug}.json").write_text(json.dumps(payload))


class BuildIndexTests(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.root = Path(self._tmp.name)

    def tearDown(self):
        self._tmp.cleanup()

    def test_empty_library_renders_empty_state(self):
        html, out = build(self.root)
        self.assertIn("No reports yet", html)
        self.assertIn("publish-report", html)
        self.assertIn("0 report(s)", out)

    def test_publishes_card_for_a_report(self):
        add_report(self.root, "alpha", title="Alpha Report", summary="Deep look.")
        html, out = build(self.root)
        self.assertIn("Alpha Report", html)
        self.assertIn('href="reports/alpha.html"', html)
        self.assertIn("Deep look.", html)
        self.assertIn("1 report(s)", out)

    def test_orders_reports_newest_first(self):
        add_report(self.root, "old", date="2026-01-05")
        add_report(self.root, "new", date="2026-06-20")
        add_report(self.root, "mid", date="2026-03-14")
        html, _ = build(self.root)
        order = re.findall(r'href="reports/([a-z-]+)\.html"', html)
        self.assertEqual(order, ["new", "mid", "old"])

    def test_skips_metadata_without_a_rendered_report(self):
        add_report(self.root, "real")
        (self.root / "meta" / "ghost.json").write_text(
            json.dumps({"slug": "ghost", "title": "Ghost", "date": "2026-09-09"})
        )
        html, out = build(self.root)
        self.assertNotIn("Ghost", html)
        self.assertIn("skip ghost", out)
        self.assertIn("1 report(s)", out)

    def test_tolerates_invalid_sidecar_json(self):
        add_report(self.root, "good")
        (self.root / "meta" / "broken.json").write_text("{not json")
        html, out = build(self.root)
        self.assertIn("skip broken.json", out)
        self.assertIn("1 report(s)", out)

    def test_normalizes_duplicate_and_whitespace_tags(self):
        add_report(self.root, "dupe", tags=["Guide", "guide ", "  guide", "Buying"])
        html, _ = build(self.root)
        self.assertEqual(len(re.findall(r'data-tag="guide"', html)), 1)
        self.assertIn('<span class="tag-count">1</span>', html)
        self.assertIn('data-tags="guide,buying"', html)

    def test_counts_tags_across_reports(self):
        add_report(self.root, "one", tags=["espresso", "guide"])
        add_report(self.root, "two", tags=["espresso", "brief"])
        html, _ = build(self.root)
        match = re.search(
            r'data-tag="espresso"[^>]*>espresso\s*<span class="tag-count">(\d+)</span>',
            html,
        )
        self.assertIsNotNone(match, "espresso tag chip with a count should render")
        self.assertEqual(match.group(1), "2")

    def test_search_blob_includes_metadata_fields(self):
        add_report(
            self.root, "searchable",
            title="Espresso Machines", subtitle="Sub line",
            summary="Body summary.", date="2026-04-02", tags=["coffee"],
        )
        html, _ = build(self.root)
        blob = re.search(r'data-search="([^"]*)"', html).group(1)
        for needle in ["espresso machines", "sub line", "body summary.", "2026-04-02", "coffee"]:
            self.assertIn(needle, blob)

    def test_escapes_html_in_metadata(self):
        add_report(self.root, "xss", title='<script>alert(1)</script>', summary='" onload="x')
        html, _ = build(self.root)
        self.assertNotIn("<script>alert(1)</script>", html)
        self.assertIn("&lt;script&gt;", html)

    def test_renders_browse_controls(self):
        add_report(self.root, "alpha")
        html, _ = build(self.root)
        for needle in [
            'data-view-set="cards"', 'data-view-set="compact"', 'data-view-set="list"',
            'id="report-search"', "data-result-count", "data-no-results", "data-tag-all",
        ]:
            self.assertIn(needle, html)

    def test_applies_house_palette_and_fonts(self):
        add_report(self.root, "alpha")
        html, _ = build(self.root)
        for token in ["--ink:#2B2118", "--paper:#ECE3D0", "--barn:#9E2B25", "--brass-text:#8A5A12"]:
            self.assertIn(token, html)
        for font in ["Bricolage+Grotesque", "Newsreader", "Space+Mono"]:
            self.assertIn(font, html)

    def test_masthead_copy_is_configurable(self):
        add_report(self.root, "alpha")
        html, _ = build(self.root, {
            "FIELDPACKET_TITLE": "Field Notes",
            "FIELDPACKET_TAGLINE": "Everything I have looked into.",
        })
        self.assertIn("<title>Field Notes</title>", html)
        self.assertIn("Field Notes", html)
        self.assertIn("Everything I have looked into.", html)

    def test_creates_library_directories(self):
        root = self.root / "fresh"
        build(root)
        self.assertTrue((root / "reports").is_dir())
        self.assertTrue((root / "meta").is_dir())
        self.assertTrue((root / "index.html").is_file())

    def test_output_is_deterministic(self):
        add_report(self.root, "alpha")
        first, _ = build(self.root)
        second, _ = build(self.root)
        self.assertEqual(first, second)

    def test_leaves_no_unrendered_template_placeholders(self):
        add_report(self.root, "alpha")
        html, _ = build(self.root)
        head = html.split("<style>")[0]
        self.assertNotIn("{", head)
        self.assertNotIn("None", re.sub(r"<[^>]+>", "", head))


if __name__ == "__main__":
    unittest.main()
