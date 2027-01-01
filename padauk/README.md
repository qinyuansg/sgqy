# Padauk

A day planner for a home helper from Myanmar who works in Singapore, and a quiet view of it for the family.

The app is written from her side. A finished job opens a padauk flower on the day's branch. A job that did not happen can move to another day, with a reason in one tap. Nothing is red, late or failed. The family sees what she shares, and she has the same list of what they can see.

## Run it

Any static file server works. There is no build step.

```bash
cd padauk
python3 -m http.server 8080
```

Open `http://localhost:8080`. The page starts with a sample home, which saves nothing. **Start with our own home** asks five short questions and then follows the real Singapore date.

## What is inside

| Her app | The family's app |
| --- | --- |
| **Today**: the job for now, the day's list, drag to sort or move, a lighter day, a ready evening message | **Today**: progress, sleep, the child's day, thank-you, requests |
| **Calendar**: week board, month and full year 2027 with public holidays, school holidays and Myanmar days | **Insights**: jobs done, moved and not done, reasons, self-management, sleep, quality from the weekly tea talk |
| **The child**: rhythm of the day, seven guides, a plate to fill, first aid, facts from the parents | **Plan**: weekly board, times, "our home's way" notes, rest days |
| **Rest**: good night and good morning, hours slept, a kind tip | **Home**: address, phone numbers, names, tea talk |
| **Me**: kind words, her record, useful sentences in English and Burmese, helplines, a private page | |

## Where the data lives

`js/store.js` has one small document store with three places to keep data:

- **memory** for the sample home
- **this browser** when the page is opened as a plain website, so nothing is shared between phones
- **shared** when the page runs as a claude.ai artifact with the `db` and `user` capabilities, live on both phones

For the shared version, declare these capabilities so that only invited editors read and write, and her private page opens for her account alone:

```json
{
  "db": { "rules": [
    { "path": "", "read": "admin", "write": "admin" },
    { "path": "data/users/{self}", "read": "interact", "write": "interact" }
  ] },
  "user": {},
  "ui": { "claims": "all" }
}
```

`household.js` holds the child shown before a home is set up. The one in this repository is made up. Keep real names and birthdays out of a public repository.

## Change the content

| File | Holds |
| --- | --- |
| `js/data/tasks.js` | the job library with steps, default times and weekly rhythm |
| `js/data/year2027.js` | public holidays, school holidays, the Myanmar calendar |
| `js/data/child.js` | day rhythm, guides, first aid |
| `js/data/phrases.js` | sentences, helplines, rights, who can see what |

The calendar covers 2027. For 2028, add the public holidays when the Ministry of Manpower announces them, usually in the middle of the year before, and extend the Myanmar months.

The Burmese text has not been checked by a native speaker yet.

## Tests

```bash
cd padauk
node --test
```

The tests cover the calendar, the planning engine and the store: every day of 2027 has a plan, rest days stay empty, moved jobs keep their origin, and ticks from one phone do not overwrite notes from the other.

## Good to know

- Reminders show while the app is open. A web page cannot wake a closed phone.
- Health and first-aid pages are general guidance. The parents and the doctor decide.
- Libraries, kept in `js/lib`: Preact (MIT) and htm (Apache-2.0). Icons: Phosphor Icons (MIT). Fonts: Inter and Noto Sans Myanmar from Google Fonts (OFL).
