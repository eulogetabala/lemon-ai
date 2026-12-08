import { getSupabaseAdminClient } from "@/lib/supabase-server";
import { inngest } from "../client";
import { publishSingleScheduledPost } from "@/lib/publish-post-runner";

type DuePost = {
  id: string;
};

export const publishScheduledPostsCron = inngest.createFunction(
  {
    id: "publish-scheduled-posts-cron",
    name: "Publish Scheduled Posts",
    triggers: [
      {
        cron: "* * * * *",
      },
    ],
  },
  async ({ step, logger }) => {
    const duePosts = await step.run("load-due-scheduled-posts", async () => {
      const supabase = getSupabaseAdminClient();
      const now = new Date().toISOString();
      const { data, error } = await supabase
        .from("scheduled_posts")
        .select("id, status, scheduled_at")
        .eq("status", "queue")
        .lte("scheduled_at", now)
        .order("scheduled_at", { ascending: true });

      logger.info("Load due scheduled posts", { count: data?.length });

      if (error) {
        logger.error(error);
        throw error;
      }
      return (data ?? []) as DuePost[];
    });

    if (duePosts.length === 0) {
      return { queued: 0 };
    }
    logger.info("Send out the post for publish", { count: duePosts.length });

    await step.sendEvent(
      "send-out-post-for-publish",
      duePosts.map((post) => ({
        name: "post/publish.requested",
        data: {
          postId: post.id,
        },
      }))
    );

    return { message: "sent out posts for publishing", queued: duePosts.length };
  }
);

export const publishScheduledPost = inngest.createFunction(
  {
    id: "publish-scheduled-post",
    name: "Publish Scheduled Post",
    triggers: {
      event: "post/publish.requested",
    },
  },
  async ({ event, step, logger }) => {
    const scheduledAt = event.data?.scheduledAt as string | undefined;
    if (scheduledAt) {
      const targetTime = new Date(scheduledAt);
      if (!Number.isNaN(targetTime.getTime()) && targetTime.getTime() > Date.now()) {
        await step.sleepUntil("wait-until-scheduled-time", targetTime);
      }
    }

    const result = await step.run("publish-scheduled-post-runner", async () => {
      return publishSingleScheduledPost(event.data.postId, logger);
    });

    return result;
  }
);
