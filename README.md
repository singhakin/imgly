# CE.SDK Render Service (Node.js, GCP, Batch)

This is a **skeleton** service that demonstrates how to structure a
backend / batch API around the CreativeEditor SDK (CE.SDK) Node.js engine.

## High-level architecture

- `POST /render-jobs` accepts a render job request and enqueues it to a
  Pub/Sub topic.
- A separate `worker` process listens to that topic and invokes the CE.SDK
  Node engine in **headless mode** to render an asset from a template.
- Once rendering is done, the worker uploads the result to object storage
  (GCS in a real implementation) and updates the job status.
- A client can poll `GET /render-jobs/:id` to see the status and output URL.

## Local development

1. Install dependencies:

   ```bash
   npm install
   ```

2. Start the API:

   ```bash
   npm run dev
   ```

3. Start the worker in another terminal:

   ```bash
   npm run worker
   ```

> NOTE: Pub/Sub and CE.SDK integration are left as stubs. For real GCP
> integration you must configure `GOOGLE_APPLICATION_CREDENTIALS`,
> `GCP_PROJECT_ID`, and create the Pub/Sub topic + subscription.

## Environment variables

- `PORT` – HTTP port for the API (default: 8080)
- `GCP_PROJECT_ID` – GCP project for Pub/Sub
- `RENDER_JOBS_TOPIC` – Pub/Sub topic for render jobs
- `RENDER_JOBS_SUBSCRIPTION` – Pub/Sub subscription name
- `CESDK_LICENSE` – CE.SDK Node license key
- `CESDK_DEVICE_ID` – unique id per worker (optional)
- `CESDK_ASSET_BASE_URL` – base URL for CE.SDK engine assets

## Next steps for you

- Replace the pseudo-code in `src/cesdk/engine.js` with actual calls to
  `@cesdk/node` following the official Node docs.
- Swap the in-memory `jobStore` with a real database (Spanner, Mongo, etc).
- Implement real upload to GCS and generate signed URLs for `outputUrl`.
- Implement callback webhooks if `callbackUrl` is present in a job.
- Add auth (Apigee / gateway) in front of the API.

## Cloud SQL Postgres integration

- The service now uses **Cloud SQL Postgres** via `pg` and `DATABASE_URL`.
- Schema is defined in `db/schema.sql` (table `render_jobs`).
- Repository implementation lives in `src/store/jobRepository.js`.

To initialise the DB:

```bash
psql "$DATABASE_URL" -f db/schema.sql
```

## GKE deployment

- Example manifests are under `k8s/`:
  - `deployment-api.yaml` – API deployment
  - `deployment-worker.yaml` – worker deployment
  - `service-api.yaml` – ClusterIP service for API
  - `configmap.yaml` – non-secret env vars (project ID, topics)
  - `secret-example.yaml` – example secrets (DATABASE_URL, CE.SDK license)

You must:
- Replace `YOUR_GCP_PROJECT` and Cloud SQL instance details.
- Decide if you use Cloud SQL Proxy sidecars or the newer Cloud SQL Connector.
- Hook CI/CD to build & push images for `cesdk-render-api` and `cesdk-render-worker`.
