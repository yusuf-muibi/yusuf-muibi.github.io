import json
import re
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).parent.parent
sys.path.insert(0, str(ROOT))
from build import SECTIONS, load, render  # noqa: E402

FILES = render(load())


@pytest.mark.parametrize("path", FILES)
def test_committed_output_matches_the_source(path):
    assert (ROOT / path).read_text(encoding="utf-8") == FILES[path], "run python build.py"


def test_every_section_is_served_as_json():
    for name in SECTIONS:
        assert json.loads(FILES[f"api/{name}.json"]) == load()[name]


@pytest.mark.parametrize("name", ["index.html", "portfolio.html"])
def test_internal_links_point_at_something(name):
    page = FILES[name]
    ids = set(re.findall(r'id="([^"]+)"', page))
    for target in re.findall(r'href="#([^"]+)"', page):
        assert target in ids


@pytest.mark.parametrize("name", ["index.html", "portfolio.html"])
def test_local_files_exist(name):
    for path in re.findall(r'(?:href|src)="((?:assets/|api/|portfolio)[^"]+)"', FILES[name]):
        file, _, place = path.partition("#")
        assert (ROOT / file).exists(), path
        assert not place or f'id="{place}"' in FILES[file], path


def test_each_request_trace_ends_in_success():
    for project in load()["projects"]:
        assert "ok" in project["trace"][-1]


def test_every_refusal_says_what_was_tested_and_has_a_reply():
    for project in load()["projects"]:
        for step in project["trace"]:
            if "fail" in step:
                assert step["test"] and step["reply"]


@pytest.mark.parametrize("name", ["index.html", "portfolio.html"])
def test_the_page_carries_the_same_facts_as_the_api(name):
    embedded = re.search(r'<script type="application/json" id="data">(.*?)</script>', FILES[name], re.S)[1]
    assert json.loads(embedded) == {name: load()[name] for name in SECTIONS}


@pytest.mark.parametrize("name", ["index.html", "portfolio.html"])
def test_ids_are_unique(name):
    ids = re.findall(r'\sid="([^"]+)"', FILES[name])
    assert len(ids) == len(set(ids))


def test_the_portfolio_reads_without_scripts():
    for project in load()["projects"]:
        assert f'id="{project["id"]}"' in FILES["portfolio.html"]
        assert project["repo"] in FILES["portfolio.html"]


def test_repos_with_nothing_in_them_are_not_linked():
    for service in load()["roadmap"]:
        linked = f'href="{service["repo"]}"' in FILES["portfolio.html"]
        assert linked == (service["status"] != "planned")


@pytest.mark.parametrize("name", ["index.html", "portfolio.html"])
def test_nothing_loads_from_another_site(name):
    # The privacy text promises this: fonts, styles and scripts are all our own.
    assert not re.findall(r'<(?:link|script|img)[^>]+(?:href|src)="(?:https?:)?//', FILES[name])
