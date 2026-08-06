"""Tests for the fieldpacket CLI.

Drives the real script with a temporary library root so command wiring, exit
codes, and the verify contract are exercised end to end.
"""
import json
import os
import subprocess
import tempfile
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
CLI = REPO / "bin" / "fieldpacket"


class CliTests(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.root = Path(self._tmp.name) / "library"

    def tearDown(self):
        self._tmp.cleanup()

    def run_cli(self, *args):
        env = dict(os.environ)
        env["FIELDPACKET_ROOT"] = str(self.root)
        return subprocess.run(
            [str(CLI), *args], capture_output=True, text=True, env=env, check=False
        )

    def publish(self, slug: str, title: str = "A Report", date: str = "2026-05-01"):
        (self.root / "reports").mkdir(parents=True, exist_ok=True)
        (self.root / "meta").mkdir(parents=True, exist_ok=True)
        (self.root / "reports" / f"{slug}.html").write_text("<!doctype html><html></html>")
        (self.root / "meta" / f"{slug}.json").write_text(json.dumps({
            "slug": slug, "title": title, "subtitle": "", "date": date,
            "tags": ["research"], "summary": "s", "sources": 3,
            "method": "publish-report workflow",
        }))

    def test_root_prints_resolved_library_root(self):
        proc = self.run_cli("root")
        self.assertEqual(proc.returncode, 0)
        self.assertEqual(proc.stdout.strip(), str(self.root))

    def test_help_lists_commands(self):
        proc = self.run_cli("help")
        self.assertEqual(proc.returncode, 0)
        for cmd in ["init", "index", "serve", "pdf", "verify", "doctor"]:
            self.assertIn(cmd, proc.stdout)

    def test_unknown_command_exits_nonzero(self):
        proc = self.run_cli("frobnicate")
        self.assertEqual(proc.returncode, 2)
        self.assertIn("unknown command", proc.stderr)

    def test_init_creates_library_skeleton(self):
        proc = self.run_cli("init")
        self.assertEqual(proc.returncode, 0, proc.stderr)
        self.assertTrue((self.root / "reports").is_dir())
        self.assertTrue((self.root / "meta").is_dir())
        self.assertTrue((self.root / "index.html").is_file())

    def test_index_requires_an_initialized_library(self):
        proc = self.run_cli("index")
        self.assertNotEqual(proc.returncode, 0)
        self.assertIn("fieldpacket init", proc.stderr)

    def test_index_rebuilds_after_publishing(self):
        self.run_cli("init")
        self.publish("alpha", title="Alpha Report")
        proc = self.run_cli("index")
        self.assertEqual(proc.returncode, 0, proc.stderr)
        self.assertIn("Alpha Report", (self.root / "index.html").read_text())

    def test_verify_fails_before_the_index_is_rebuilt(self):
        self.run_cli("init")
        self.publish("alpha")
        proc = self.run_cli("verify", "alpha")
        self.assertEqual(proc.returncode, 1)
        self.assertIn("not listed in index.html", proc.stdout)

    def test_verify_passes_after_the_index_is_rebuilt(self):
        self.run_cli("init")
        self.publish("alpha")
        self.run_cli("index")
        proc = self.run_cli("verify", "alpha")
        self.assertEqual(proc.returncode, 0, proc.stdout)
        self.assertNotIn("FAIL", proc.stdout)

    def test_verify_reports_missing_report_html(self):
        self.run_cli("init")
        self.publish("alpha")
        (self.root / "reports" / "alpha.html").unlink()
        proc = self.run_cli("verify", "alpha")
        self.assertEqual(proc.returncode, 1)
        self.assertIn("missing or empty reports/alpha.html", proc.stdout)

    def test_verify_rejects_invalid_sidecar_json(self):
        self.run_cli("init")
        self.publish("alpha")
        (self.root / "meta" / "alpha.json").write_text("{nope")
        proc = self.run_cli("verify", "alpha")
        self.assertEqual(proc.returncode, 1)
        self.assertIn("not valid JSON", proc.stdout)

    def test_verify_library_flags_orphaned_sidecars(self):
        self.run_cli("init")
        self.publish("alpha")
        self.run_cli("index")
        (self.root / "meta" / "ghost.json").write_text(json.dumps({"slug": "ghost"}))
        proc = self.run_cli("verify")
        self.assertEqual(proc.returncode, 1)
        self.assertIn("meta/ghost.json has no reports/ghost.html", proc.stdout)

    def test_list_reports_newest_first(self):
        self.run_cli("init")
        self.publish("old", title="Old", date="2026-01-01")
        self.publish("new", title="New", date="2026-07-01")
        proc = self.run_cli("list")
        self.assertEqual(proc.returncode, 0, proc.stderr)
        lines = [ln for ln in proc.stdout.splitlines() if ln.strip()]
        self.assertIn("new", lines[0])
        self.assertIn("old", lines[1])
        self.assertIn("2 report(s)", proc.stdout)

    def test_list_handles_an_empty_library(self):
        self.run_cli("init")
        proc = self.run_cli("list")
        self.assertEqual(proc.returncode, 0)
        self.assertIn("no reports yet", proc.stdout)

    def test_pdf_requires_an_argument(self):
        proc = self.run_cli("pdf")
        self.assertNotEqual(proc.returncode, 0)
        self.assertIn("usage: fieldpacket pdf", proc.stderr)

    def test_pdf_reports_a_missing_report(self):
        self.run_cli("init")
        proc = self.run_cli("pdf", "nope")
        self.assertNotEqual(proc.returncode, 0)
        self.assertIn("report HTML not found", proc.stderr)

    def test_doctor_reports_the_environment(self):
        proc = self.run_cli("doctor")
        self.assertEqual(proc.returncode, 0, proc.stdout)
        for label in ["library root:", "python3:", "node:", "index builder:"]:
            self.assertIn(label, proc.stdout)


if __name__ == "__main__":
    unittest.main()
