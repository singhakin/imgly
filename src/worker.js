import { PubSub } from '@google-cloud/pubsub';
import { renderJob } from './cesdk/engine.js';
import { markJobRunning, markJobCompleted, markJobFailed, getJob } from './store/jobRepository.js';

const PROJECT_ID = process.env.GCP_PROJECT_ID;
const SUBSCRIPTION_ID = process.env.RENDER_JOBS_SUBSCRIPTION || 'render-jobs-sub';

const pubsub = new PubSub({ projectId: PROJECT_ID });

async function handleMessage(message) {
  let jobEnvelope;
  try {
    jobEnvelope = JSON.parse(message.data.toString());
  } catch (err) {
    console.error('Invalid message payload, discarding', err);
    message.ack();
    return;
  }

  const jobId = jobEnvelope.id;
  if (!jobId) {
    console.error('Message missing job id, discarding');
    message.ack();
    return;
  }

  try {
    // Mark job as RUNNING and fetch full payload from DB
    let job = await markJobRunning(jobId);
    if (!job) {
      // Fallback: attempt to fetch directly
      job = await getJob(jobId);
    }
    if (!job) {
      console.error(`Job ${jobId} not found in DB`);
      message.ack();
      return;
    }

    const result = await renderJob(job);

    await markJobCompleted(jobId, { outputUrl: result.outputUrl });

    // TODO: fire callback webhook if callbackUrl is present
    // if (job.callbackUrl) { ... }

    message.ack();
  } catch (err) {
    console.error('Error handling message', err);
    try {
      await markJobFailed(jobId, { errorMessage: err.message || 'Unknown error' });
    } catch (e2) {
      console.error('Also failed to mark job failed in DB', e2);
    }
    message.nack();
  }
}

function startWorker() {
  const subscription = pubsub.subscription(SUBSCRIPTION_ID);
  subscription.on('message', handleMessage);
  subscription.on('error', (err) => {
    console.error('Subscription error', err);
  });
  console.log('Render worker started, listening for jobs...');
}

startWorker();
