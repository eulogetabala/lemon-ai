import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { ensureLocalSchedulerStarted, publishDueScheduledPosts } from "@/lib/publish-post-runner";

async function handleProcessDue(request: NextRequest) {
  try {
    ensureLocalSchedulerStarted();

    const cronSecret = process.env.CRON_SECRET;
    const authHeader = request.headers.get("authorization");
    const isCronAuthorized = Boolean(cronSecret && authHeader === `Bearer ${cronSecret}`);

    if (isCronAuthorized) {
      const summary = await publishDueScheduledPosts();
      return NextResponse.json(summary);
    }

    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const summary = await publishDueScheduledPosts(userId);
    return NextResponse.json(summary);
  } catch (error) {
    console.error("[api/post/process-due] Error:", error);
    return NextResponse.json({ error: "Failed to process due posts" }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  return handleProcessDue(request);
}

export async function POST(request: NextRequest) {
  return handleProcessDue(request);
}

