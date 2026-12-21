# Triton Evals

A fast, private explorer for UC San Diego's Student Evaluations of Teaching (SET):
grade distributions, workload and ratings for every course, instructor and department.
Data comes from the [ucsd-student-evals](https://github.com/ssemtner/ucsd-student-evals) API.

## Stack

Next.js 16 (App Router, `proxy.ts`), React 19, Tailwind CSS 4, shadcn/ui (Radix), hand-built SVG charts.

## Pages

| Route | What's there |
| --- | --- |
| `/` | Search, campus-wide grade distribution, coverage by term, department leaderboards |
| `/courses/[code]` (e.g. `cse-101`) | **Overview:** filter by term/instructor, GPA hero and grade bar, received-vs-expected and per-instructor grade charts, GPA over time, sortable "who should you take?" table, all 11 rating questions, hours and attendance. **Compare:** two instructors head-to-head. **All sections:** every section, expandable into its full report |
| `/instructors/[id]` | Same treatment across every course an instructor taught, compared with UCSD averages |
| `/departments`, `/departments/[id]` | GPA-vs-workload bubble charts, sortable course and instructor tables |
| `/instructors?q=` | Instructor search/list |

Every chart mark has a hover tooltip with the underlying counts.

### Data notes

- **GPA** is the 4-point average over A–F letter grades from the registrar's "grades received" report. P/NP grades are excluded.
- UCSD often reports **one grade distribution for a whole course offering**, copied onto every section.
  The API tags these with a `gradeGroup`, and all aggregation counts each distinct report once. The UI notes when a section's grades are shared.
- **Hours/week** uses bucket midpoints (0–1 … 20+). The 2023 form used 4 coarse bands. Those responses count toward the average but aren't shown in the histogram.

## Access PIN

The whole site sits behind a 4-digit PIN (`src/proxy.ts`). After the PIN is entered at `/unlock`, an
HMAC-signed, httpOnly cookie is set for one year. Changing `ACCESS_PIN` or `ACCESS_SECRET` signs everyone out.
Wrong guesses are rate-limited per IP (8 per 15 min, in memory).

## Environment

```bash
API_ROOT=https://…/v1     # ucsd-student-evals API base, including /v1
API_KEY=…                 # bearer token from the API's `tokens` table
ACCESS_PIN=1538           # site PIN (defaults to 1538)
ACCESS_SECRET=…           # optional; HMAC key for the access cookie (falls back to API_KEY)
```

## Develop

```bash
bun install
bun dev          # http://localhost:3000
bun run build    # production build (type-checks)
```
