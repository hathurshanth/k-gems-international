import { api } from "@/server/api";
import { storage } from "@/server/local";
import { nodeSettings } from "@/server/settings";
export const runtime = "nodejs";
function handle(request: Request) {
  return api(request, storage, nodeSettings());
}
export {
  handle as GET,
  handle as HEAD,
  handle as POST,
  handle as PATCH,
  handle as DELETE,
};
