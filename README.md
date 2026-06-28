# Augmont Gold Tech

A full-stack starter application.

| Layer    | Tech                                     |
| -------- | ---------------------------------------- |
| Frontend | Angular 18 (standalone components, SCSS) |
| Backend  | Node.js + Express + TypeScript           |
| ORM      | Prisma                                   |
| Database | PostgreSQL                               |

It ships with a complete **Users CRUD** vertical slice (database table → REST API → Angular list/form) so you can run it immediately and build features on top.

```
.
├── backend/          # Express + TypeScript API
│   ├── prisma/       # schema, migrations, seed
│   └── src/
│       ├── config/   # env + Prisma client
│       ├── middleware/
│       └── modules/users/   # routes, controller, service, validation
└── frontend/         # Angular 18 app
    └── src/app/users/       # component, service, model
```

## Prerequisites

- Node.js 20+
- PostgreSQL 14+ running locally

## 1. Backend setup

```bash
cd backend
npm install

# Configure environment
cp .env.example .env
# Edit .env and set DATABASE_URL to your PostgreSQL connection string.

# Create the database (if it doesn't exist)
createdb augmont

# Apply the schema and seed sample data
npm run prisma:migrate      # creates tables (migration name: init)
npm run db:seed             # inserts 3 sample users

# Start the API (http://localhost:3000)
npm run dev
```

### Backend scripts

| Script                   | Description                   |
| ------------------------ | ----------------------------- |
| `npm run dev`            | Start API with hot reload     |
| `npm run build`          | Compile TypeScript to `dist/` |
| `npm start`              | Run the compiled build        |
| `npm run prisma:migrate` | Create/apply a migration      |
| `npm run prisma:studio`  | Open Prisma Studio (DB GUI)   |
| `npm run db:seed`        | Seed sample data              |

### API endpoints

| Method | Path                               | Description                                  |
| ------ | ---------------------------------- | -------------------------------------------- |
| GET    | `/api/health`                      | Health check                                 |
| GET    | `/api/users`                       | List users (password never returned)         |
| POST   | `/api/users`                       | Create a user (password is bcrypt-hashed)    |
| PUT    | `/api/users/:id`                   | Update a user                                |
| DELETE | `/api/users/:id`                   | Delete a user                                |
| POST   | `/api/users/login`                 | Verify email + password                      |
| GET    | `/api/products`                    | List products (paginated/sorted/searchable)  |
| POST   | `/api/products`                    | Create a product                             |
| GET    | `/api/products/report`             | Download report (CSV/XLSX, streamed)         |
| POST   | `/api/products/bulk-upload`        | Upload CSV → returns a job id (202)          |
| GET    | `/api/products/bulk-upload/:jobId` | Poll bulk upload progress                    |
| GET    | `/api/categories`                  | List categories                              |

(Products, categories and users all expose the standard `GET/POST/PUT/DELETE` CRUD set.)

### Product list query params (server-side)

`GET /api/products` supports:

| Param        | Example          | Description                                  |
| ------------ | ---------------- | -------------------------------------------- |
| `page`       | `2`              | 1-based page number (default 1)              |
| `pageSize`   | `10`             | Rows per page (default 10, max 200)          |
| `sort`       | `price`          | `price` \| `name` \| `createdAt`             |
| `order`      | `asc` / `desc`   | Sort direction                               |
| `search`     | `gold`           | Matches product **name** or **category name**|
| `categoryId` | `FQUAJ`          | Filter to one category                       |

Response: `{ data: Product[], total, page, pageSize, totalPages }`.

### Report generation

`GET /api/products/report?format=csv|xlsx` streams the report and honours the
same `search` / `categoryId` / `sort` / `order` params. Rows are fetched and
written in **batches** (CSV streamed directly; XLSX via ExcelJS streaming
writer), so large exports never hit a gateway (504) timeout.

### Bulk product upload (no 504 on large files)

Large uploads are processed **asynchronously** so the HTTP request never blocks
long enough to hit a gateway timeout:

1. `POST /api/products/bulk-upload` with a CSV (`name,category,price`) in the
   `file` field returns **`202 Accepted`** immediately with a `jobId`.
2. The server inserts rows in **batches** in the background, recording progress
   on a `bulk_upload_jobs` record.
3. Poll `GET /api/products/bulk-upload/:jobId` for `processed / succeeded /
failed` counts and per-row errors until `status` is `completed`.

The frontend's **Bulk Upload** button (Products page) drives this flow with a
live progress bar and a downloadable CSV template.

> Note: processing runs in-process via `setImmediate` (fine for this app). For
> very high volume, move it to a real queue/worker (e.g. BullMQ + Redis); the
> job-based API contract stays the same.

```bash
# Build a CSV and upload it
printf 'name,category,price\nGold Coin,Gold,7250\n' > products.csv
curl -X POST http://localhost:3000/api/products/bulk-upload -F "file=@products.csv"
# -> {"jobId":"AB12C...","total":1,"status":"pending", ...}
curl http://localhost:3000/api/products/bulk-upload/AB12C...
```

Example:

```bash
curl http://localhost:3000/api/users
curl -X POST http://localhost:3000/api/users \
  -H "Content-Type: application/json" \
  -d '{"name":"Jane Doe","email":"jane@example.com"}'
```

### Postman collection

A ready-to-import Postman collection is included for testing every endpoint:

**[`Augmont-Gold-Tech.postman_collection.json`](./Augmont-Gold-Tech.postman_collection.json)** (repo root)

How to use it:

1. In Postman: **Import** → select `Augmont-Gold-Tech.postman_collection.json`.
2. Start the backend (`cd backend && npm run dev`). The collection's `baseUrl`
   variable defaults to `http://localhost:3000/api`.
3. Run the requests top to bottom. The **List** requests automatically save the
   first returned id into collection variables (`userId`, `categoryId`,
   `productId`), so the Get / Update / Delete requests work without copy-pasting
   ids. **Create** requests save the new id too.

It is organised into **Health, Users, Categories, Products** folders and covers
full CRUD plus the bulk CSV upload (`Bulk upload products` → pick a CSV file in
the form-data `file` field, then `Bulk upload status` to poll the job).

## 2. Frontend setup

```bash
cd frontend
npm install
npm start        # ng serve -> http://localhost:4200
```

The Angular dev server runs on **http://localhost:4200** and calls the API at
`http://localhost:3000/api` (configured in `src/environments/environment.ts`).
CORS on the backend already allows that origin.

## Running both

Open two terminals:

```bash
# Terminal 1
cd backend && npm run dev

# Terminal 2
cd frontend && npm start
```

Then visit **http://localhost:4200** — you'll see the Users page with the seeded
records, and you can create, edit, and delete users.

## Configuration

Backend config lives in `backend/.env`:

| Variable        | Default                                                           |
| --------------- | ----------------------------------------------------------------- |
| `PORT`          | `3000`                                                            |
| `CLIENT_ORIGIN` | `http://localhost:4200`                                           |
| `DATABASE_URL`  | `postgresql://USER:PASSWORD@localhost:5432/augmont?schema=public` |
