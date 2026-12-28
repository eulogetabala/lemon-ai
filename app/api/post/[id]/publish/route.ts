import { publishSingleScheduledPost } from "@/lib/publish-post-runner";
import { resolvePlanForUserId } from "@/lib/plan-limits-server";
import { reserveForPost } from "@/lib/quota";
import { findPost, writeRefusal } from "@/lib/team-access";
import { getSupabaseServerClient } from "@/lib/supabase-server";
import { NextResponse } from "next/server";

export async function POST(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const { userId } = await getSupabaseServerClient();
        if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

        const access = await findPost(userId, id);
        if (!access) return NextResponse.json({ error: "Post not found" }, { status: 404 });
        const { db: supabase, post, ownerId } = access;
        const forbidden = await writeRefusal({ owner_id: ownerId, role: access.role }, userId);
        if (forbidden) return NextResponse.json({ error: forbidden }, { status: 403 });

        if (post.status === "published") return NextResponse.json({ error: "Post already published" }, { status: 400 });

        const planId = await resolvePlanForUserId(ownerId);
        const refusal = await reserveForPost(supabase, ownerId, planId, post, new Date());
        if (refusal) return NextResponse.json({ error: refusal }, { status: 403 });

        const { error: updateError } = await supabase
            .from("scheduled_posts")
            .update({ status: "queue", scheduled_at: new Date().toISOString() })
            .eq("id", id)
            .eq("user_id", ownerId);

        if (updateError) {
            console.error("Publish route: failed to queue post", updateError);
            return NextResponse.json({ error: "Failed to update post" }, { status: 500 });
        }

        const result = await publishSingleScheduledPost(id);

        if (!result.published) {
            const errorMessage = "error" in result ? result.error : "Impossible de publier ce post.";
            return NextResponse.json({ error: errorMessage }, { status: 422 });
        }

        return NextResponse.json({ success: true, publishedUrl: result.publishedUrl });
    } catch (error) {
        console.error("Publish route: unexpected error", error);
        return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
}
