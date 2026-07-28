# Prisma DB note

Intended database (from .env): `prisma/dev.db` (DATABASE_URL="file:./prisma/dev.db").

However, the project historically contains two `dev.db` files due to a duplicated `prisma/prisma/` folder. During verification we found the runtime Prisma client was attached to `prisma/prisma/dev.db` (checked via `PRAGMA database_list`). To avoid confusion, follow these rules:

- Source of truth: the path defined in `.env` (`DATABASE_URL`) should be treated as the intended DB file. Update `.env` before making changes.
- Current runtime: at the time of this cleanup the server's Prisma client was observed attached to `prisma/prisma/dev.db`. The other file `prisma/dev.db` was treated as the residual duplicate and moved to `backups/db/dev.db`.
- Recommendation: keep only one `dev.db` in the workspace. If you want the server to use `prisma/dev.db`, ensure `.env` points to it and restart the server (or update Prisma client config). If you prefer `prisma/prisma/dev.db`, update `.env` accordingly.
- Backup policy: any `dev.db` file outside the path specified in `.env` is considered a residual backup and may be moved to `backups/`.

Notes:
- `.gitignore` includes `prisma/**/*.db` and `backups/`, so DB files and backups are not tracked by git.
- Action taken: `prisma/dev.db` was moved to `backups/db/dev.db` during this cleanup.
