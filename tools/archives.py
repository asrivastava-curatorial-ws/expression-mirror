from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
version = (root/'VERSION').read_text().strip()
dist = root/'dist'
dist.mkdir(exist_ok=True)
def archive(name, entries):
    with ZipFile(dist/f'ExpressionMirror-{version}-{name}.zip','w',ZIP_DEFLATED) as out:
        for source, path in sorted(entries):
            out.write(source,path)
    with ZipFile(out.filename) as check:
        assert check.testzip() is None
web = root/'web'
browser = [(p, p.relative_to(web)) for p in web.rglob('*') if p.is_file()]
browser.extend([(root/'LICENSE',Path('LICENSE')), (root/'BROWSER.txt',Path('START-HERE.txt'))])
archive('offline-browser',browser)
exclude={'build','dist','.git','__pycache__'}
archive('source',[(p,Path('ExpressionMirror')/p.relative_to(root)) for p in root.rglob('*')
                  if p.is_file() and not exclude.intersection(p.relative_to(root).parts)])
