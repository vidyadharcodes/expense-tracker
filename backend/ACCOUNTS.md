# Accounts and existing data

Run the backend and frontend together. Use the Vite proxy for local development. The browser sends an HTTP-only session cookie and a CSRF header. Sessions expire after 30 minutes without server requests. Usernames are case-insensitive and permanent. Registration is open to everyone with network access. For a public deployment, use HTTPS with SERVER_SERVLET_SESSION_COOKIE_SECURE=true and rate-limit registration and login at the reverse proxy.

## Upgrading a single-user PostgreSQL database

1. Back up the database before the first upgraded startup. The existing Hibernate update setting creates tracker_account and account_budget and adds nullable owner_name columns to transactions and recurring_rule.
2. Start the upgraded app privately. Register the intended owner and verify their username. Existing rows stay hidden and old schedules stay paused until ownership is assigned.
3. If all legacy data belongs to that one person, stop the backend and run the following from the backend directory with your usual PostgreSQL connection options. Replace alice with the verified lowercase username.

```sh
psql -d expense_tracker -v tracker_owner=alice -f assign-legacy.sql
```

4. Restart the backend and confirm the imported history, limits and schedules. Due occurrences catch up automatically. The old budget table is retained as monthly_budget_imported. A duplicate budget month aborts the import without overwriting data.

For a shared legacy database, leave the script unused and reconcile ownership per record. Never assign all rows to the first person who signs up.

## API

GET /api/auth/session returns username and csrfToken. Send the token as X-CSRF-TOKEN on writes, including login and logout. POST /api/auth/register takes JSON username and password. POST /api/auth/login takes form-encoded username and password. POST /api/auth/logout ends the session. Fetch a fresh session token after login or logout. Financial endpoints always use the authenticated username.
