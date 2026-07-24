# Remote PostgreSQL setup

Run `schema.sql` against the `notedb` database, then configure Leafnote with a
PostgreSQL connection URL.

```bash
psql "host=database.logicbond.nl port=5432 dbname=notedb user=project_admin sslmode=require" -f database/schema.sql
```

The command will prompt for the database password. Alternatively, use your
provider's SQL console and paste the contents of `schema.sql`.

Set the application `.env` file to:

```dotenv
DATABASE_URL=postgresql://project_admin:YOUR_URL_ENCODED_PASSWORD@database.logicbond.nl:5432/notedb?sslmode=require
PORT=3001
SEED_DEMO_DATA=false
DATABASE_CONNECTION_TIMEOUT_MS=10000
```

If the server does not require TLS, remove `?sslmode=require`. Password
characters such as `@`, `:`, `/`, `#`, `%`, and `?` must be URL-encoded.

Keep `SEED_DEMO_DATA=false` for a clean production database. Set it to `true`
only if you intentionally want Leafnote's example categories and notes inserted
when the database is empty.

## Self-signed TLS certificates

If the PostgreSQL server uses a self-signed certificate, Node will reject the
connection unless it trusts the issuing CA. Installing that CA is the preferred
production solution. Save the CA certificate provided by your database host and
configure its absolute path:

```dotenv
DATABASE_SSL_CA_PATH=/absolute/path/to/logicbond-postgres-ca.pem
```

For a server you control and trust, you can instead explicitly disable
certificate verification:

```dotenv
DATABASE_SSL_REJECT_UNAUTHORIZED=false
```

Do not use this setting for an unknown or untrusted database server.
