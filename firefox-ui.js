export const FIREFOX_LOGO = 'assets/firefox/logo.svg';
export const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const icon = (name, extra = '') => '<span class="ff-icon ' + extra + '" style="--ff-icon:url(assets/firefox/icons/' + name + '.svg)" aria-hidden="true"></span>';
export const button = (action, label, name, extra = '') => '<button type="button" class="ff-tool ' + extra + '" data-ff="' + action + '" aria-label="' + label + '" title="' + label + '">' + icon(name) + '</button>';
export const providers = {
  Google: 'https://www.google.com/search?igu=1&q=',
  DuckDuckGo: 'https://duckduckgo.com/?q=',
  Bing: 'https://www.bing.com/search?q='
};
export function providerIcon(provider) {
  return provider === 'Google' ? '<img class="ff-provider-logo" src="assets/firefox/google.png" alt="" />' : icon('globe');
}
export function toolbarMarkup() {
  return '<nav class="ff-toolbar" aria-label="Firefox navigation">' +
    button('sidebar', 'Toggle sidebar', 'sidebar') + button('back', 'Back', 'back') + button('forward', 'Forward', 'forward') + button('reload', 'Reload', 'reload') +
    '<form class="ff-url-form"><button class="ff-provider-button" type="button" data-ff="provider" title="Choose search engine" aria-label="Choose search engine" aria-haspopup="true">' + providerIcon('Google') + icon('chevron') + '</button><input class="ff-address" type="text" aria-label="Search or enter address" placeholder="Search with Google or enter address" autocomplete="off" spellcheck="false" /><button type="button" class="ff-tool ff-bookmark" data-ff="bookmark" aria-label="Bookmark this page" title="Bookmark this page">' + icon('bookmark') + '</button></form>' +
    '<button type="button" class="ff-tool ff-vpn" data-ff="vpn" aria-label="VPN status (simulated)" aria-haspopup="true">' + icon('shield') + '<span>VPN</span></button>' +
    button('profile', 'Firefox Account', 'profile', 'ff-profile') + button('extensions', 'Extensions', 'extensions') + button('menu', 'Open application menu', 'menu') + '</nav>';
}
export function newTabMarkup(provider) {
  return '<section class="ff-newtab" aria-label="Firefox New Tab"><div class="ff-newtab-center"><img class="ff-hero-logo" src="' + FIREFOX_LOGO + '" alt="Firefox" /><form class="ff-home-search">' + providerIcon(provider) + '<input type="text" aria-label="Search the web" placeholder="Search with ' + esc(provider) + ' or enter address" autocomplete="off" /></form><div class="ff-shortcuts" hidden><button data-ff="shortcut" data-url="https://www.mozilla.org/">Mozilla</button><button data-ff="shortcut" data-url="https://www.wikipedia.org/">Wikipedia</button><button data-ff="shortcut" data-url="https://developer.mozilla.org/">MDN</button></div></div>' + button('customize', 'Customize New Tab', 'edit', 'ff-customize') + '</section>';
}
export function preferencesMarkup(prefs) {
  return '<section class="ff-settings"><div class="ff-settings-heading"><img src="' + FIREFOX_LOGO + '" alt="" /><h1>Settings</h1></div><h2>General</h2><div class="ff-setting-card"><strong>Firefox is your default browser</strong><p>For this Plasma desktop recreation.</p></div><h2>Look and feel</h2><label>Color theme<select data-pref="theme"><option value="classic" ' + (prefs.theme === 'classic' ? 'selected' : '') + '>Classic · Dark</option><option value="dusk" ' + (prefs.theme === 'dusk' ? 'selected' : '') + '>Dusk · Dark</option><option value="smoke" ' + (prefs.theme === 'smoke' ? 'selected' : '') + '>Smoke · Dark</option></select></label><label>Default search engine<select data-pref="provider">' + Object.keys(providers).map(p => '<option ' + (p === prefs.provider ? 'selected' : '') + '>' + p + '</option>').join('') + '</select></label><h2>Privacy &amp; browsing</h2><div class="ff-setting-card"><strong>Browser-based recreation</strong><p>Pages are loaded through the configured web proxy inside this browser recreation. Some sites block embedded viewing or need browser features this recreation does not provide. Pages never open in a separate tab. Avoid entering passwords or sensitive information. VPN, extensions, and Mozilla account sync are not provided by this recreation.</p><button class="ff-text-button" data-ff="clear-history">Clear session history</button></div><h2>About Firefox</h2><p>Project Nova interface recreation. Not a Mozilla product or a separate Firefox installation.</p></section>';
}
