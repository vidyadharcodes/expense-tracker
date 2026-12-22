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

## GitHub Actions and Render

[The workflow](.github/workflows/release.yml) tests pushes to main, pull requests targeting main and manual runs. CI builds the Docker image, runs the frontend and Java tests, starts an isolated PostgreSQL database and checks the UI, account isolation and financial APIs. The [CI override](deploy/compose.ci.yaml) exercises Render's database URI format without cloud credentials. Run `node --test deploy/render.test.mjs` for the simulated hook and readiness checks.

**Deployment is disabled by default.** The [Blueprint](render.yaml) is a template for a Docker web service and a private managed PostgreSQL 17 database in Singapore. Committing it does not provision resources. Its free settings are for a temporary demo. [Free PostgreSQL expires after 30 days](https://render.com/docs/free) and the free web service sleeps when idle. For durable hosting, review [pricing](https://render.com/pricing), select paid plans, configure backups and review registration access before provisioning. The app currently allows public registration and runs Hibernate schema updates on startup.

### Enable only when ready to provision

1. Review the plans and region in render.yaml. In the intended Render workspace, create a [Blueprint](https://render.com/docs/infrastructure-as-code) from the repository's main branch with Blueprint Auto Sync disabled. Applying it provisions resources and starts the initial deployment. Keep the web service's automatic deploys off so pushes cannot bypass CI. Database credentials come from Render's internal references. Existing local data is not imported.
2. After the initial deployment, confirm the HTTPS sign-in page and /api/health. Copy the service's [deploy hook](https://render.com/docs/deploy-hooks) into **GitHub → Settings → Environments → production** as the secret `RENDER_DEPLOY_HOOK`. Add the public HTTPS origin (no path) as the environment variable `RENDER_SERVICE_URL`. Keep the environment restricted to main. Never put the hook in the repository.
3. Under **Settings → Secrets and variables → Actions → Variables**, set the **repository** variable `RENDER_DEPLOY_ENABLED` to `true` last. A job condition reads this before the production environment loads. Leave it absent or set it to `false` to disable future rollouts.
4. Run **Actions → Test and deploy → Run workflow** on main with deploy checked to test the full pipeline. Subsequent pushes to main deploy automatically after verification. Pull requests only run CI.

The deploy job rejects superseded commits and passes the tested Git SHA to Render, which rebuilds from the Dockerfile. [Deployment verification](deploy/render.mjs) polls the public health endpoint for the exact commit and database connectivity, then checks the sign-in assets and anonymous session. It does not create accounts in production. A timeout fails the job. Check Render's deployment log before retrying or rolling back. A code rollback does not reverse database changes.

The standalone SSH host scripts remain available for existing self-hosted setups. The Render workflow does not use SSH, DEPLOY_KEY or a public database connection.
