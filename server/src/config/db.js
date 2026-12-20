import mongoose from "mongoose";
import path from "node:path";
import fs from "node:fs";
import net from "node:net";
import { spawn } from "node:child_process";
import { MongoBinary } from "mongodb-memory-server";

let mongod = null;
let shuttingDown = false;

const dataPath = path.resolve(process.cwd(), ".mongo-data");
const pidFile = path.join(dataPath, "app-mongod.pid");
const port = Number(process.env.MONGO_PORT || 27017);
const version = process.env.MONGO_BINARY_VERSION || "7.0.14";

const isAlive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

const waitForPort = (targetPort, timeoutMs = 30000) =>
  new Promise((resolve, reject) => {
    const started = Date.now();
    const attempt = () => {
      const socket = net.connect({ host: "127.0.0.1", port: targetPort });
      const finish = (err) => {
        socket.destroy();
        if (!err) return resolve();
        if (Date.now() - started > timeoutMs) return reject(err);
        setTimeout(attempt, 250);
      };
      socket.once("connect", () => finish(null));
      socket.once("error", finish);
    };
    attempt();
  });

const startMongod = async () => {
  fs.mkdirSync(dataPath, { recursive: true });

  // Reuse a MongoDB process we previously started (survives node --watch restarts)
  if (fs.existsSync(pidFile)) {
    const oldPid = Number(fs.readFileSync(pidFile, "utf8").trim());
    if (oldPid && isAlive(oldPid)) {
      console.log(`Reusing MongoDB process ${oldPid} on port ${port}`);
      await waitForPort(port);
      return;
    }
    fs.rmSync(pidFile, { force: true });
  }

  const binary = await MongoBinary.getPath({ version });
  mongod = spawn(
    binary,
    [
      "--port",
      String(port),
      "--dbpath",
      dataPath,
      "--bind_ip",
      "127.0.0.1",
      "--storageEngine",
      "wiredTiger",
      "--quiet",
    ],
    { stdio: "ignore", windowsHide: true }
  );

  fs.writeFileSync(pidFile, String(mongod.pid));
  mongod.once("exit", () => {
    fs.rmSync(pidFile, { force: true });
    mongod = null;
  });

  await waitForPort(port);
  console.log(`MongoDB started (pid ${mongod.pid}) on port ${port}`);
};

export const closeDB = async () => {
  if (shuttingDown) return;
  shuttingDown = true;
  try {
    await mongoose.disconnect();
  } catch {
    // ignore
  }
  if (mongod && !mongod.killed) {
    mongod.kill("SIGTERM");
    console.log("MongoDB process stopped");
  }
};

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, async () => {
    await closeDB();
    process.exit(0);
  });
}

const connectDB = async () => {
  try {
    // Base MERN with zero setup: start a real local mongod binary if requested.
    if (process.env.USE_MEMORY_DB !== "false") {
      await startMongod();
      process.env.MONGO_URI = `mongodb://127.0.0.1:${port}/expense_management`;
    }

    const uri = process.env.MONGO_URI;
    if (!uri) {
      console.error("MONGO_URI is not set. Create server/.env (see .env.example).");
      process.exit(1);
    }

    await mongoose.connect(uri);
    console.log("MongoDB connected");
  } catch (err) {
    console.error("MongoDB connection error:", err.message);
    console.error("If USE_MEMORY_DB=true, the first run downloads a MongoDB binary and needs internet.");
    console.error("Or set USE_MEMORY_DB=false and provide a valid MONGO_URI (local MongoDB or Atlas).");
    await closeDB();
    process.exit(1);
  }
};

export default connectDB;
