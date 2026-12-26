"""Offline checks for Prove It's explicit static container asset contract."""
import json
from pathlib import Path, PurePosixPath
import re
import shlex
import unittest

ROOT = Path(__file__).resolve().parents[1]
WEB = "/usr/share/nginx/html/"


class DockerContract(unittest.TestCase):
    def test_container_entrypoint_and_port(self):
        docker = (ROOT / "Dockerfile").read_text(encoding="utf-8")
        config = (ROOT / "default.conf").read_text(encoding="utf-8")
        self.assertIn("COPY default.conf /etc/nginx/conf.d/default.conf", docker)
        self.assertIn("EXPOSE 7860", docker)
        self.assertIn('CMD ["nginx", "-g", "daemon off;"]', docker)
        self.assertRegex(config, r"\blisten\s+7860;")
        self.assertIn("root /usr/share/nginx/html;", config)

    def test_only_explicit_existing_public_assets_are_copied(self):
        manifest = json.loads((ROOT / "MANIFEST.json").read_text(encoding="utf-8"))
        expected = {row["file"] for row in manifest["deployed"]}
        expected.update({"style.css", "szl-space-hologram.css", "szl-space-hologram.js"})
        actual = set()
        for line in (ROOT / "Dockerfile").read_text(encoding="utf-8").splitlines():
            if not line.startswith("COPY "):
                continue
            _, *sources, dest = shlex.split(line)
            if dest == "/etc/nginx/conf.d/default.conf":
                self.assertEqual(sources, ["default.conf"])
                continue
            if dest == "/docker-entrypoint.d/40-szl-build-info.sh":
                # Runtime identity writer (szl.build-info/v1); not a public asset.
                self.assertEqual(sources, ["40-szl-build-info.sh"])
                self.assertTrue((ROOT / "40-szl-build-info.sh").is_file())
                continue
            self.assertIn(dest, (WEB, WEB + "fixtures/"))
            for source in sources:
                self.assertIn(source, expected)
                self.assertTrue((ROOT / source).is_file(), source)
                self.assertEqual(dest + PurePosixPath(source).name, WEB + source)
                actual.add(source)
        self.assertEqual(actual, expected)
        sw = (ROOT / "sw.js").read_text(encoding="utf-8")
        block = re.search(r"var ASSETS = \[(.*?)\];", sw, re.S)
        self.assertIsNotNone(block)
        cached = set(re.findall(r'"\./([^"]*)"', block.group(1))) - {""}
        self.assertTrue(cached <= actual, cached - actual)


if __name__ == "__main__":
    unittest.main()
