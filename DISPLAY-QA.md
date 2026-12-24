# Veylo 4.2 display checks

Run against a production build with an isolated test environment and simulated Supabase routes. Serve dist on a local HTTP origin, export APP with that origin and install Python Playwright plus its Chromium, Firefox and WebKit runtimes. Set CHROMIUM if Chromium needs an explicit executable path.

| Test | Scope |
|---|---|
| python tests/display.py chromium | Browser resizing and navigation |
| python tests/display.py webkit | Same suite in WebKit |
| python tests/display.py firefox | Same suite in Firefox |
| python tests/touch.py | Mobile contexts, terms checkbox, sign-in and registration |
| python tests/browser.py | Planner, onboarding, focus, calendar, saved state and exports |
| ROLE_TEST=1 python tests/browser.py | Profession changes, categories and ticket queues |

The display suite checks sign-in, signup, onboarding, Home, populated planner, calendar, focus, editor, tickets, board and profile for page overflow, bounds of selected containers, dialog height and visibility of navigation. It checks the card/table switch across changing widths. Spreadsheet columns, Kanban lanes and tab strips can scroll within their own areas. Visual inspection is sampled, not pixel-by-pixel at every size.

Laptop coverage uses 16 logical resolutions from 1024×640 to 2560×1600, including 1366×768, 1440×900, 1536×864, 1600×1000 and 1920×1200. These represent common browser windows and scaling scenarios for the 14–18 inch range, including 15.5 and 16 inch classes. Monitor scenarios include 1080p, 1440p, portrait, ultrawide and 4K. Diagonal inches do not determine the viewport.

Phone and tablet coverage includes both orientations, compact and expanded foldable sizes, 280px covers, and narrow 320px phones. The touch suite uses all installed Playwright iPhone profiles, including the 12 and 13 mini, and representative high-density Android CSS sizes for Galaxy S24–S26, Plus, Ultra, FE, Fold and Flip, OnePlus 13/13R/13s and 15/15R, and iQOO 15/15s/16/16s size classes. These are layout approximations. No exact iPhone 16 mini profile was available.

Browser emulation does not validate the physical display, platform-specific browser chrome, keyboard, hinge or system cutouts. No live account or personal data is required for the suite.

Release run: 170 distinct viewports × 11 screens × 3 engines = 5,610 passing layout checks. Chromium 158, WebKit 26.5 and Firefox 153. Touch checks passed for 42 Android scenarios and 78 iPhone presets counting orientations. Both workflow suites used simulated Supabase responses.
