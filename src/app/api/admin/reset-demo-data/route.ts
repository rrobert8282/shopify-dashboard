import { requireRateLimit, userRoute } from "@/server/http/routes";
import { resetDemoData } from "@/server/services/demo-reset";
import { clearWidgetCache } from "@/server/widgets/cache";

export const POST = userRoute(async ({ userId }) => {
  await requireRateLimit(userId, "reset");

  const result = await resetDemoData();
  clearWidgetCache();
  return result;
});
