import { Queue, Worker, type Job } from 'bullmq';
import Redis from 'ioredis';
import { loadConfig } from '@sep/config';
import { QUEUE_NAMES, SERVICE_NAMES } from '@sep/shared';

const config = loadConfig();
const connection = new Redis(config.redisUrl, { maxRetriesPerRequest: null });

function log(message: string): void {
  console.log(
    `[${SERVICE_NAMES.worker}] ${new Date().toISOString()} ${message}`,
  );
}

const worker = new Worker(
  QUEUE_NAMES.default,
  async (job: Job): Promise<{ processedAt: string }> => {
    log(`Processing job ${job.id ?? '?'} (${job.name})`);
    await job.updateProgress(100);
    return { processedAt: new Date().toISOString() };
  },
  { connection, concurrency: 4 },
);

const queue = new Queue(QUEUE_NAMES.default, { connection });

worker.on('ready', () => {
  log(`Connected to Redis (${config.redisUrl})`);
});

worker.on('completed', (job) => {
  log(`Completed job ${job.id ?? '?'} (${job.name})`);
});

worker.on('failed', (job, error) => {
  log(`Job ${job?.id ?? 'unknown'} failed: ${error.message}`);
});

worker.on('error', (error) => {
  log(`Worker error: ${error.message}`);
});

async function shutdown(signal: string): Promise<void> {
  log(`Received ${signal}, shutting down`);
  await worker.close();
  await queue.close();
  await connection.quit();
  process.exit(0);
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));

// Phase 0 self-check: enqueue a single job to prove the Redis round-trip.
void (async () => {
  const job = await queue.add('self-check', { at: new Date().toISOString() });
  log(`Enqueued self-check job ${job.id ?? '?'}`);
})();
