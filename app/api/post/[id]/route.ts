import { POST_STATUS } from "@/constants/post";
import { inngest } from "@/inngest/client";
import { ensureLocalSchedulerStarted, scheduleExactPostTimer } from "@/lib/publish-post-runner";
import { resolvePlanForUserId } from "@/lib/plan-limits-server";
import { refundCredit, reserveForPost } from "@/lib/quota";
import { findPost, writeRefusal } from "@/lib/team-access";
import { getSupabaseServerClient } from "@/lib/supabase-server";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const { userId } = await getSupabaseServerClient();
        if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        const access = await findPost(userId, id);
        if (!access) return NextResponse.json({ error: "Post not found" }, { status: 404 });
        const { db: supabase, ownerId } = access;

        const { data, error } = await supabase
            .from("scheduled_posts")
            .select("*, user_channels(id, handle, profile_image, profile_url, channel_type_id, provider_account_id, channel_types(*))")
            .eq("id", id)
            .eq("user_id", ownerId)
            .single();

        if (error) {
            if (error.code === "PGRST116") {
                return NextResponse.json({ error: "Post not found" }, { status: 404 });
            }
            console.error("Error fetching post:", error);
            return NextResponse.json({ error: "Failed to fetch post" }, { status: 500 });
        }

        return NextResponse.json({ post: data });
    } catch (error) {
        console.error("Error fetching post:", error);
        return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
}

export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const { userId } = await getSupabaseServerClient();
        if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        const access = await findPost(userId, id);
        if (!access) return NextResponse.json({ error: "Post not found" }, { status: 404 });
        const { db: supabase, ownerId } = access;
        const refusal = await writeRefusal({ owner_id: ownerId, role: access.role }, userId);
        if (refusal) return NextResponse.json({ error: refusal }, { status: 403 });

        const { content, images, scheduledAt, status } = await request.json();

        const existing = access.post;

        // Saving puts the post back in the queue, so a sent post must stay locked.
        if (existing.status === POST_STATUS.PUBLISHED) {
            return NextResponse.json({ error: "Cette publication est déjà en ligne et ne peut plus être modifiée." }, { status: 409 });
        }
        if ((existing.provider_response as { claimedAt?: string } | null)?.claimedAt) {
            return NextResponse.json({ error: "Publication en cours d'envoi, réessayez dans quelques instants." }, { status: 409 });
        }

        const updateData: Record<string, unknown> = {};
        if (content) updateData.content = content;
        if (Array.isArray(images)) updateData.images = images;
        if (scheduledAt) updateData.scheduled_at = scheduledAt;
        const postStatus = status === POST_STATUS.DRAFT ? POST_STATUS.DRAFT : POST_STATUS.QUEUE;
        updateData.status = postStatus;

        if (postStatus === POST_STATUS.QUEUE) {
            const planId = await resolvePlanForUserId(ownerId);
            const refusal = await reserveForPost(supabase, ownerId, planId, existing, new Date(scheduledAt || existing.scheduled_at));
            if (refusal) return NextResponse.json({ error: refusal }, { status: 403 });
        }

        const { data, error } = await supabase
            .from("scheduled_posts")
            .update(updateData)
            .eq("id", id)
            .eq("user_id", ownerId)
            .neq("status", POST_STATUS.PUBLISHED)
            .is("provider_response->>claimedAt", null)
            .select()
            .maybeSingle()

        if (error) {
            console.error("Error updating post:", error);
            return NextResponse.json({ error: "Failed to update post" }, { status: 500 });
        }

        if (!data) {
            return NextResponse.json({ error: "La publication vient de partir et ne peut plus être modifiée." }, { status: 409 });
        }

        if (postStatus === POST_STATUS.QUEUE && data?.id && data?.scheduled_at) {
            ensureLocalSchedulerStarted();
            scheduleExactPostTimer(data.id, data.scheduled_at);

            void inngest
                .send({
                    name: "post/publish.requested",
                    data: { postId: data.id, scheduledAt: data.scheduled_at },
                })
                .catch(() => null);
        }

        return NextResponse.json({ post: data });
    } catch (error) {
        console.error("Error updating post:", error);
        return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
}

export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const { userId } = await getSupabaseServerClient();
        if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        const access = await findPost(userId, id);
        if (!access) return NextResponse.json({ error: "Post not found" }, { status: 404 });
        const { db: supabase, ownerId } = access;
        const refusal = await writeRefusal({ owner_id: ownerId, role: access.role }, userId);
        if (refusal) return NextResponse.json({ error: refusal }, { status: 403 });

        const { data: removed, error } = await supabase
            .from("scheduled_posts")
            .delete()
            .eq("id", id)
            .eq("user_id", ownerId)
            .select("status")

        if (error) {
            console.error("Error deleting post:", error);
            return NextResponse.json({ error: "Failed to delete post" }, { status: 500 });
        }

        if (removed?.[0] && removed[0].status !== POST_STATUS.PUBLISHED) {
            await refundCredit(ownerId, id);
        }

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("Error deleting post:", error);
        return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
}
