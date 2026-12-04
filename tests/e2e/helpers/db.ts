/** Direct access to the in-memory test database. */
import mongoose from "mongoose";
import { dbConnect } from "@/server/db";
import { CounterModel } from "@/server/models/counter";
import { FlagModel } from "@/server/models/flag";
import { LoginAttemptModel } from "@/server/models/login-attempt";
import { NotificationModel } from "@/server/models/notification";
import { RateLimitModel } from "@/server/models/rate-limit";
import { ReportModel } from "@/server/models/report";
import { UserModel } from "@/server/models/user";
import { E2E } from "../env";

export async function connectTestDb() {
  if (!/^mongodb:\/\/127\.0\.0\.1:\d+\/\w+_e2e$/.test(E2E.mongoUri)) {
    throw new Error("Refusing to run: the target is not the local test database.");
  }
  process.env.MONGODB_URI = E2E.mongoUri;
  await dbConnect();
}

/** Empties every collection (photos included) and keeps the indexes. */
export async function resetDb() {
  await connectTestDb();
  const collections = await mongoose.connection.db!.collections();
  await Promise.all(collections.map((collection) => collection.deleteMany({})));
  await Promise.all([UserModel, ReportModel, FlagModel, CounterModel, LoginAttemptModel, NotificationModel, RateLimitModel].map((model) => model.init()));
}

export const countPhotos = () => mongoose.connection.db!.collection("photos.files").countDocuments();
