import { VERSION, keepOffline, lockPage } from "./shell.ts";

lockPage();
keepOffline("./");
const version = document.getElementById("version");
if (version) version.textContent = `Game Hub ${VERSION}`;
