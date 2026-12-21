# yusuf-muibi.github.io

Source of my portfolio, [yusuf-muibi.github.io](https://yusuf-muibi.github.io).

It looks like a boring command line. Visitors can attack a copy of my budgeting API, hunt three bugs I really shipped, train a small neural network in the tab and confuse a medicine reminder. There are 12 hidden trophies. Recruiters in a hurry can use the [plain version](https://yusuf-muibi.github.io/plain.html).

One content file is turned into both pages and a small JSON API by a Python script. There is no framework and no tracking. The visitor log on the right runs only in the page and sends nothing.

```
src/content.json   everything the site says
src/index.html     the command line
src/plain.html     the plain version
assets/term.js     commands, games and the visitor log
assets/sim.js      the rules behind the games, with no page code
assets/site.js     request runs on the plain version
build.py           writes both pages and api/*.json
tests/             checks links, data, output and the game rules
```

## Change something

```bash
pip install -r requirements.txt
python build.py
pytest
node --test tests/sim.test.js
python -m http.server 8000
```

## What is real and what is staged

* The budget and dose rules are ports of the Python in [penvia-backend](https://github.com/yusuf-muibi/penvia-backend) and [nurse-etr-agent](https://github.com/yusuf-muibi/nurse-etr-agent). They run in the browser, so no server is attacked.
* The neural network is really trained in the tab, on invented wages.
* `curl` and `git log` make real requests.
* The pauses are staged. Any key skips them, Escape stops a command, and nothing moves for people who ask for reduced motion.
* `top` is made up.

## Use the API

```bash
curl https://yusuf-muibi.github.io/api/projects.json
```

Routes: `profile`, `projects`, `experiments`, `delivery`, `roadmap`, `contact`.

Code is under the MIT license. The Courier Prime font is under the SIL Open Font License, see `assets/FONT_LICENSE.txt`.
