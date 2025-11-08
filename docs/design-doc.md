# CE.SDK Render Service – Backend & Batch Architecture

## 1. Overview

We want a **backend-only, headless rendering service** for generating
images / videos / PDFs from CE.SDK templates using Node.js. The service
supports:
- High-volume batch jobs
- Async processing via Pub/Sub
- Template + asset based rendering
- Integration with GCP (GKE / Cloud Run + GCS + Pub/Sub)

## 2. Goals

- Programmatically render media assets from templates with dynamic data.
- Support thousands of render jobs per hour with clear SLAs.
- Clean separation between:
  - API layer (submit jobs, query status)
  - Worker layer (CE.SDK engine, rendering)
  - Storage & metadata (GCS + DB)

## 3. Non-goals

- No end-user editing UI here (UI may live in another app).
- No complex template-authoring tool – this service assumes templates
  already exist and are versioned elsewhere.

## 4. High-level architecture

**Components**

- **Render API (Node + Express)**  
  - Exposes REST endpoints:
    - `POST /render-jobs`
    - `GET /render-jobs/{id}`
  - Validates and normalises job payloads.
  - Persists initial job metadata.
  - Enqueues job to Pub/Sub.

- **Render Worker (Node)**  
  - Subscribes to `render-jobs` Pub/Sub subscription.
  - For each job:
    - Marks job as RUNNING.
    - Calls CE.SDK Node engine in headless mode.
    - Uploads rendered asset to GCS.
    - Updates job metadata to COMPLETED / FAILED.
    - Optionally invokes callback webhook.

- **Storage & Metadata**  
  - **Job store**: DB / cache (Spanner, Mongo, etc).
  - **Output storage**: GCS bucket for rendered assets.

- **External clients**  
  - Other backend services (e.g. photo-print pipeline, CMX campaign builder).
  - Internal tools (ops dashboards, QA tools).

## 5. Data model (simplified)

**RenderJob**

- `id` (string, UUID)
- `templateId` (string)
- `outputFormat` (string, e.g. "image/png")
- `targetWidth` (int)
- `targetHeight` (int)
- `status` (enum: QUEUED, RUNNING, COMPLETED, FAILED)
- `createdAt`, `updatedAt` (timestamps)
- `outputUrl` (string)
- `callbackUrl` (string, optional)
- `payload` (JSON) – dynamic data for placeholders

## 6. API specification (summary)

**POST /render-jobs**

- Request body:
  - `templateId` (required)
  - `outputFormat` (optional, default "image/png")
  - `targetWidth`, `targetHeight` (optional)
  - `data` (object) – template-specific dynamic data
  - `callbackUrl` (optional)
- Response (202 Accepted):
  - `{ "jobId": "...", "status": "QUEUED" }`

**GET /render-jobs/{id}**

- Response (200):
  - Full `RenderJob` JSON.

## 7. Sequence flow (happy path)

1. Client calls `POST /render-jobs` with `templateId` and `data`.
2. API validates payload, creates job record with status `QUEUED`.
3. API publishes job message to Pub/Sub `render-jobs` topic.
4. Worker receives message from subscription.
5. Worker sets job status `RUNNING`.
6. Worker calls CE.SDK engine to load template, apply `data`, and export.
7. Worker uploads result to GCS and obtains `outputUrl`.
8. Worker updates job status to `COMPLETED` and stores `outputUrl`.
9. If `callbackUrl` exists, worker POSTs the final job payload to it.
10. Client polls `GET /render-jobs/{id}` (or receives callback) and uses `outputUrl`.

## 8. Scaling & performance

- Horizontal scaling of workers based on Pub/Sub backlog.
- Each worker controls concurrency via environment variables
  (max concurrent CE.SDK exports).
- Use CE.SDK engine APIs to discover max export size / memory usage.
- Set hard timeouts per job; send to DLQ if exceeded.

## 9. Observability

- Log per job:
  - Render duration
  - Export size
  - TemplateId
- Metrics:
  - Jobs per minute (by status)
  - Avg render latency
  - Failure rate by template / format
- Export logs to BigQuery for analysis.

## 10. Open questions / TODOs

- Final choice of job store (Spanner vs Mongo vs Bigtable).
- Template distribution strategy:
  - Bundled into container image
  - Pulled from GCS / CDN on demand
- CE.SDK licensing model for high-volume batch usage.
- Security & auth model for external callers (Apigee / JWT).

