// github edit  : https://github.com/stopsopa/xx/edit/main/templates/xx.ts

// in order to run any xx command with custom export env var:
// (shopt -s expand_aliases; export ENVFILE=.env.ci; xx "docker up")

// 🚀 -
// ✅ -
// ⚙️  -
// 🗑️  -
// 🛑 -
// to call other xx commands from inside any xx command use:
//    shopt -s expand_aliases && source ~/.bashrc
// after that just do:
//   xx <command_name>
const S = "\\";
const GRAY = "\x1b[38;5;244m",
  BLACK = "\x1b[30m",
  RED = "\x1b[31m",
  GREEN = "\x1b[32m",
  YELLOW = "\x1b[33m",
  BLUE = "\x1b[34m",
  MAGENTA = "\x1b[35m",
  CYAN = "\x1b[36m",
  WHITE = "\x1b[37m",
  BOLD = "\x1b[1m",
  REVERSE = "\x1b[7m",
  RESET = "\x1b[0m";

const enter = `printf '\n${GREEN}Press Enter to continue (any other key exits)...${RESET}\n';old=$(stty -g);stty -icanon -echo
IFS= read -r -n1 k 2>/dev/null||IFS= read -r k;stty "$old"
[ -n "$k" ]&&exit 0;`;

const esc = `printf '\n${GREEN}Press any key to continue (Esc to exit)...${RESET}\n';old=$(stty -g);stty -icanon -echo
IFS= read -r -n1 k 2>/dev/null||IFS= read -r k;stty "$old"
[ "$k" = "$(printf '\\033')" ]&&exit 0;`;

type Command = {
  // required. Shell script, written to xx_generated.sh and executed with /bin/bash
  command: string;
  // default: name of the command. Shown under the menu for the selected row
  description?: string;
  // default: false = run straight away
  // true = ask "Run command?" first (XX_CONFIRM=false skips the question)
  confirm?: boolean;
  // default: false = executed with /bin/bash as a separate process
  // true = sourced in the current shell (cd, export, source venv/bin/activate stay after it ends)
  source?: boolean;
  // default: 0. Lower goes first: negative = top, positive = bottom
  // commands with the same order stay in the order of this file
  order?: number;
};

type Commands = Record<string, Command>;

type Ctx = {
  // arguments given after the name of the command: xx <name> [args]
  args: string[];
  // directory xx was called in. The script of the command is executed there,
  // also when this file lives somewhere else (xx --config <path>, XX_CONFIG)
  cwd: string;
  // absolute path of this file
  configPath: string;
  // absolute path of the directory of this file, to reach files living next to it:
  //   command: `/bin/bash "${ctx.configDir}/xx/tool.sh" "\${@}"`
  configDir: string;
};


// port of the local server (server.ts reads PORT, the same default there)
const PORT = process.env.PORT || "7712";

export default (setup: Commands, ctx: Ctx): Commands => {
  return {
    help: {
      command: `
set -e
export NODE_OPTIONS=""

cat <<EEE

  🐙 GitHub: $(git ls-remote --get-url origin | awk '{\$1=\$1};1' | tr -d '\\n' | sed -E 's/git@github\\.com:([^/]+)\\/(.+)\\.git/https:\\/\\/github.com\\/\\1\\/\\2/g')
  📄 Demo:   https://stopsopa.github.io/link-popup/

  xx dev         http://localhost:${PORT}/   node --watch server.ts + transpile of the skill in watch mode
  xx server      http://localhost:${PORT}/   node server.ts
  xx transpile   skills/link-popup/link-popup.ts -> link-popup.js + link-popup.d.ts (committed)
  xx type        typecheck server.ts and the skill

  the skill:     skills/link-popup/  SKILL.md + link-popup.ts (source of truth) + generated .js .d.ts
                 the demo page (index.html) loads skills/link-popup/link-popup.js
  release:       push to main -> .github/workflows/pages.yml -> GitHub Pages

EEE

      `,
      description: "Status of all things",
      source: false,
      confirm: false,
    },
    [`dev`]: {
      command: `
set -e
export NODE_OPTIONS=""
cd "${ctx.configDir}"

# once up front, so the page has link-popup.js from the first request
./node_modules/.bin/tsc -p tsconfig.skill.json

# then again on every change of link-popup.ts
./node_modules/.bin/tsc -p tsconfig.skill.json --watch --preserveWatchOutput &
WATCH_PID="\${!}"
trap 'kill -TERM "\${WATCH_PID}" 2> /dev/null; wait "\${WATCH_PID}" 2> /dev/null' EXIT

PORT="${PORT}" node --watch server.ts
`,
      description: `local server on port ${PORT}, restarted on change of server.ts, + xx transpile in watch mode`,
    },
    [`server`]: {
      command: `
set -e
export NODE_OPTIONS=""
cd "${ctx.configDir}"

./node_modules/.bin/tsc -p tsconfig.skill.json

PORT="${PORT}" node server.ts
`,
      description: `xx transpile + local server on port ${PORT} (no watch)`,
    },
    [`transpile`]: {
      command: `
set -e
export NODE_OPTIONS=""
cd "${ctx.configDir}"

# skills/link-popup/link-popup.ts -> link-popup.js + link-popup.d.ts next to it, commit both
./node_modules/.bin/tsc -p tsconfig.skill.json "\${@}"

ls -la skills/link-popup/
`,
      description: `skills/link-popup/link-popup.ts -> .js + .d.ts next to it (tsconfig.skill.json)  (extra arguments go to tsc, e.g. --watch)`,
    },
    [`type`]: {
      command: `
set -e
export NODE_OPTIONS=""
cd "${ctx.configDir}"

# node code (server.ts)
./node_modules/.bin/tsc -p tsconfig.json
# browser code (the skill)
./node_modules/.bin/tsc -p tsconfig.skill.json --noEmit

cat <<EEE

  ${GREEN}🎉 All valid!${RESET}

EEE
`,
      description: `typecheck server.ts (tsconfig.json) and the skill (tsconfig.skill.json)`,
    },
    ...setup,
  };
};
