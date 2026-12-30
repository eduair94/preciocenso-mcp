"""Builds preciocenso-chatgpt-plugin.zip for platform.openai.com/plugins. The skill and the license come from the repository.

Usage: python integrations/chatgpt-plugin/build.py [--demo-url URL] [--out PATH]
"""
import argparse
import json
import pathlib
import zipfile

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent.parent
SKILL = ROOT / "skills" / "mercado-libre-prices"

parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
parser.add_argument("--demo-url", help="the recording that the review asks for")
parser.add_argument("--out", default=str(ROOT / "preciocenso-chatgpt-plugin.zip"))
options = parser.parse_args()

manifest = json.loads((HERE / "plugin.json").read_text(encoding="utf-8"))
face = manifest["extensions"]["com.openai"]["interface"]
assert len(face["displayName"]) <= 30 and len(face["shortDescription"]) <= 30
assert all(len(prompt) <= 128 for prompt in face["defaultPrompt"])
review = manifest["extensions"]["com.openai"]["review"]
if options.demo_url:
    review["demo_recording_url"] = options.demo_url
else:
    del review["demo_recording_url"]

with zipfile.ZipFile(options.out, "w", zipfile.ZIP_DEFLATED) as archive:
    archive.writestr("plugin.json", json.dumps(manifest, ensure_ascii=False, indent=2))
    archive.write(HERE / "mcp.json", "mcp.json")
    archive.write(HERE / "assets" / "icon.png", "assets/icon.png")
    archive.write(ROOT / "LICENSE", "LICENSE")
    for name in ("SKILL.md", "references/api.md"):
        archive.write(SKILL / name, "skills/mercado-libre-prices/" + name)
print(options.out)
