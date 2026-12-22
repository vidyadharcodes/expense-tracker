# Expense Tracker

React, Spring Boot and PostgreSQL for personal transactions, recurring entries, monthly budgets, charts and CSV/XLSX downloads. Each account has its own ledger.

## Local Docker deployment

Use Docker Engine with Linux containers and Compose v2.20 or later. From the repository root, copy .env.example to .env and fill in DB_PASSWORD with a new random value before the first start. Keep the file private. APP_PORT defaults to 8080 and TZ defaults to Asia/Kolkata for recurring entries.

```sh
docker compose config --quiet
docker compose up --build --wait --wait-timeout 180
```

Open [the tracker](http://127.0.0.1:8080/) and create an account. The multi-stage build runs both test suites, bundles the UI into the Java application and starts a separate PostgreSQL 17 service. Only the app is bound to the host loopback interface. The database stores data in a named volume. Existing databases on the host are separate.

- Check readiness with `curl -f http://127.0.0.1:8080/api/health`. It checks database connectivity.
- Use `docker compose logs --tail 100 app` to investigate startup failures.
- Stop with `docker compose down`. Keep the volume and its original password. Changing .env alone does not rotate an initialized database password.
- Before an upgrade, back up PostgreSQL and test restoring the backup. See [account migration](backend/ACCOUNTS.md) for records from the single-user version.

## Build without Docker

Use Node 24, Java 21 and PostgreSQL 17. The Maven wrapper downloads Maven on its first run. From the root, run the following in PowerShell.

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run lint -- --deny-warnings
npm.cmd test
npm.cmd run build
Set-Location ../backend
.\mvnw.cmd -B -ntp -Pbundle-ui clean verify
```

Set DB_PASSWORD in the process environment. DB_URL defaults to jdbc:postgresql://localhost:5432/expense_tracker and DB_USERNAME defaults to postgres. Use a dedicated database and role with schema permissions. Start the release from backend with `java -jar target/expense-tracker.jar --server.address=127.0.0.1`. The application uses PORT or 8080. On Linux the equivalent Maven command is `sh mvnw -B -ntp -Pbundle-ui clean verify`.

For separate development servers, run the backend on 8080 and use `npm run dev` in frontend. Vite proxies /api. Run a clean Maven build when switching out of the bundle-ui profile so old assets are removed.

## Verification

The Java suite uses disposable H2 databases. Node tests cover totals, month boundaries and exports. The [HTTP smoke test](deploy/smoke.mjs) requires the packaged app and an **isolated test database**. It creates two persistent test accounts with random passwords and sample data. Run `node deploy/smoke.mjs` from the root with APP_PORT set to the local test port. Never run it against live customer data.

## GitHub Actions and deployment

[The workflow](.github/workflows/release.yml) runs for main pushes, pull requests targeting main and manual runs. It builds the Docker image, runs the tests, starts Compose with a disposable PostgreSQL database, checks static assets and API behavior, and tears down that CI stack. Docker build stages run the frontend and backend checks. The rollback test uses a mock Docker executable.

Production deployment is opt-in. It requires a Linux x86-64 host with SSH, Bash, Docker and Compose. No registry or cloud provider is required. The workflow sends the tested image over SSH and uses a host-local database volume.

1. Prepare a dedicated deployment user with Docker access. Treat Docker access as privileged. In that user's home, create an expense-tracker directory with a private .env file (mode 600) based on .env.example. Use a unique database password. Do not store database credentials in the repository.
2. Configure an HTTPS reverse proxy to the loopback app port. Forward the original host, limit login and registration requests and restrict access as needed. Registration is open. The deployment script forces secure cookies. Keep the app and database ports off the public network.
3. Create a GitHub environment named production. Restrict it to main and require a reviewer. Set DEPLOY_HOST, DEPLOY_USER, DEPLOY_KEY (private SSH key) and DEPLOY_KNOWN_HOSTS (independently verified known_hosts entry for the host on port 22) as environment secrets.
4. After the workflow exists on main, select **Actions → Test and deploy → Run workflow** on main. Enable the deploy input. An ordinary push or pull request only verifies the build.
5. Check the HTTPS sign-in page and /api/health after deployment. The first successful run records current.yaml and current.sha in the host directory. Keep the previous image on the host. A later failed health check triggers an attempt to restore that image and configuration. The job still reports failure.

The rollout recreates the application container and may interrupt service. Sessions are in memory, so users sign in again after restarts. Application rollback does not undo schema or data changes. Hibernate currently updates the schema during startup. Keep tested backups, and review schema compatibility before releasing. On a failed first deployment there is no previous release to restore.
