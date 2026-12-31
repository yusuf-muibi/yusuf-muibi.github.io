# yusuf-muibi.github.io

Source of my portfolio, [yusuf-muibi.github.io](https://yusuf-muibi.github.io).

The first page answers questions about my work from the facts on the site and lights up the ones it used on a map. No AI model is running. Below that, requests move through three of my projects and a small neural network trains in the tab. The [portfolio](https://yusuf-muibi.github.io/portfolio.html) has the full story, with a bad request to try on every project.

A small terminal waits at the side on both pages. It can read everything here: query the site with SQL, POST to a copy of my budgeting API with curl, hunt three bugs I really shipped, or confuse a medicine reminder. There are 12 hidden trophies.

One content file is turned into both pages and a small JSON API by a Python script. There is no framework and no tracking. The visitor log runs only in the page and sends nothing.

```
src/content.json    everything the site says
src/index.html      the first page
src/portfolio.html  the portfolio
src/_parts.html     what both pages share: ask box, network, terminal
assets/page.js      map, ask box, request lines, network and the terminal prompt
assets/facts.js     turns the content into facts and answers questions from them
assets/term.js      terminal commands and games, loaded when first used
assets/query.js     the terminal's SQL and its copy of the budgeting API
assets/sim.js       the rules behind the games and the network, with no page code
build.py            writes both pages and api/*.json
tests/              checks links, data, output, answers, queries and the game rules
```

## Change something

```bash
pip install -r requirements.txt
python build.py
pytest
node --test tests/*.test.js
python -m http.server 8000
```

## What is real and what is staged

* The budget and dose rules are ports of the Python in [penvia-backend](https://github.com/yusuf-muibi/penvia-backend) and [nurse-etr-agent](https://github.com/yusuf-muibi/nurse-etr-agent). They run in the browser, so no server is attacked.
* The neural network is really trained in the tab. The wages it learns from are invented, so they have no currency.
* The request lines on the first page are a simulation of the real steps.
* `curl` on the `api/*.json` files and `git log` make real requests. `curl` on `/api/v1` is simulated in the browser.
* The pauses are staged. Any key skips them, Escape goes back to the start, and nothing moves for people who ask for reduced motion.
* `top` is made up.

## Use the API

```bash
curl https://yusuf-muibi.github.io/api/projects.json
```

Routes: `profile`, `projects`, `experiments`, `delivery`, `roadmap`, `contact`.

Code is under the MIT license. The Funnel Display and Funnel Sans fonts are under the SIL Open Font License, see `assets/FONT_LICENSE.txt`.
