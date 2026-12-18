"""Static portfolio regression tests."""
from html.parser import HTMLParser
from pathlib import Path
import unittest
ROOT=Path(__file__).resolve().parents[1]
class Page(HTMLParser):
    def __init__(self,name):
        super().__init__();self.tags=[];self.feed((ROOT/name).read_text())
    def handle_starttag(self,tag,attrs): self.tags.append((tag,dict(attrs)))
class PreviewTests(unittest.TestCase):
    def test_home_has_no_external_scripts_or_frames(self):
        tags=Page('index.html').tags
        self.assertFalse(any(t=='iframe' or (t=='script' and a.get('src','').startswith('http')) for t,a in tags))
        self.assertTrue(all('defer' in a for t,a in tags if t=='script'))
    def test_preview_has_no_runtime(self):
        self.assertFalse(any(t in ('iframe','script','canvas') for t,a in Page('portfolio-preview.html').tags))
    def test_project3_preview(self):
        self.assertEqual(len([a for t,a in Page('project3.html').tags if t=='iframe' and a.get('src')=='portfolio-preview.html' and a.get('loading')=='lazy']),1)
    def test_old_projects_and_original_experience_preserved(self):
        links={a.get('href') for t,a in Page('index.html').tags if t=='a'}
        for i in range(1,7): self.assertIn(f'project{i}.html',links)
        self.assertIn('original-experience.html',links)
    def test_eight_projects_and_no_eager_images(self):
        tags=Page('index.html').tags
        self.assertEqual(len([a for t,a in tags if t=='a' and 'project-card' in a.get('class','')]),8)
        self.assertTrue(all(a.get('loading')=='lazy' for t,a in tags if t=='img'))
    def test_cad_assets_present(self):
        for name in ['assets/strain-gauge.webp']:
            self.assertTrue((ROOT/name).is_file())
if __name__=='__main__':unittest.main()
