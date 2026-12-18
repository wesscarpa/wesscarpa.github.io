"""Static regression tests; run from any directory with Python 3."""
from html.parser import HTMLParser
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]

class Page(HTMLParser):
    def __init__(self, filename):
        super().__init__()
        self.tags = []
        self.feed((ROOT / filename).read_text(encoding="utf-8"))

    def handle_starttag(self, tag, attrs):
        self.tags.append((tag, dict(attrs)))

class PreviewTests(unittest.TestCase):
    def test_both_pages_embed_only_the_lightweight_preview(self):
        for name in ("index.html", "project3.html"):
            with self.subTest(name=name):
                frames = [attrs for tag, attrs in Page(name).tags if tag == "iframe"]
                self.assertFalse(any(f.get("src") == "index.html" for f in frames))
                matches = [f for f in frames if f.get("src") == "portfolio-preview.html"]
                self.assertEqual(len(matches), 1)
                self.assertTrue(matches[0]["title"])
                self.assertEqual(matches[0]["loading"], "lazy")

    def test_preview_has_no_recursive_frames_or_runtime_scripts(self):
        self.assertFalse(any(tag in ("iframe", "script", "canvas")
                             for tag, _ in Page("portfolio-preview.html").tags))

    def test_navigation_preserved(self):
        self.assertTrue(any(tag == "div" and "project3.html" in attrs.get("onclick", "")
                            for tag, attrs in Page("index.html").tags))
        self.assertTrue(any(tag == "a" and attrs.get("href") == "index.html"
                            for tag, attrs in Page("project3.html").tags))

if __name__ == "__main__":
    unittest.main()
