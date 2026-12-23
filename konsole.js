// Konsole running Fedora's default bash, modelled line by line on a real session.
import { readFiles } from './virtual-files.js';

const TERMINAL_ICON = 'assets/breeze/utilities-terminal.png';
const USER = 'plasma';
const HOST = 'fedora';
const HOME = '/home/plasma';
const KERNEL = '7.2.15-300.fc45.x86_64';
const KERNEL_BUILD = '#1 SMP PREEMPT_DYNAMIC Thu Dec 10 16:42:07 UTC 2026';
const BOOTED = Date.now();

const HOME_DIRS = ['Desktop', 'Documents', 'Downloads', 'Music', 'Pictures', 'Public', 'Templates', 'Videos'];
const HIDDEN = ['.bash_history', '.bash_logout', '.bash_profile', '.bashrc', '.cache', '.config', '.local', '.mozilla'];
const STATIC_FILES = {
  '/etc/os-release': 'NAME="Fedora Linux"\nVERSION="45 (KDE Plasma Desktop Edition)"\nRELEASE_TYPE=stable\nID=fedora\nVERSION_ID=45\nVERSION_CODENAME=""\nPRETTY_NAME="Fedora Linux 45 (KDE Plasma Desktop Edition)"\nANSI_COLOR="0;38;2;60;110;180"\nLOGO=fedora-logo-icon\nCPE_NAME="cpe:/o:fedoraproject:fedora:45"\nDEFAULT_HOSTNAME="fedora"\nHOME_URL="https://fedoraproject.org/"\nDOCUMENTATION_URL="https://docs.fedoraproject.org/en-US/fedora/f45/"\nSUPPORT_URL="https://ask.fedoraproject.org/"\nBUG_REPORT_URL="https://bugzilla.redhat.com/"\nREDHAT_BUGZILLA_PRODUCT="Fedora"\nREDHAT_BUGZILLA_PRODUCT_VERSION=45\nREDHAT_SUPPORT_PRODUCT="Fedora"\nREDHAT_SUPPORT_PRODUCT_VERSION=45\nVARIANT="KDE Plasma Desktop Edition"\nVARIANT_ID=kde',
  '/etc/fedora-release': 'Fedora release 45 (Forty Five)',
  '/etc/hostname': HOST,
  '/home/plasma/.bashrc': '# .bashrc\n\n# Source global definitions\nif [ -f /etc/bashrc ]; then\n    . /etc/bashrc\nfi\n\n# User specific environment\nif ! [[ "$PATH" =~ "$HOME/.local/bin:$HOME/bin:" ]]; then\n    PATH="$HOME/.local/bin:$HOME/bin:$PATH"\nfi\nexport PATH\n\nunset rc'
};
const DIRS = new Set(['/', '/etc', '/home', '/root', '/tmp', '/usr', '/var', '/boot', '/dev', '/proc', '/opt', '/srv', '/mnt', '/media', HOME, ...HOME_DIRS.map(d => HOME + '/' + d), HOME + '/.cache', HOME + '/.config', HOME + '/.local', HOME + '/.mozilla']);
const ROOT_LISTING = { '/': ['afs', 'bin', 'boot', 'dev', 'etc', 'home', 'lib', 'lib64', 'media', 'mnt', 'opt', 'proc', 'root', 'run', 'sbin', 'srv', 'sys', 'tmp', 'usr', 'var'], '/home': [USER] };
const LINKS = new Set(['bin', 'lib', 'lib64', 'sbin']);
const APPS = { discover: 'discover', 'plasma-discover': 'discover', dolphin: 'dolphin', firefox: 'browser', kwrite: 'kwrite', kolourpaint: 'kolourpaint', kcalc: 'kcalc', kmines: 'kmines', gwenview: 'gwenview', systemsettings: 'settings', 'plasma-systemmonitor': 'system-monitor', neochat: 'messenger', konsole: 'konsole' };
const BUILTINS = ['cd', 'clear', 'echo', 'exit', 'help', 'history', 'logout', 'pwd', 'type'];
const PROGRAMS = ['cat', 'date', 'dnf', 'hostname', 'id', 'kdialog', 'ls', 'notify-send', 'poweroff', 'reboot', 'su', 'sudo', 'uname', 'uptime', 'whoami', ...Object.keys(APPS)];

