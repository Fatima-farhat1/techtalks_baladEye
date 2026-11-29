import { CounterModel } from "../models/counter";

/** Next public report id: BE-1001, BE-1002, ... Atomic, so ids never repeat. */
export async function nextReportCode(): Promise<string> {
  const counter = await CounterModel.findOneAndUpdate(
    { _id: "report" },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: "after" },
  );
  return `BE-${1000 + counter!.seq}`;
}
