# yusuf-muibi.github.io

Source of my portfolio, [yusuf-muibi.github.io](https://yusuf-muibi.github.io).

One content file is turned into a static page and a small JSON API by a Python script. There is no framework and no tracking. The roadmap asks the public GitHub API when each repo was last pushed.

```
src/content.json   everything the site says
src/page.html      Jinja template
assets/site.js     start up sequence, console and request runs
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

## About the motion

The pauses are staged, the numbers are not: status codes, byte counts and timings are measured in the visitor's browser. The page is complete without JavaScript, any key skips the start up, and nothing moves for people who ask for reduced motion.

## Use the API

```bash
curl https://yusuf-muibi.github.io/api/projects.json
```

Routes: `profile`, `projects`, `experiments`, `delivery`, `roadmap`, `contact`.

Code is under the MIT license. The Courier Prime font is under the SIL Open Font License, see `assets/FONT_LICENSE.txt`.
