# ComicStacks — Comic Books Information System (CBIS)

A comic catalog where comics, genres, categories and admin accounts each live in a hand-built
LIFO stack. Built with Node.js + Express + SQLite and React + Vite + Tailwind.

- Spec: `docs/SPEC.md` · Milestones: `specs/README.md` · Rules for Claude: `CLAUDE.md`

## Run it

Requires Node.js 22+ only. SQLite is built in; `server/cbis.db` is created on first start.

```
# API (http://localhost:3000)
cd server
cp .env.example .env      # set SESSION_SECRET and SEED_ADMIN_PASSWORD
npm install
npm test                  # stack + stackOps unit tests
npm run dev

# UI (http://localhost:5173), in a second terminal
cd client
npm install
npm run dev
```

The home page shows "API: ok" when both are running.

## Cover images

Admins upload a JPG or PNG (max 2 MB) in the comic form; files are saved in `server/uploads/`.
That folder is not in git (the covers are publisher artwork), so on a fresh clone the seed comics
show pastel blocks. To get the real seed covers, put them in `server/uploads/seed/` named after
the title: `akira.jpg`, `watchmen.jpg`, `berserk.jpg`, `ultimate-spider-man.jpg`, `one-piece.jpg`,
`the-spirit.jpg`, `saga.jpg`, `lore-olympus.jpg`, `solo-leveling.jpg`, `spy-x-family.jpg`.

## Accounts and roles

One login page at `/login` serves two roles:

- **Reader**: signs up from the page (username, 6+ character password), sees the catalog with a name and Log Out in the header.
- **Admin**: the seeded `SEED_ADMIN_USERNAME` account, or one made on the Admins page. Opens `/admin` to edit comics (including the full summary), genres and categories.

Admins can import comics from a CSV or JSON file on the Comics page. Columns: `title, author, publisher, genre, category, release_year, description, story`. New genres and categories are created, repeated titles and bad rows are skipped and reported.
