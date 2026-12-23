export const KWRITE_ICON = 'assets/kwrite/kwrite.svg';
export const escapeHTML = v => String(v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const key = 'plasma-documents-v1';
const seeds = {
  "/home/plasma/Documents/Welcome.txt": "Welcome to KWrite\n\nA simple text editor for your Plasma desktop.\n",
  "/home/plasma/Documents/Notes.md": "# Notes\n\n- Write something here\n- Save it with Ctrl+S\n",
  "/home/plasma/Documents/settings.json": "{\n    \"theme\": \"Breeze\",\n    \"editor\": \"KWrite\",\n    \"lineNumbers\": true\n}\n",
  "/home/plasma/Documents/plasma.conf": "# Desktop preferences\n[General]\nName=Plasma\n",
  "/home/plasma/Documents/hello.sh": "#!/bin/bash\n# A little greeting\necho \"Hello, Plasma!\"\n"
};
export function readFiles() { try { return {...seeds,...JSON.parse(localStorage.getItem(key)||'{}')}; } catch { return {...seeds}; } }
export function saveFile(path, text) { const files=readFiles(); files[path]=text; localStorage.setItem(key,JSON.stringify(files)); window.dispatchEvent(new Event('plasma:files-changed')); }
export function normalizePath(path) { const parts=(path.startsWith('/')?path:'/home/plasma/Documents/'+path).split('/'); const result=[]; for(const p of parts) { if(p==='..') result.pop(); else if(p && p!=='.') result.push(p); } return '/'+result.join('/'); }
export const isTextFile = path => /\.(txt|md|markdown|json|jsonc|conf|cfg|ini|sh|bash|zsh|py|qml|js|mjs|cjs|jsx|ts|tsx|html?|css|scss|xml|svg|ya?ml|toml|csv|tsv|log|sql|c|h|cpp|hpp|java|rs|go|rb|php|lua|pl|bat|ps1|tex|env|gitignore|properties)$/i.test(path) || /(?:^|\/)(README|LICENSE|Makefile|Dockerfile|\.env|\.gitignore)$/i.test(path);
