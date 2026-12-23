# Wolfari Admin

The operator console for [Wolfari](https://github.com/Wolfari-Labs/Wolfari-backend): accounts, trips, service health, failed work, outside providers and the audit log. It is a separate app from the [user web](https://github.com/Wolfari-Labs/Wolfari-web-new) and runs on its own site.

| Page         | What an operator can do                                                 |
| ------------ | ----------------------------------------------------------------------- |
| Overview     | See accounts, trips, failed work and which services respond             |
| Users        | Find an account; lock, unlock or sign it out everywhere                 |
| Trips        | Find a trip; open its plan or fund read-only, after giving a reason     |
| Health, Work | See what is waiting or failed; replay an event or retry an operation    |
| Providers    | Switch weather, places, routes or fares off and on; lower a daily limit |
| Audit log    | See who did what, when and why                                          |

Every change asks for a reason and is written to the audit log by the service that owns the data. Open a trip's audit log to switch between plan and fund activity for that trip. Each provider also links to its own change history. The Gateway and Identity check the administrator role on every request.

The overview counts new accounts and trips over the last 168 hours. The growth chart groups records by calendar day in Vietnam, including today so far. Both exclude anonymized accounts and deleted trips. When a search reaches the 1,000-record cap, the chart shows only fully read days.

## Run it

Needs Node 24. Sample data, no backend:

```sh
corepack enable
pnpm install
pnpm dev:mock
```

Open <http://localhost:5174>. The sample login is shown on the login page after signing out.

### With the local Docker stack

Keep `web-admin`, `Wolfari-web-new` and `Wolfari-backend` in the same parent directory. With Node 24 and Docker running, start in `web-admin`. Stop any Vite servers on ports 5173 and 5174 first.

```sh
corepack pnpm install --frozen-lockfile
corepack pnpm build
cd ../Wolfari-web-new
corepack pnpm install --frozen-lockfile
corepack pnpm build
cd ../Wolfari-backend
node scripts/stack.mjs full
```

Open the [user web](http://127.0.0.1:5173) to register and verify an account. To grant that account access, replace the email and reason below and run the command from `Wolfari-backend`.

```sh
node scripts/stack.mjs compose exec identity-service node apps/identity-service/dist/admin-cli.js grant --email operator@example.test --reason "Local console access"
```

Sign in at <http://localhost:5174>. The stack serves the API builds from the two `dist` folders. Rebuild the corresponding app after editing its source.

### With a local Gateway and Vite

1. In `Wolfari-backend/apps/api-gateway/.env` set `GATEWAY_ADMIN_ENABLED=true` and `ADMIN_WEB_ORIGIN=http://localhost:5174`, then restart the Gateway.
2. Give a verified account the role: `node apps/identity-service/dist/admin-cli.js grant --email <email> --reason "<10 to 500 characters>"`.
3. Copy `.env.example` to `.env.local`, run `pnpm dev` and sign in with that account.

Use `localhost` here and `127.0.0.1` for the user web. Cookies ignore the port, so on one shared host the two apps would replace each other's session.

## Check it

```sh
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

`pnpm build` stops if sample data gets into the bundle.

## API types

`src/lib/api/generated` comes from the backend's `docs/api`. With `Wolfari-backend` next to this folder, or `WOLFARI_BACKEND_DIR` pointing at it, run `pnpm gen:api`. CI compares the types on every pull request. When a change needs an unmerged backend commit, add one line to the PR description:

```text
Wolfari-Backend-SHA: <full commit SHA>
```

## Put it online

Serve `dist/` on its own HTTPS site and forward `/api/v1` to the Gateway; [deploy/Caddyfile.example](deploy/Caddyfile.example) shows the headers and the few paths the console needs. Set the Gateway's `ADMIN_WEB_ORIGIN` to that address. The backend's paired release does not include this app yet, so publishing it is a separate step.

Signing in uses email and password. Google sign-in is not available here.
