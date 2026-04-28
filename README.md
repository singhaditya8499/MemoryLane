# MemoryLane

MemoryLane is a personal memory journal for trips with friends, family moments, hikes, meetups, and photos worth keeping together. The interface is plain HTML, CSS, and browser JavaScript, while the memory data comes from Firebase Firestore.

## Run Locally

Generate the Firebase config file, then start a local static server:

```bash
cd /Users/adityasingh/Documents/Projects/Footprint
npm run dev
```

Then open:

```text
http://127.0.0.1:4173/index.html
```

To stop the server, press `Ctrl+C` in that terminal.

## Firebase Config

The app reads Firebase browser config from environment variables and writes them into `scripts/firebase-config.generated.js` during `npm run build` or `npm run dev`.

Create these environment variables locally or in Vercel:

```text
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=memory-lane-cee29
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
VITE_FIREBASE_MEMORIES_COLLECTION=journeys
VITE_FIREBASE_PEOPLE_COLLECTION=journey_people
```

The project id and collection names came from:

```text
/Users/adityasingh/Documents/Projects/MemoryLane
```

Use the Firebase Web App config from the Firebase Console for the remaining values. Do not put a Firebase Admin service account JSON or private key into this frontend app.

## Run With Local Env Vars

One quick local option is to export the values before starting the server:

```bash
export VITE_FIREBASE_API_KEY="your-web-api-key"
export VITE_FIREBASE_AUTH_DOMAIN="memory-lane-cee29.firebaseapp.com"
export VITE_FIREBASE_PROJECT_ID="memory-lane-cee29"
export VITE_FIREBASE_STORAGE_BUCKET="memory-lane-cee29.appspot.com"
export VITE_FIREBASE_MESSAGING_SENDER_ID="your-sender-id"
export VITE_FIREBASE_APP_ID="your-app-id"
npm run dev
```

## Deploy To Vercel

1. Create a Vercel project from this folder or repo.
2. Add the `VITE_FIREBASE_*` variables above in Vercel Project Settings.
3. Set the build command to:

```bash
npm run build
```

4. Set the output directory to:

```text
.
```

5. Deploy.

Vercel will run the build script, generate the Firebase config module, and serve the HTML/CSS/JS files.

## Add A Trip

Open the app and click `Add Trip` in the navbar. The form saves a document into the Firestore `journeys` collection and creates/updates companion records in `journey_people`.

The form supports:

- `Title`
- `Type`, such as `Trip`, `Hike`, `Family Trip`, or `Friends Trip`
- `Date`
- `Location`
- `People`, entered as comma-separated names
- `Summary`
- `Photo URLs`, one image URL per line
- `Details`, one `Label: Value` entry per line

After saving, the app shows a link to the new memory page.

## Firestore Shape

New memories are stored in `journeys` with fields like:

```js
{
  title: "Yosemite Weekend",
  category: "Friends Trip",
  description: "A short summary of the memory.",
  summary: "A short summary of the memory.",
  start_date: "2026-04-18",
  end_date: "2026-04-18",
  location: "Yosemite National Park, California",
  route_summary: "Yosemite National Park, California",
  transport_mode: "Friends Trip",
  companions: [
    {
      display_name: "Aditi",
      normalized_name: "aditi"
    }
  ],
  images: [
    {
      src: "https://example.com/photo.jpg",
      alt: "Yosemite Weekend photo 1"
    }
  ],
  details: [
    {
      label: "Favorite moment",
      value: "Sunset at the valley view"
    }
  ],
  status: "completed"
}
```

The homepage reads all documents from `journeys`, sorted by `start_date`. Each tile opens `memory.html?id=<firestore-document-id>`.

## Firebase Rules

Because this is a browser app, Firestore security rules must allow the browser to read memories and write new trips. For a private personal app, add Firebase Authentication before opening writes broadly. For a quick personal prototype, you can temporarily allow reads and creates for the `journeys` collection, then tighten the rules before sharing the site.

## Files

- `index.html` renders the homepage and memory tiles.
- `memory.html` renders an individual memory page from the selected Firestore id.
- `add.html` renders the Add Trip form.
- `scripts/build-config.mjs` generates the Firebase config module from env vars.
- `scripts/firebase-store.js` reads and writes Firestore data.
- `scripts/app.js` renders cards, detail pages, stats, forms, and slideshows.
- `styles/memorylane.css` controls the visual design.
- `assets/memories/` stores local fallback visuals.
