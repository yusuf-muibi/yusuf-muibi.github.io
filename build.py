"""Build the site: one content file in, a static page and a JSON API out.

Usage: python build.py
"""
import json
from pathlib import Path

from jinja2 import Environment, FileSystemLoader, StrictUndefined

ROOT = Path(__file__).parent
SECTIONS = ("profile", "projects", "experiments", "delivery", "roadmap", "contact")


def load():
    return json.loads((ROOT / "src/content.json").read_text(encoding="utf-8"))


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
    files["index.html"] = env.get_template("page.html").render(
        **content, sections=SECTIONS, sample=files["api/contact.json"]
    ) + "\n"
    return files


def main():
    for path, text in render(load()).items():
        target = ROOT / path
        target.parent.mkdir(exist_ok=True)
        target.write_text(text, encoding="utf-8")
        print("wrote", path)


if __name__ == "__main__":
    main()
