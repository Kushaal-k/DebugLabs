import { Worker } from "bullmq";
import type { Job } from "bullmq";
import { Redis } from "ioredis";
import { executeCode } from "./execution.js";
import type { ExecutionPayload } from "@debugLabs/shared";

interface ExecutionJobData extends ExecutionPayload {
    id: string;
}

const connection = new Redis({
    host: process.env.REDIS_HOST ?? "localhost",
    port: Number(process.env.REDIS_PORT ?? 6379),
    maxRetriesPerRequest: null,
});

connection.on("error", (err) => {
    console.error(`[Worker] Redis connection error: ${err.message}`);
});

export const worker = new Worker<ExecutionJobData>(
    "execution-queue",
    async (job: Job<ExecutionJobData>) => {
        console.log(`[Worker] Picked up job ${job.data.id}`);
        return await executeCode({
            code: job.data.code,
            files: job.data.files,
            entrypoint: job.data.entrypoint,
            language: job.data.language,
            stdin: job.data.stdin,
            command: job.data.command,
            timeoutMs: job.data.timeoutMs,
        });
    },
    {
        connection,
        concurrency: 2,
    }
);

worker.on("completed", (job) => {
    console.log(`[Worker] Job ${job.id} completed successfully`);
});

worker.on("failed", (job, err) => {
    console.error(`[Worker] Job ${job?.id} failed:`, err);
});

worker.on("error", (err) => {
    console.error(`[Worker] Worker error: ${err.message}`);
});
