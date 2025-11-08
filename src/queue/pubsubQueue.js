import { PubSub } from '@google-cloud/pubsub';

const PROJECT_ID = process.env.GCP_PROJECT_ID;
const TOPIC_ID = process.env.RENDER_JOBS_TOPIC || 'render-jobs';

let pubsubClient;

function getClient() {
  if (!pubsubClient) {
    pubsubClient = new PubSub({ projectId: PROJECT_ID });
  }
  return pubsubClient;
}

export async function enqueueJob(job) {
  const client = getClient();
  const topic = client.topic(TOPIC_ID);
  const dataBuffer = Buffer.from(JSON.stringify(job));
  await topic.publishMessage({ data: dataBuffer });
}
