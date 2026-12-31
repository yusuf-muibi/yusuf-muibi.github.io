"""Build the site: one content file in, a landing page, a portfolio page and a JSON API out.

Usage: python build.py
"""
import json
from pathlib import Path

from jinja2 import Environment, FileSystemLoader, StrictUndefined
from markupsafe import Markup

ROOT = Path(__file__).parent
SECTIONS = ("profile", "projects", "experiments", "delivery", "roadmap", "contact")


# The order visitors meet the projects in. A project that is not listed goes to the end.
LEAD = ["nurse_etr", "penvia", "left_the_group", "country_currency"]


def load():
    content = json.loads((ROOT / "src/content.json").read_text(encoding="utf-8"))
    content["projects"].sort(key=lambda p: LEAD.index(p["id"]) if p["id"] in LEAD else len(LEAD))
    return content


def render(content):
    """Return every generated file as {relative path: text}."""
    env = Environment(
        loader=FileSystemLoader(ROOT / "src"),
        autoescape=True,
        undefined=StrictUndefined,
        trim_blocks=True,
        lstrip_blocks=True,
    )
    env.filters["readable_json"] = lambda value: json.dumps(value, ensure_ascii=False)
    files = {
        f"api/{name}.json": json.dumps(content[name], indent=2, ensure_ascii=False) + "\n"
        for name in SECTIONS
    }
    # "<" is escaped so that no text can close the script element that carries the data.
    data = json.dumps({name: content[name] for name in SECTIONS}, ensure_ascii=False).replace("<", "\\u003c")
    for template in ("index.html", "portfolio.html"):
        files[template] = env.get_template(template).render(
            **content, data=Markup(data)
        ) + "\n"
    return files


def main():
    for path, text in render(load()).items():
        target = ROOT / path
        target.parent.mkdir(exist_ok=True)
        target.write_text(text, encoding="utf-8", newline="\n")
        print("wrote", path)


if __name__ == "__main__":
    main()
