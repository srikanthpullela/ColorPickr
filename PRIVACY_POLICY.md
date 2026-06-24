# Privacy Policy

**ColorPickr — Color Picker & Eyedropper**
**Last Updated:** June 24, 2026

## Overview

ColorPickr ("the Extension") is a Chrome browser extension that lets you pick a
color from any web page using an eyedropper with a magnifier, view that color in
multiple formats (HEX, RGB, HSL, HSV, CMYK), copy it, and keep a local history of
picked colors. This privacy policy explains what data the Extension accesses, how
it is used, and how it is protected.

## Data Collection

**ColorPickr does not collect, transmit, store remotely, or sell any user data.**

- No personal information is collected.
- No usernames, email addresses, user IDs, or IP addresses are collected.
- No browsing history or page content is collected.
- No usage analytics, telemetry, crash reports, or tracking data is gathered.
- No data is ever sent to the developer or to any external or third-party server.

## Data Access

The Extension accesses the following solely to provide its functionality, and all
access occurs **locally within your browser**:

### Visible Page Content (for picking a color)

- When you choose to pick a color, the Extension captures an image of the
  currently visible tab and shows a magnifier overlay so you can select the exact
  pixel.
- This screenshot is used **only at runtime, in memory, on your device**, for the
  sole purpose of reading the color of the pixel you click. It is **never stored,
  logged, or transmitted** anywhere.

### Locally Stored Data

The Extension stores the following in your browser's local storage
(`chrome.storage.local`):

- **Color history:** Colors you have picked, with their HEX and RGB values.
- **Saved palette:** Colors you have starred for reuse.
- **Preferences:** Settings such as auto-copy on pick, auto-copy format, and
  lowercase hex.

All locally stored data:

- Remains entirely on your device.
- Is never transmitted to any external server.
- Can be cleared at any time from within the Extension (e.g., "Clear all" in the
  History tab) or by removing the Extension.

## Data Sharing

**The Extension does not share any data with third parties.** Specifically:

- No data is sold, transferred, or disclosed to any third party.
- No data is used for advertising, marketing, or profiling.
- No remote servers are contacted by the Extension.

## Remote Code

The Extension does **not** load or execute any remote code. All code runs locally
from the files included in the published package.

## Permissions

The Extension requests only the permissions required to function:

| Permission | Why it is needed |
| --- | --- |
| `storage` | Save your color history, saved palette, and preferences locally. |
| `sidePanel` | Display the ColorPickr interface in Chrome's side panel. |
| `activeTab` | Access the tab you are currently viewing when you pick a color. |
| `tabs` | Identify the active tab in order to capture it and start the picker. |
| `scripting` | Show the in-page magnifier/eyedropper overlay so you can pick a pixel. |
| `host_permissions` (`<all_urls>`) | Capture the visible page and display the magnifier so colors can be picked from any site you choose. No page data is read, stored, or transmitted. |

## Children's Privacy

The Extension does not knowingly collect any data from anyone, including children
under the age of 13.

## Changes to This Policy

This policy may be updated from time to time. Any changes will be reflected on
this page with an updated "Last Updated" date.

## Contact

If you have any questions about this privacy policy, please open an issue on the
project's GitHub repository.
