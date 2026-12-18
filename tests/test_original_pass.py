"""Static checks for preserving the original portfolio experience."""
from pathlib import Path
import unittest
from html.parser import HTMLParser
ROOT = Path(__file__).resolve().parents[1]
class Page(HTMLParser):
    def __init__(self, name):
        super().__init__(); self.tags=[]; self.feed((ROOT/name).read_text())
    def handle_starttag(self, tag, attrs):
        self.tags.append((tag,dict(attrs)))
class OriginalTests(unittest.TestCase):
    def test_original_sections(self):
        tags=Page('index.html').tags
        ids={a.get('id') for t,a in tags}
        self.assertTrue({'solar-system','crawl','stage','plane','titlecontent','projects','timeline','skills','contact','side-nav'} <= ids)
        self.assertEqual(len([a for t,a in tags if t=='div' and 'project-card' in a.get('class','')]),6)
    def test_no_eager_altium_or_matter(self):
        for name in ('index.html','project6.html'):
            sources=[a.get('src','') for t,a in Page(name).tags if t=='script']
            self.assertFalse(any('altium.com' in s or 'matter-js' in s for s in sources))
    def test_preview_and_webgl_container(self):
        tags=Page('index.html').tags
        self.assertTrue(any(t=='img' and a.get('src')=='assets/strain-gauge.webp' and a.get('loading')=='lazy' for t,a in tags))
        self.assertTrue((ROOT/'assets/strain-gauge.webp').exists())
        scene=(ROOT/'app.js').read_text()
        self.assertNotIn('skyboxContainer.appendChild',scene)
        self.assertIn('order.splice(0, 2)',scene)
        self.assertIn('cancelAnimationFrame(frameId)',scene)
    def test_single_resize_listener(self):
        self.assertEqual((ROOT/'skills.js').read_text().count('window.addEventListener("resize"'),1)
        self.assertEqual((ROOT/'app.js').read_text().count('window.addEventListener("resize"'),1)
if __name__=='__main__': unittest.main()
