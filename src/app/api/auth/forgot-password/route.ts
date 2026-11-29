import { readJson, route } from "@/server/http";
import { forgotPasswordBody } from "@/server/validation/auth";

/** Stub: no email is sent yet. The reply never reveals whether the account exists. */
export const POST = route(async (request) => {
  forgotPasswordBody.parse(await readJson(request));
  return Response.json({});
});
