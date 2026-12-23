# Discover integration

Layout follows Plasma 6 Discover: Home sections (Most Popular, Newly Published & Recently Updated, Editor's Choice, Highest-Rated Games/Developer Tools), sidebar category submenus, ApplicationPage info strip and screenshot carousel, Updates grouped as Applications / System Software / Addons, Settings as a source list, Kirigami About page. No in-app simulation notices are shown.

Discover is registered in desktop.js and uses installDesktopShell like the other applications. It supports multiple windows, the existing task manager, panel pin, desktop shortcut, application launcher, KRunner, notifications, and Konsole commands discover / plasma-discover. No second desktop or window manager is used.

## Modules
- discover-catalog.js: 32 application records, 13 sample add-ons, categories, initial sources and update fixtures.
- discover-assets.js: centralized official artwork mapping.
- discover-state.js: shared state, persistence, serial transaction processing, cancellation, failure, retries, sources, settings, reviews.
- discover-ui.js and discover-pages.js: shared controls and destination rendering.
- discover.js: application lifecycle, navigation, dialogs, keyboard support and desktop integration.
- discover.css: scoped Breeze styling using existing --ss-* / --plasma-* tokens.

## Persistence
The localStorage key plasma-discover-v1 stores installations separately from catalog data, source configuration, settings, reviews, update fixtures and transaction history. Interrupted operations resume as queued work when the desktop loads. A separate plasma-discover-geometry key remembers normal window bounds. Operations continue when an application window closes, but not when the browser is closed.

## Simulation boundaries
PackageKit, Flatpak and KNewStuff are local simulations; Snap, AppImage and firmware backends are unavailable. Source URLs are informational. Custom sources do not fetch package catalogs; re-adding a known bundled source URL restores its catalog. No packages are downloaded or executed. Open is available only for applications already implemented by this desktop. Installed catalog-only applications appear in the launcher as management links to their Discover details, not fake executable windows. Existing built-in desktop applications remain available independently of Discover's simulated package state.

All package versions, sizes, release dates, ratings and review fixtures are sample data. Submitted reviews stay in localStorage. Add-on installations track packages but do not pretend to apply modifications to external apps. The restart control acknowledges a simulated restart requirement without restarting the browser.

## Artwork
Official application screenshots are used only for their corresponding applications. Where none is bundled, a truthful unavailable state links to the official project. Gallery controls are disabled when only one official screenshot exists. Original SVG artwork is preserved; CSS adapts symbolic foregrounds to Breeze Dark. See assets/kde/SOURCES.txt, assets/kde/SCREENSHOT-CREDITS.txt and assets/kde/licenses/ for upstream sources and license texts; existing artwork remains in its original directories.

## Verification performed
Browser: desktop launch via pinned icon; paint search; Krita details, gallery navigation and expanded image; installation, installed-count change and removal; Update All queue; source disabling hides Chromium; Plasma add-on installation; local review submission; maximized layout. No broken loaded images, horizontal content overflow, or browser console errors observed.

State/render tests: all 13 categories and 45 detail pages; all destinations; search matching; duplicate transaction prevention; cancellation/retry; disabled-source failure/recovery; install/remove; add-on installation; reviews; serialized preferences and installed state; all five updates complete; pending count reaches zero; restart-required state.
