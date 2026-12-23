# Firefox artwork and research

Firefox names, logos, and Kit artwork are Mozilla trademarks. This project is a browser-based interface recreation, not Mozilla Firefox itself.

## Visual references
- https://www.firefox.com/en-US/blog/new-firefox-design/ — read the official Nova design announcement, including its September 29, 2026 update. Inspected the original dark compact-mode screenshot and tabs/icon design image (reference-dark.webp, reference-design.webp).
- https://blog.mozilla.org/addons/2026/09/29/nova-is-here-what-changes-for-your-firefox-theme/ — attempted; server returned 403.
- https://firefoxux.github.io/photon/visuals/product-identity-assets.html — consulted for branding rules only. The page explicitly marks Photon retired; its older interface is not the chrome reference.
- Searched for Firefox 157 Nova dark mode screenshots and Nova new-tab artwork; primary source assets were found in the current official source and Remote Settings catalog.
- User-provided IMG_0835.jpeg, IMG_0836.jpeg, IMG_0837.jpeg — structure, New Tab layout, dark chrome.

## Original local assets
Base source: https://github.com/mozilla-firefox/firefox/tree/main/
- logo.svg: browser/branding/official/content/about-logo.svg — official full-color transparent browser logo, original gradients and paths.
- wordmark.svg: browser/branding/official/content/about-wordmark.svg.
- icons/back.svg, forward.svg, sidebar.svg, menu.svg, bookmark.svg, history.svg, maximize.svg: browser/themes/shared/icons/ (sidebar-collapsed.svg, bookmark-hollow.svg, window.svg).
- icons/extensions.svg: toolkit/themes/shared/extensions/extension.svg.
- icons/profile.svg: browser/themes/shared/fxa/avatar-empty-circle.svg.
- Other icons: toolkit/themes/shared/icons/ (defaultFavicon.svg becomes globe.svg; security.svg becomes shield.svg; minus.svg becomes minimize.svg).
- Original icons carry MPL-2.0 headers. Nova paths are preserved: the default CSS visibility switches from the Proton group to the Nova group, since Chromium does not support Firefox's internal -moz-pref media query. CSS masks inherit the interface color. Firefox-only context-fill/context-fill-opacity attributes are mapped to currentColor/1 for cross-browser rendering, without changing the SVG paths.
- The VPN interface uses Mozilla's shield icon; no VPN connection is claimed.
- google.png: https://www.gstatic.com/images/branding/googleg/1x/googleg_standard_color_128dp.png, Google search provider mark.

## Exact New Tab artwork
Catalog: https://firefox.settings.services.mozilla.com/v1/buckets/main/collections/newtab-wallpapers-v2/records
Attachments: https://firefox-settings-attachments.cdn.mozilla.net/
- firefox-desert-dark.svg: firefox-desert-dark, wallpaper-landscape1-kit-desert-dark.svg. Exact original fox, crescent moon, stars and purple dunes from the user's first reference. Original SVG unchanged.
- firefox-hills-dark.svg: firefox-a, desktop-wallpaper-a-1920x1080.svg. Original starry purple hills from the dark compact-mode reference. Original SVG unchanged.
- Also inspected Mozilla’s firefox-d-dark sitting-fox wallpaper for comparison; it was not the reference and is not shipped.

Software licensing: Mozilla Public License 2.0 (upstream LICENSE notice included). Artwork and marks remain subject to Mozilla trademark/branding guidelines: https://www.mozilla.org/foundation/trademarks/policy/ . Google mark belongs to Google.

## Recreation limitations
Tabs, address/search submission, history, bookmarks, keyboard shortcuts, sidebar, settings and customization run locally. Websites use X-Frame-Anywhere’s public-proxy fallback engine inside opaque-origin sandboxed iframes (see vendor/x-frame-anywhere/INTEGRATION.md). Public proxies can see requested URLs and content; authentication and some sites will not work. The always-visible web-view notice discloses proxy use and offers an external link. Native extensions, VPN networking, Mozilla authentication and sync are not implemented and are explicitly labeled as unavailable. Both Classic and alternate appearance choices remain dark.
