# yusuf-muibi.github.io

Source of my portfolio, [yusuf-muibi.github.io](https://yusuf-muibi.github.io).

One content file is turned into a static page and a small JSON API by a Python script. There is no framework and no tracking.

```
src/content.json   everything the site says
src/page.html      Jinja template
build.py           writes index.html and api/*.json
tests/             checks links, data and that the output is up to date
```

## Change something

```bash
pip install -r requirements.txt
python build.py
pytest
python -m http.server 8000
```

## Use the API

```bash
curl https://yusuf-muibi.github.io/api/projects.json
```

Routes: `profile`, `projects`, `delivery`, `roadmap`, `contact`.

Code is under the MIT license. The Spline Sans fonts are under the SIL Open Font License, see `assets/FONT_LICENSE.txt`.
