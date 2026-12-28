import express from "express";
import {
  SUPPORTED_LANGUAGES_LIST,
  type ServiceStatus,
  type ExecutionPayload,
  type BatchExecutionPayload,
} from "@debugLabs/shared";
import { executeCode, executeBatch } from "./execution.js";
import "./worker.js";

const app = express();
const port = Number(process.env.PORT ?? 3002);
const host = process.env.HOST ?? "0.0.0.0";

app.use(express.json({ limit: "5mb" }));

const SUPPORTED_LANGUAGES = new Set<string>(SUPPORTED_LANGUAGES_LIST);

app.get("/health", (_req, res) => {
  const result: ServiceStatus = {
    service: "execution-engine",
    status: "ok",
  };

  res.json(result);
});

app.post("/execute", async (req, res) => {
  const payload = req.body as Partial<ExecutionPayload>;

  if ((!payload.code && (!Array.isArray(payload.files) || payload.files.length === 0)) || !payload.language) {
    return res.status(400).json({ error: "Missing required fields: code or files, and language" });
  }
  if (!SUPPORTED_LANGUAGES.has(payload.language)) {
    return res.status(400).json({ error: `Unsupported language: ${payload.language}` });
  }
  if (payload.timeoutMs !== undefined && (typeof payload.timeoutMs !== "number" || !Number.isFinite(payload.timeoutMs) || payload.timeoutMs <= 0)) {
    return res.status(400).json({ error: "Invalid timeoutMs: expected a positive number" });
  }

  try {
    const result = await executeCode(payload as ExecutionPayload);
    res.json(result);
  } catch (error) {
    console.error(`[execution engine] Error executing code: ${error}`);
    res.status(500).json({ error: "Internal server error" });
  }
});

app.post("/execute-batch", async (req, res) => {
  const payload = req.body as Partial<BatchExecutionPayload>;

  if (
    (!payload.code && (!Array.isArray(payload.files) || payload.files.length === 0)) ||
    !payload.language ||
    !Array.isArray(payload.cases) ||
    payload.cases.length === 0
  ) {
    return res.status(400).json({
      error: "Missing required fields: code or files, language, and non-empty cases array",
    });
  }
  if (!SUPPORTED_LANGUAGES.has(payload.language)) {
    return res.status(400).json({ error: `Unsupported language: ${payload.language}` });
  }

  try {
    const result = await executeBatch(payload as BatchExecutionPayload);
    res.json(result);
  } catch (error) {
    console.error(`[execution engine] Error executing batch: ${error}`);
    res.status(500).json({ error: "Internal server error" });
  }
});

const server = app.listen(port, host, (error) => {
  if (error) {
    console.error(error);
    process.exitCode = 1;
    return;
  }

  const address = server.address();
  if (address && typeof address !== "string") {
    console.log(`Execution engine running at http://${host}:${address.port}`);
  }
});