function normalize(path, cwd) {
  if (path === '~' || path.startsWith('~/')) path = HOME + path.slice(1);
  const parts = (path.startsWith('/') ? path : cwd + '/' + path).split('/');
  const out = [];
  for (const part of parts) { if (part === '..') out.pop(); else if (part && part !== '.') out.push(part); }
  return '/' + out.join('/');
}

export const konsoleApp = {
  title: '~ : bash — Konsole', icon: TERMINAL_ICON,
  render: () => '<section class="konsole-app">'
    + '<div class="konsole-toolbar"><span class="konsole-toolbar-spacer"></span><button type="button" data-konsole="copy" title="Copy (Ctrl+Shift+C)"><i class="konsole-i konsole-i-copy"></i>Copy</button><button type="button" data-konsole="paste" title="Paste (Ctrl+Shift+V)"><i class="konsole-i konsole-i-paste"></i>Paste</button><button type="button" data-konsole="find" title="Find (Ctrl+Shift+F)"><i class="konsole-i konsole-i-find"></i>Find</button></div>'
    + '<div class="terminal-screen" data-screen><div class="terminal-output" aria-live="polite"></div><label class="terminal-input-row"><span class="terminal-prompt"></span><input class="terminal-input" aria-label="Terminal input" autocomplete="off" autocapitalize="off" spellcheck="false"></label></div>'
    + '<form class="konsole-search" data-search hidden><input type="search" placeholder="Find" aria-label="Find"><button type="button" data-search-prev title="Previous match"><i class="konsole-i konsole-i-up"></i></button><button type="button" data-search-next title="Next match"><i class="konsole-i konsole-i-down"></i></button><span data-search-count></span><button type="button" data-search-close title="Close search bar"><i class="konsole-i konsole-i-close"></i></button></form>'
    + '</section>',
  mount: (element, api = {}) => {
    const screen = element.querySelector('[data-screen]');
    const output = element.querySelector('.terminal-output');
    const input = element.querySelector('.terminal-input');
    const prompt = element.querySelector('.terminal-prompt');
    const caption = element.querySelector('.window-caption');
    const task = () => document.querySelector('.task-entry[data-window-id="' + element.dataset.windowId + '"]');
    let cwd = HOME;
    let user = USER;           // current shell user
    let shells = [];           // stack for sudo -i / sudo su
    let sudoCachedUntil = 0;
    let lectured = false;
    let pending = null;        // password prompt state
    const history = [];
    let historyIndex = 0;

    const scroll = () => { screen.scrollTop = screen.scrollHeight; };
    const line = (...parts) => {
      const row = document.createElement('div');
      for (const part of parts) {
        if (typeof part === 'string') row.append(part);
        else { const span = document.createElement('span'); span.className = part.c; span.textContent = part.t; row.append(span); }
      }
      if (!row.textContent) row.append('\u200b');
      output.append(row);
      scroll();
    };
    const write = text => String(text).split('\n').forEach(t => line(t));
    const shortDir = () => cwd === HOME && user === USER ? '~' : cwd === '/root' && user === 'root' ? '~' : (cwd.split('/').pop() || '/');
    const titleDir = () => cwd === (user === 'root' ? '/root' : HOME) ? '~' : cwd.startsWith(HOME + '/') && user === USER ? '~' + cwd.slice(HOME.length) : cwd;
    const updatePrompt = () => {
      if (pending) return;
      prompt.textContent = '[' + user + '@' + HOST + ' ' + shortDir() + ']' + (user === 'root' ? '#' : '$') + ' ';
      const title = titleDir() + ' : bash — Konsole';
      if (caption) caption.textContent = title;
      const t = task(); if (t) { t.title = title; const label = t.querySelector('span'); if (label) label.textContent = title; }
    };
    const files = () => ({ ...STATIC_FILES, ...readFiles() });
    const isDir = path => DIRS.has(path) || Object.keys(files()).some(f => f.startsWith(path + '/'));
    const isFile = path => path in files();
    const listDir = (path, all) => {
      const names = new Set(ROOT_LISTING[path] || []);
      if (path === HOME) { HOME_DIRS.forEach(n => names.add(n)); if (all) HIDDEN.forEach(n => names.add(n)); }
      for (const p of [...DIRS, ...Object.keys(files())]) {
        if (p !== path && p.startsWith(path === '/' ? '/' : path + '/')) {
          const rest = p.slice(path === '/' ? 1 : path.length + 1);
          const name = rest.split('/')[0];
          if (name && (all || !name.startsWith('.'))) names.add(name);
        }
      }
      return [...names].sort((a, b) => a.replace(/^\./, '').localeCompare(b.replace(/^\./, ''), 'en', { sensitivity: 'base' }));
    };
    const entryClass = (dir, name) => {
      const full = normalize(name, dir);
      if (dir === '/' && LINKS.has(name)) return 'ansi-cyan-bold';
      return isDir(full) ? 'ansi-blue-bold' : '';
    };
    const lsDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });

    function ls(args) {
      const flags = args.filter(a => a.startsWith('-')).join('');
      const all = flags.includes('a');
      const long = flags.includes('l');
      const targets = args.filter(a => !a.startsWith('-'));
      if (!targets.length) targets.push('.');
      targets.forEach((target, n) => {
        const path = normalize(target, cwd);
        if (isFile(path)) { line(target); return; }
        if (!isDir(path)) { write("ls: cannot access '" + target + "': No such file or directory"); return; }
        if (targets.length > 1) { if (n) line(); line(target + ':'); }
        let names = listDir(path, all);
        if (all) names = ['.', '..', ...names];
        if (long) {
          const stamp = lsDate.format(new Date(BOOTED)).replace(',', '');
          line('total ' + names.length * 4);
          for (const name of names) {
            const dir = name === '.' || name === '..' || isDir(normalize(name, path));
            const size = dir ? '0' : String((files()[normalize(name, path)] || '').length);
            line((dir ? 'drwxr-xr-x.' : '-rw-r--r--.') + ' 1 ' + USER + ' ' + USER + ' ' + size.padStart(5) + ' ' + stamp + ' ', { t: name, c: dir ? 'ansi-blue-bold' : '' });
          }
        } else if (names.length) {
          const parts = [];
          names.forEach((name, i) => { if (i) parts.push('  '); parts.push({ t: name, c: name === '.' || name === '..' ? 'ansi-blue-bold' : entryClass(path, name) }); });
          line(...parts);
        }
      });
    }

    function needRoot(fn) {
      if (user === 'root' || Date.now() < sudoCachedUntil) { fn(); return; }
      if (!lectured) {
        write('\nWe trust you have received the usual lecture from the local System\nAdministrator. It usually boils down to these three things:\n\n    #1) Respect the privacy of others.\n    #2) Think before you type.\n    #3) With great power comes great responsibility.\n\nFor security reasons, the password you type will not be visible.\n');
        lectured = true;
      }
      askPassword('[sudo] password for ' + USER + ': ', 1, fn);
    }
    function askPassword(label, attempt, onSuccess, onFail) {
      pending = { label, attempt, onSuccess, onFail };
      prompt.textContent = label;
      input.type = 'password';
      input.classList.add('is-secret');
    }
    function answerPassword(value) {
      const state = pending;
      pending = null;
      input.type = 'text';
      input.classList.remove('is-secret');
      line(state.label);
      if (state.onFail) { setTimeout(() => { state.onFail(); updatePrompt(); }, 1800); prompt.textContent = ''; return true; }
      if (value === 'plasma') { sudoCachedUntil = Date.now() + 5 * 60 * 1000; state.onSuccess(); updatePrompt(); return true; }
      if (state.attempt >= 3) { write('sudo: 3 incorrect password attempts'); updatePrompt(); return true; }
      write('Sorry, try again.');
      askPassword(state.label, state.attempt + 1, state.onSuccess);
      return true;
    }

    function enterRootShell(kind) {
      shells.push({ user, cwd, kind });
      user = 'root';
      if (kind === 'login') cwd = '/root';
    }

    function run(raw, asRoot = false) {
      const expanded = raw.replace(/\$\{?(HOME|USER|HOSTNAME|SHELL|PWD)\}?/g, (_, v) => ({ HOME: user === 'root' ? '/root' : HOME, USER: user, HOSTNAME: HOST, SHELL: '/bin/bash', PWD: cwd })[v]);
      const words = (expanded.match(/"[^"]*"|'[^']*'|\S+/g) || []).map(w => w.replace(/^(["'])(.*)\1$/, '$2'));
      const [command, ...args] = words;
      if (!command) return;
      const effective = asRoot ? 'root' : user;
      const text = args.join(' ');
      switch (command) {
        case 'clear': output.textContent = ''; break;
        case 'pwd': write(cwd); break;
        case 'cd': {
          const target = args[0] ? normalize(args[0], cwd) : (user === 'root' ? '/root' : HOME);
          if (args[0] === '-') break;
          if (isFile(target)) write('bash: cd: ' + args[0] + ': Not a directory');
          else if (!isDir(target)) write('bash: cd: ' + args[0] + ': No such file or directory');
          else if (target === '/root' && effective !== 'root') write('bash: cd: ' + args[0] + ': Permission denied');
          else cwd = target;
          break;
        }
        case 'ls': ls(args); break;
        case 'cat':
          if (!args.length) { write('cat: missing operand'); break; }
          for (const a of args) {
            const path = normalize(a, cwd);
            if (isFile(path)) write(files()[path].replace(/\n$/, ''));
            else if (isDir(path)) write('cat: ' + a + ': Is a directory');
            else write('cat: ' + a + ': No such file or directory');
          }
          break;
        case 'echo': write(args[0] === '-n' ? args.slice(1).join(' ') : text); break;
        case 'whoami': write(effective); break;
        case 'id': write(effective === 'root' ? 'uid=0(root) gid=0(root) groups=0(root) context=unconfined_u:unconfined_r:unconfined_t:s0-s0:c0.c1023' : 'uid=1000(plasma) gid=1000(plasma) groups=1000(plasma),10(wheel) context=unconfined_u:unconfined_r:unconfined_t:s0-s0:c0.c1023'); break;
        case 'hostname': write(HOST); break;
        case 'uname': {
          const f = args.join('');
          if (f.includes('a')) write('Linux ' + HOST + ' ' + KERNEL + ' ' + KERNEL_BUILD + ' x86_64 GNU/Linux');
          else if (f.includes('r')) write(KERNEL);
          else if (f.includes('n')) write(HOST);
          else if (f.includes('m')) write('x86_64');
          else write('Linux');
          break;
        }
        case 'date': {
          const now = new Date();
          const tz = new Intl.DateTimeFormat('en-US', { timeZoneName: 'short' }).formatToParts(now).find(p => p.type === 'timeZoneName')?.value || 'UTC';
          const d = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true }).formatToParts(now).reduce((o, p) => (o[p.type] = p.value, o), {});
          write(d.weekday + ' ' + d.month + ' ' + d.day + ' ' + d.hour + ':' + d.minute + ':' + d.second + ' ' + d.dayPeriod + ' ' + tz + ' ' + now.getFullYear());
          break;
        }
        case 'uptime': {
          const mins = Math.floor((Date.now() - BOOTED) / 60000);
          const up = mins < 60 ? mins + ' min' : Math.floor(mins / 60) + ':' + String(mins % 60).padStart(2, '0');
          const now = new Date();
          write(' ' + now.toTimeString().slice(0, 8) + ' up ' + up + ',  1 user,  load average: 0.42, 0.31, 0.18');
          break;
        }
        case 'history': history.forEach((h, i) => write(String(i + 1).padStart(5) + '  ' + h)); break;
        case 'type':
          for (const a of args) {
            if (BUILTINS.includes(a)) write(a + ' is a shell builtin');
            else if (a === 'ls') write("ls is aliased to `ls --color=auto'");
            else if (PROGRAMS.includes(a)) write(a + ' is /usr/bin/' + a);
            else write('bash: type: ' + a + ': not found');
          }
          break;
        case 'help':
          write('GNU bash, version 5.3.3(1)-release (x86_64-redhat-linux-gnu)\nThese shell commands are defined internally.  Type `help\' to see this list.\nType `help name\' to find out more about the function `name\'.\nUse `info bash\' to find out more about the shell in general.\nUse `man -k\' or `info\' to find out more about commands not in this list.\n\nA star (*) next to a name means that the command is disabled.\n\n cd [-L|[-P [-e]] [-@]] [dir]          history [-c] [-d offset] [n]\n echo [-neE] [arg ...]                 logout [n]\n exit [n]                              pwd [-LP]\n help [-dms] [pattern ...]             type [-afptP] name [name ...]');
          break;
        case 'exit': case 'logout': {
          if (shells.length) {
            const prev = shells.pop();
            write(prev.kind === 'login' ? 'logout' : 'exit');
            user = prev.user; cwd = prev.cwd;
          } else if (command === 'logout') write('bash: logout: not login shell: use `exit\'');
          else (api.close ? api.close() : element.querySelector('[data-window-action="close"]')?.click());
          break;
        }
        case 'su':
          if (args[0] === '-' || !args.length || args[0] === 'root' || args[0] === '-l') {
            // Fedora locks the root account by default.
            askPassword('Password: ', 1, null, () => write('su: Authentication failure'));
          } else if (args[0] === USER) { /* already this user */ }
          else write('su: user ' + args[0] + ' does not exist or the user entry does not contain all the required fields');
          break;
        case 'sudo': {
          if (args[0] === '-k' || args[0] === '-K') { sudoCachedUntil = 0; break; }
          if (!args.length) { write('usage: sudo -h | -K | -k | -V\nusage: sudo -v [-ABkNnS] [-g group] [-h host] [-p prompt] [-u user]\nusage: sudo -l [-ABkNnS] [-g group] [-h host] [-p prompt] [-U user]\n            [-u user] [command [arg ...]]\nusage: sudo [-ABbEHkNnPS] [-r role] [-t type] [-C num] [-D directory]\n            [-g group] [-h host] [-p prompt] [-R directory] [-T timeout]\n            [-u user] [VAR=value] [-i | -s] [command [arg ...]]\nusage: sudo -e [-ABkNnS] [-r role] [-t type] [-C num] [-D directory]\n            [-g group] [-h host] [-p prompt] [-R directory] [-T timeout]\n            [-u user] file ...'); break; }
          const rest = args.join(' ');
          needRoot(() => {
            if (args[0] === '-i' || rest === 'su -' || rest === 'su -l') enterRootShell('login');
            else if (args[0] === '-s' || rest === 'su' || rest === 'bash') enterRootShell('shell');
            else run(rest, true);
          });
          break;
        }
        case 'dnf': case 'dnf5': {
          const sub = args[0];
          if (!sub) { write('Missing command. Add "--help" for more information about the arguments.'); break; }
          if (['upgrade', 'update', 'install', 'remove', 'distro-sync'].includes(sub) && effective !== 'root') {
            write('This command has to be run with superuser privileges (under the root user on most systems).');
            break;
          }
          if (sub === 'upgrade' || sub === 'update') write('Updating and loading repositories:\nRepositories loaded.\nNothing to do.');
          else if (sub === 'install') {
            if (args.length < 2) write('Missing positional argument "package_specs" for command "install". Add "--help" for more information about the arguments.');
            else write('Updating and loading repositories:\nRepositories loaded.\nFailed to resolve the transaction:\nNo match for argument: ' + args[1] + '\nYou can try to add to command line:\n  --skip-unavailable to skip unavailable packages');
          } else if (sub === 'repolist') write('repo id                   repo name\nfedora                    Fedora 45 - x86_64\nfedora-cisco-openh264     Fedora 45 openh264 (From Cisco) - x86_64\nupdates                   Fedora 45 - x86_64 - Updates');
          else write('Unknown argument "' + sub + '" for command "dnf5". Add "--help" for more information about the arguments.');
          break;
        }
        case 'notify-send':
          if (!args.length) write('No summary specified.');
          else window.showKdeNotification?.({ app: 'notify-send', title: args[0], body: args.slice(1).join(' ') });
          break;
        case 'kdialog': {
          const types = { '--error': 'error', '--sorry': 'error', '--warning': 'warning', '--warningyesno': 'warning', '--msgbox': 'info' };
          if (!types[args[0]]) { write('kdialog: Unknown option \'' + (args[0] || '') + '\'.'); break; }
          window.showKdeErrorDialog?.({ title: 'KDialog', message: args.slice(1).join(' '), type: types[args[0]] });
          break;
        }
        case 'reboot': case 'poweroff': case 'shutdown':
          document.querySelector('[data-power-action="' + (command === 'reboot' ? 'restart' : 'shutdown') + '"]')?.click();
          break;
        default:
          if (APPS[command]) { window.plasmaOpenApp?.(APPS[command]); break; }
          if (command.startsWith('./') || command.startsWith('/')) {
            const path = normalize(command, cwd);
            write(isFile(path) || isDir(path) ? 'bash: ' + command + ': Permission denied' : 'bash: ' + command + ': No such file or directory');
            break;
          }
          // Fedora's PackageKit command-not-found handler adds the trailing dots.
          write('bash: ' + command + ': command not found...');
      }
    }

    function complete() {
      const value = input.value;
      const words = value.split(' ');
      const last = words.pop();
      let candidates;
      if (!words.length) candidates = [...BUILTINS, ...PROGRAMS].filter(c => c.startsWith(last));
      else {
        const slash = last.lastIndexOf('/');
        const dirPart = slash >= 0 ? last.slice(0, slash + 1) : '';
        const base = normalize(dirPart || '.', cwd);
        if (!isDir(base)) return;
        candidates = listDir(base, last.slice(slash + 1).startsWith('.')).filter(n => n.startsWith(last.slice(slash + 1))).map(n => dirPart + n + (isDir(normalize(n, base)) ? '/' : ''));
      }
      if (candidates.length === 1) input.value = [...words, candidates[0] + (candidates[0].endsWith('/') ? '' : ' ')].join(' ');
      else if (candidates.length > 1) {
        let prefix = candidates[0];
        for (const c of candidates) while (!c.startsWith(prefix)) prefix = prefix.slice(0, -1);
        if (prefix.length > last.length) input.value = [...words, prefix].join(' ');
        else { line(prompt.textContent + value); write(candidates.map(c => c.split('/').filter(Boolean).pop() + (c.endsWith('/') ? '/' : '')).join('  ')); }
      }
    }

    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        const value = input.value; input.value = '';
        if (pending) { answerPassword(value); return; }
        line(prompt.textContent + value);
        if (value.trim()) { history.push(value); }
        historyIndex = history.length;
        run(value);
        updatePrompt();
      } else if (event.key === 'Tab') {
        event.preventDefault();
        if (!pending) complete();
      } else if (event.key === 'ArrowUp' && !pending) {
        event.preventDefault();
        if (historyIndex > 0) input.value = history[--historyIndex];
      } else if (event.key === 'ArrowDown' && !pending) {
        event.preventDefault();
        historyIndex = Math.min(history.length, historyIndex + 1);
        input.value = history[historyIndex] || '';
      } else if (event.ctrlKey && !event.shiftKey && event.key.toLowerCase() === 'c') {
        if (input.selectionStart !== input.selectionEnd && !pending) return;
        event.preventDefault();
        line(prompt.textContent + (pending ? '' : input.value) + '^C');
        input.value = '';
        if (pending) { pending = null; input.type = 'text'; input.classList.remove('is-secret'); if (prompt.textContent.startsWith('[sudo]')) write('sudo: a password is required'); }
        updatePrompt();
      } else if (event.ctrlKey && !event.shiftKey && event.key.toLowerCase() === 'l') {
        event.preventDefault();
        output.textContent = '';
      } else if (event.ctrlKey && !event.shiftKey && event.key.toLowerCase() === 'd' && !input.value && !pending) {
        event.preventDefault();
        line(prompt.textContent);
        run('exit');
        updatePrompt();
      } else if (event.ctrlKey && event.shiftKey && event.key.toLowerCase() === 'f') {
        event.preventDefault(); openSearch();
      }
    });

    // Toolbar: Copy, Paste, Find
    const selectedText = () => String(getSelection() || '') || (input.value.slice(input.selectionStart, input.selectionEnd));
    element.querySelector('[data-konsole="copy"]').addEventListener('click', () => { const t = selectedText(); if (t) navigator.clipboard?.writeText(t).catch(() => {}); input.focus(); });
    element.querySelector('[data-konsole="paste"]').addEventListener('click', async () => {
      try { const t = await navigator.clipboard.readText(); input.setRangeText(t.replace(/\n/g, ' '), input.selectionStart, input.selectionEnd, 'end'); } catch {}
      input.focus();
    });
    const search = element.querySelector('[data-search]');
    const searchInput = search.querySelector('input');
    const searchCount = search.querySelector('[data-search-count]');
    const highlightName = 'konsole-find';
    let matches = [];
    let current = -1;
    const supportsHighlight = typeof Highlight === 'function' && CSS.highlights;
    function findAll() {
      matches = [];
      const query = searchInput.value.toLowerCase();
      if (query) {
        const walker = document.createTreeWalker(output, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          const textValue = node.textContent.toLowerCase();
          for (let at = textValue.indexOf(query); at >= 0; at = textValue.indexOf(query, at + query.length)) {
            const range = document.createRange(); range.setStart(node, at); range.setEnd(node, at + query.length); matches.push(range);
          }
        }
      }
      if (supportsHighlight) { if (matches.length) CSS.highlights.set(highlightName, new Highlight(...matches)); else CSS.highlights.delete(highlightName); }
      searchInput.classList.toggle('no-match', Boolean(query) && !matches.length);
      current = matches.length ? matches.length - 1 : -1;
      showCurrent();
    }
    function showCurrent() {
      searchCount.textContent = searchInput.value ? (matches.length ? (current + 1) + '/' + matches.length : 'Not found') : '';
      const range = matches[current];
      if (!range) return;
      const rect = range.getBoundingClientRect(); const box = screen.getBoundingClientRect();
      screen.scrollTop += rect.top - box.top - box.height / 2;
    }
    function step(delta) { if (!matches.length) return; current = (current + delta + matches.length) % matches.length; showCurrent(); }
    function openSearch() { search.hidden = false; searchInput.focus(); searchInput.select(); findAll(); }
    function closeSearch() { search.hidden = true; if (supportsHighlight) CSS.highlights.delete(highlightName); input.focus(); }
    element.querySelector('[data-konsole="find"]').addEventListener('click', openSearch);
    searchInput.addEventListener('input', findAll);
    search.addEventListener('submit', event => { event.preventDefault(); step(-1); });
    searchInput.addEventListener('keydown', event => { if (event.key === 'Escape') { event.preventDefault(); closeSearch(); } });
    search.querySelector('[data-search-prev]').addEventListener('click', () => step(-1));
    search.querySelector('[data-search-next]').addEventListener('click', () => step(1));
    search.querySelector('[data-search-close]').addEventListener('click', closeSearch);

    screen.addEventListener('pointerup', () => { if (!String(getSelection() || '')) input.focus({ preventScroll: true }); });
    updatePrompt();
    requestAnimationFrame(() => input.focus());
    return () => { if (supportsHighlight) CSS.highlights.delete(highlightName); };
  }
};
