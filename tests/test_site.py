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


def test_the_command_line_carries_the_same_facts_as_the_api():
    embedded = re.search(r'<script type="application/json" id="data">(.*?)</script>', FILES["index.html"], re.S)[1]
    assert json.loads(embedded) == {name: load()[name] for name in SECTIONS}
