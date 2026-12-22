"""Valida o HTML publicado na raiz do projeto sem depender de bibliotecas externas."""
import json
import re
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit
from xml.etree import ElementTree

base = 'https://dionesiaguarino.com.br/'
urls = [e.text for e in ElementTree.parse('sitemap.xml').iterfind('.//{*}loc')]
assert len(set(urls)) == len(urls) == 6
assert 'Sitemap: '+base+'sitemap.xml' in Path('robots.txt').read_text()


class Page(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.tags = []
        self.feed(html)

    def handle_starttag(self, tag, attrs):
        self.tags.append((tag, dict(attrs)))


for url in urls:
    assert url.startswith(base) and not any(p in url for p in ['minha-agenda', 'caixa', '?', '#'])
    html = Path(url[len(base):] or 'index.html').read_text()
    page = Page(html)
    for tag in ['title', 'h1']:
        assert sum(t == tag for t, a in page.tags) == 1, (url, tag)
    assert [a['href'] for t,a in page.tags if a.get('rel')=='canonical'] == [url]
    meta = {a.get('property') or a.get('name'):a.get('content') for t,a in page.tags if t=='meta'}
    assert meta['og:url']==url and meta['description'] and meta['og:title']
    assert Path(meta['og:image'].removeprefix(base)).is_file()
    for t,a in page.tags:
        if t == 'img':
            assert 'alt' in a
        ref = a.get('href') or a.get('src')
        if not ref:
            continue
        link = urlsplit(urljoin(url,ref))
        if link.hostname != urlsplit(base).hostname:
            continue
        file = Path(link.path.lstrip('/') or 'index.html')
        assert file.is_file(), (url,ref)
        if link.fragment:
            assert 'id="'+link.fragment+'"' in file.read_text(), (url,ref)
    if url == base:
        schema = json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>',html,re.S)[1])
        assert schema['url']==base and schema['@type']=='NailSalon' and schema['address']['postalCode']=='72320-540'
    print(url, 'OK')
