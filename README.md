# itec-2775-final-project

<br>

# Running this image

The following environment variables are defined for use on the image. All environment variables can be suffixed with _FILE to specify a file path to read from instead.

|Name|Required|Description|
|-|-|-|
|POSTGRES_USER|yes|Username used to connect to the PostgreSQL database|
|POSTGRES_HOST|yes|Hostname of the PostgreSQL database|
|POSTGRES_DB|no|Name of the PostgreSQL database|
|POSTGRES_PASSWORD|no|Password used to connect to the PostgreSQL database|
|POSTGRES_PORT|no|Port of the PostgreSQL database|
|POSTGRES_URL|no|Specify a connection string instead of making one from user, password, host, port, and db (they will not be read if this variable is set)|
|GARAGE_ACCESS_KEY_ID|yes|Access key id for the Garage instance|
|GARAGE_ACCESS_KEY|yes|Access key secret for the Garage instance|
|GARAGE_BUCKET|yes|Name of the Garage bucket to connect to|
|GARAGE_ENDPOINT|yes|URL of the Garage bucket to access|
|GARAGE_REGION|yes|Region to connect to on the Garage bucket|

<br>

# Development
This project requires Docker. If you do not have it installed already, install it from https://docs.docker.com/desktop/setup/install

### Set up the repository locally:
```bash
git clone https://github.com/lexifuzzpup-student/itec-2775-final-project
cd itec-2775-final-project
bun install
```

### Create your environment files:
```
cp .env.development.example .env.development.local
cp .env.test.example .env.test.local
```

Environments are run inside docker compose stacks. There are scripts set up for both `dev` and `test` environments.

### If on Linux or WSL:
Set up the `run` directory for container files manually, so the owner is your UID:GID
```bash
mkdir -p run/dev/db run/dev/garage run/test/db run/test/garage
```

---

### Start a development server:

```bash
bun dev
```

### Test on a production build:

```bash
bun start
```

## Connecting to the development database
If you're using Visual Studio Code, the [SQLTools extension](https://marketplace.visualstudio.com/items?itemName=mtxr.sqltools) allows you to connect to the database during **development** and **testing**. To connect to the PostgreSQL database, use the [SQLTools PostgreSQL Driver extension](https://marketplace.visualstudio.com/items?itemName=mtxr.sqltools-driver-pg). During development, the database's port is exposed on `5432`. Everything else should come from your local `.env`.