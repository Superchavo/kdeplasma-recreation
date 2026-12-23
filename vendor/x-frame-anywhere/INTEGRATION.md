# X-Frame-Anywhere

Upstream: https://github.com/x64bitMango/x-frame-anywhere
Author: x64BitMango; derived from Jerzy Głowacki's X-Frame-Bypass.
License: Apache-2.0, included in LICENSE.

The upstream JS is vendored locally. The only vendor change exports its class and guards custom-element registration for fallback support. firefox-webview.js reuses the original fetchProxy method and fallback proxy list, while adapting its loading/navigation layer for this desktop recreation.

Security and behavior adaptations:
- The iframe sandbox deliberately omits allow-same-origin. Third-party srcdoc scripts must never inherit the desktop's origin and storage access.
- Link navigation and GET form submissions are relayed via postMessage, checking the source window and a per-frame channel, and are added to Firefox's tab history.
- POST/password form submissions are not relayed to proxies; users are directed to open the original site externally. This is not an HTML sanitizer or a secure sign-in surface; do not enter sensitive information into proxy content.
- HTTP(S) only, bounded fetch time, abort on navigation/tab close/window close, and an explicit failure page.
- Public proxies can observe requested URLs and their returned contents. The browsing notice and Settings disclose this. Public proxy availability, script-heavy sites, authentication, and embedded site behavior are not guaranteed.
- No public proxy request occurs until the user navigates; Firefox starts with exactly one New Tab.
