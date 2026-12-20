# Darshan Practice — Version 11

Independent practice simulator for TTD booking workflows. This is not an official TTD service.

## Run locally
1. Extract the ZIP.
2. Open a terminal in the extracted Darshan-Practice-V11 folder (the folder containing index.html).
3. Run `py -m http.server 8000` on Windows, or `python3 -m http.server 8000` on macOS/Linux.
4. Visit http://localhost:8000 in your browser. Stop the server with Ctrl+C.

No npm install, backend, database, API keys, or account setup is needed. If Python is unavailable, use any static web server (for example, VS Code Live Server).
Opening index.html directly may also work, but local browser security settings can affect fonts and other assets; serving over localhost is recommended.

## Edit
- index.html — page shell and metadata
- app.js — service configurations, schedules, simulated queue, forms, stopwatch and review/payment practice
- style.css — layout, colors and responsive design
- art/ — local artwork
- fonts/ — fonts and their accompanying license notices

## Host or collaborate
Upload the contents of this folder to a static host, with index.html at the publish root. Alternatively initialize your own Git repository in this folder and share it privately with collaborators. This export excludes the hosted project's internal configuration and credentials.

## Important limitations
Regular practice opens the booking screen immediately. Scheduled rehearsal uses a simulated FIFO queue in a four-minute arrival window centered on the scheduled time. Dates in RELEASES in app.js are the existing December 2026 practice schedule; manually maintain them for future releases after checking official notices. Waiting times and availability are synthetic, not connected to TTD. The simulated payment step does not move money. Do not enter real IDs or payment information. Personal entries are held only in the current tab's memory; local progress records contain durations and service metadata. The app currently sets noindex/nofollow.

Before public hosting, retain clear independent-simulator labeling, review rights to your branding and assets, and update the schedule. The package includes existing font license notices.
