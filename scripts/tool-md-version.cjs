// Updater for commit-and-tag-version (listed in .versionrc bumpFiles).
// Reads and replaces the quoted `version:` line in tool.md's front matter.
// Nothing else in the file changes, line endings included.
// CommonJS because the package is "type": "module" and the release tool
// loads updaters with require.

const FRONT = /^---\r?\n([\s\S]*?)\r?\n---/;
const LINE = /^version:[ \t]*"([^"\r\n]*)"/m;

function locate(contents) {
  const front = FRONT.exec(contents);
  if (front) {
    const start = front.index + (front[0][3] === "\r" ? 5 : 4);
    const line = LINE.exec(front[1]);
    if (line) return { start: start + line.index, text: line[0], value: line[1] };
  }
  throw new Error("tool.md front matter has no version line");
}

function readVersion(contents) {
  return locate(contents).value;
}

function writeVersion(contents, version) {
  const at = locate(contents);
  return (
    contents.slice(0, at.start) +
    `version: "${version}"` +
    contents.slice(at.start + at.text.length)
  );
}

module.exports = { readVersion, writeVersion };
