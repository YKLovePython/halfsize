import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  DEFAULT_EXTENSIONS,
  installMenu,
  menuCommand,
  menuInstalled,
  uninstallMenu,
} from "../src/winmenu.mjs";

const BASE = "HKCU\\Software\\Classes\\SystemFileAssociations";

function reg(args) {
  return spawnSync("reg.exe", args, { encoding: "utf8", windowsHide: true });
}

test("the menu command keeps the file path intact and closes visibly", () => {
  const command = menuCommand(["--to", "20mb"]);
  assert.match(command, /"%1"/);
  assert.match(command, /--to 20mb/);
  assert.match(command, /--pause$/);
  assert.match(command, /halfsize/i);
});

test("quality mode is offered as its own menu entry", () => {
  assert.match(menuCommand(["--crf", "23"]), /--crf 23 --pause$/);
});

test("the default menu covers the formats people actually drag in", () => {
  for (const extension of [".mp4", ".mov", ".mkv", ".webm"]) {
    assert.ok(DEFAULT_EXTENSIONS.includes(extension), `${extension} should be in the default menu`);
  }
});

test("non-Windows platforms get a clear error, not a stray registry write", () => {
  if (process.platform === "win32") return;
  assert.throws(() => installMenu(), /Windows-only/);
  assert.throws(() => uninstallMenu(), /Windows-only/);
});

test("Windows: install, inspect, and remove the per-user menu", (t) => {
  if (process.platform !== "win32") {
    t.skip("registry integration is Windows-only");
    return;
  }

  const extension = ".halfsizetest";
  const root = `${BASE}\\${extension}\\shell\\halfsize`;
  try {
    const installed = installMenu({ extensions: [extension], chinese: true });
    assert.deepEqual(installed.extensions, [extension]);
    assert.equal(installed.items, 4);

    assert.equal(reg(["query", root, "/ve"]).status, 0, "parent menu key should exist");
    assert.equal(reg(["query", `${root}\\shell\\20mb\\command`, "/ve"]).status, 0);
    const command = reg(["query", `${root}\\shell\\20mb\\command`, "/ve"]);
    assert.match(command.stdout, /--to 20mb --pause/);
    assert.match(command.stdout, /"%1"/);

    // Running it twice must update the same keys, not stack duplicates or fail.
    installMenu({ extensions: [extension], chinese: false });
    assert.equal(menuInstalled({ extensions: [extension] }), true);

    const removed = uninstallMenu({ extensions: [extension] });
    assert.equal(removed.removed, 1);
    assert.equal(menuInstalled({ extensions: [extension] }), false);
  } finally {
    // A failed assertion should not leave a test verb in the user's registry.
    reg(["delete", root, "/f"]);
  }
});
