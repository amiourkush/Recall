# Recall

A competitive-programming problem library with two separate memory modes:

- **Revision** — unlimited practice, available any time, never changes Recall rating.
- **Recall** — one official five-question test every Friday, open for 24 hours. The result affects the competitive Recall rating after the window closes.
- **Progress** — retention statistics, rating history, memory log, and the full rating documentation.

## Rating

Everyone starts at **800**.

Levels:

- 800–999 — Rookie
- 1000–1199 — Hunter
- 1200–1299 — Warrior
- 1300–1399 — Master
- 1400–1499 — Elite
- 1500 — Apex

The official test selects five problems from the user's own library. It is not dependent on bookmarks. At the beginning of the scale, the youngest eligible question is at least 5 days old; as rating increases, that minimum rises to 10, 15, 20, 30, 45, 60 and finally 90 days.

The rating system is intentionally asymmetric:

- Remembering an older problem is stronger evidence of retention.
- Forgetting a recently seen problem hurts more.
- Higher-rated users receive smaller rewards and increasingly severe penalties.
- A bookmarked problem is treated as important; forgetting it adds an extra penalty.
- New users move conservatively so one lucky test cannot cause a sudden jump.
- After the Friday window closes, under-performers create a negative pool that is redistributed to users who over-performed relative to their rating.
- The rating is capped at 1500.

## Friday Recall window

The official window is **Friday 00:00 IST → Saturday 00:00 IST**.

The backend finalizes the test when a user requests the results after the window closes. No cron job is required for local development.

## Setup

### Server

```bash
cd server
npm install
```

Create `.env`:

```env
MONGODB_URI=your_mongodb_atlas_connection_string
JWT_SECRET=your_long_random_secret
CLIENT_URL=http://localhost:5173
PORT=5000
```

Run:

```bash
npm run dev
```

### Client

```bash
cd client
npm install
```

Create `.env` if needed:

```env
VITE_API_URL=http://localhost:5000/api
```

Run:

```bash
npm run dev
```

## Notes and screenshots

Notes are stored per problem. The Notes modal supports multiple screenshots. Saving a note automatically closes the modal. The note icon is neutral when a problem has no note and sky-blue when a saved note exists.

## Deployment

The server can run on Render/Railway/Fly.io or another Node host, and the client can run on Vercel/Netlify/Render. MongoDB Atlas can be used as the database. Set `CLIENT_URL` on the server to the deployed frontend origin and `VITE_API_URL` on the client to the deployed API origin.


## V11 UI and identity updates

- Authentication is a right-side Recall-only panel over the supplied wolf artwork and a black/red/yellow abstract treatment.
- New accounts choose a unique handle at signup. Handles are normalized to lowercase and are enforced unique by MongoDB.
- The sidebar includes handle search for public Recall profiles.
- Rank accents use warm contrast: Rookie yellow, Hunter red, Warrior gold, Master crimson, Elite orange/gold, Apex red/gold.
- Recall now has separate **Test** and **Ranking** tabs.
- Ranking displays the latest completed official Friday Recall, even when the next week's test is upcoming.
- Problem note icons are neutral without a saved note and sky-blue when text or screenshots are actually stored.
- Notes persist text plus multiple screenshots and Save closes the note modal automatically.


## V12 profiles, handles, privacy and stars

- Handles are normalized to lowercase and are unique. Existing accounts with an old display-name-style handle are migrated to a valid handle on login/profile load.
- Clicking the account block in the sidebar opens the user's own profile.
- A profile contains current Recall rating, rating history graph, previous Recall rankings, and (for the owner) privacy controls.
- Private profiles are not returned by handle search and cannot be opened by other users.
- Public profiles expose rating, graph, previous rankings, and the owner's problem library.
- Public problems expose only problem metadata/link. Personal notes, screenshots, bookmarks, solved state and revision history remain private.
- Other users can add a public problem to their own library. The copy starts with their own notes/bookmark/revision state.
- Users can privately star public profiles. Stars are not announced to the starred user and appear in the owner's Recall ranking area.
