import express from 'express';
import bodyParser from 'body-parser';
import { v4 as uuidv4 } from 'uuid';
import { enqueueJob } from './queue/pubsubQueue.js';
import { createJob, getJob } from './store/jobRepository.js';

const app = express();
app.use(bodyParser.json());

const PORT = process.env.PORT || 8080;

// Health check
app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

/**
 * Submit a render job
 * Payload example:
 * {
 *   "templateId": "poster_hero_v1",
 *   "outputFormat": "image/png",
 *   "targetWidth": 2000,
 *   "targetHeight": 2000,
 *   "data": {
 *     "headline": "Hello Abhishek!",
 *     "imageUrl": "https://.../sample.jpg"
 *   },
 *   "callbackUrl": "https://example.com/render-callback"
 * }
 */
app.post('/render-jobs', async (req, res) => {
  try {
    const jobId = uuidv4();
    const now = new Date().toISOString();

    const jobRecord = await createJob({
      id: jobId,
      status: 'QUEUED',
      createdAt: now,
      updatedAt: now,
      payload: req.body
    });

    await enqueueJob(jobRecord);

    res.status(202).json({
      jobId,
      status: jobRecord.status
    });
  } catch (err) {
    console.error('Error creating job', err);
    res.status(500).json({ error: 'Failed to create job' });
  }
});

// Get job status
app.get('/render-jobs/:id', async (req, res) => {
  try {
    const job = await getJob(req.params.id);
    if (!job) {
      return res.status(404).json({ error: 'Job not found' });
    }
    return res.status(200).json(job);
  } catch (err) {
    console.error('Error fetching job', err);
    return res.status(500).json({ error: 'Failed to fetch job' });
  }
});

app.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`Render service listening on port ${PORT}`);
});
