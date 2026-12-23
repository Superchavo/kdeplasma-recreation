# KDE Plasma recreation

## Run the standalone app

Use Node.js 22.9 or newer. Copy `.env.example` to `.env`, then set `MONGODB_URI` to the MongoDB Atlas connection string and keep that file untracked. A local `.env` file is plain text; restrict access to it. `MONGODB_DB` selects the database; it defaults to `kdeplasma_recreation`.

Install dependencies and start the server:

```sh
npm install
npm start
```

The Node server serves the frontend and handles same-origin account, chat, shared-desktop, and Krita-news requests. The MongoDB URI is read only by the server; never add it to frontend JavaScript or commit it. For hosting, configure `MONGODB_URI` as a server environment secret (encrypted by the hosting provider) and enable HTTPS so session cookies are Secure. Rotate any MongoDB credential that has been shared in chat, logs, or source control.

Accounts use a unique username and password of at least 12 characters. Chat history, account records, sessions, and shared desktop state are stored in the configured MongoDB database. To grant Discover's screenshot-download permission to an account, set that user's `role` field to `"admin"` in the `users` collection.

## Deploy automatically with Render

Push this repository to GitHub, then create a Render Blueprint from the repository. Render reads `render.yaml`, installs dependencies, starts the Node service, and redeploys when the connected branch changes. During setup, enter `MONGODB_URI` as a Render secret; it is intentionally not stored in this repository. Add the Render service's outbound IP addresses to the MongoDB Atlas Network Access list. The free instance can spin down when idle; choose a paid plan in Render if the service must stay warm continuously.
