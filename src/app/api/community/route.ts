import { NextRequest, NextResponse } from "next/server";
import { getKvCommunityPostsWithMeta, getKvCommunityPosts, saveKvCommunityPosts } from "@/lib/kv-community";
import { CommunityComment, CommunityPost } from "@/types";

export const dynamic = "force-dynamic";

function cleanHandle(raw?: string | null): string {
  return decodeURIComponent(raw || "")
    .replace(/^%40|^@/, "")
    .trim()
    .toLowerCase();
}

export async function GET(req: NextRequest) {
  try {
    const handle = cleanHandle(new URL(req.url).searchParams.get("handle"));
    if (!handle) {
      return NextResponse.json({ success: false, error: "Handle is required" }, { status: 400 });
    }

    const { posts, storage } = await getKvCommunityPostsWithMeta(handle);
    posts.sort((a, b) => {
      const timeA = new Date(a.publishedAt).getTime();
      const timeB = new Date(b.publishedAt).getTime();
      if (isNaN(timeA) || isNaN(timeB)) return 0;
      return timeB - timeA;
    });

    return NextResponse.json(
      { success: true, posts, storage },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error fetching community posts";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const action = body.action || "create";
    const handle = cleanHandle(body.channelHandle || body.post?.channelHandle);

    if (!handle) {
      return NextResponse.json({ success: false, error: "channelHandle is required" }, { status: 400 });
    }

    const existing = await getKvCommunityPosts(handle);
    let updated: CommunityPost[] = existing;

    if (action === "create") {
      const post = body.post as CommunityPost | undefined;
      if (!post || !post.id || !post.content?.trim()) {
        return NextResponse.json({ success: false, error: "Valid post is required" }, { status: 400 });
      }
      const normalizedPost: CommunityPost = {
        ...post,
        channelHandle: handle,
        likes: typeof post.likes === "number" ? post.likes : 0,
        dislikes: typeof post.dislikes === "number" ? post.dislikes : 0,
        comments: Array.isArray(post.comments) ? post.comments : [],
        publishedAt: post.publishedAt || new Date().toISOString(),
      };
      // Avoid duplicate IDs
      const deduped = existing.filter((p) => p.id !== normalizedPost.id);
      updated = [normalizedPost, ...deduped];
    } else if (action === "delete") {
      const postId = String(body.postId || "");
      updated = existing.filter((p) => p.id !== postId);
    } else if (action === "like") {
      const postId = String(body.postId || "");
      const delta = typeof body.delta === "number" ? body.delta : 1;
      const dislikeDelta = typeof body.dislikeDelta === "number" ? body.dislikeDelta : 0;
      updated = existing.map((p) => {
        if (p.id !== postId) return p;
        return {
          ...p,
          likes: Math.max(0, (p.likes || 0) + delta),
          dislikes: Math.max(0, (p.dislikes || 0) + dislikeDelta),
        };
      });
    } else if (action === "dislike") {
      const postId = String(body.postId || "");
      const delta = typeof body.delta === "number" ? body.delta : 1;
      const likeDelta = typeof body.likeDelta === "number" ? body.likeDelta : 0;
      updated = existing.map((p) => {
        if (p.id !== postId) return p;
        return {
          ...p,
          dislikes: Math.max(0, (p.dislikes || 0) + delta),
          likes: Math.max(0, (p.likes || 0) + likeDelta),
        };
      });
    } else if (action === "vote") {
      const postId = String(body.postId || "");
      const optionId = String(body.optionId || "");
      updated = existing.map((p) => {
        if (p.id !== postId || !p.pollOptions) return p;
        return {
          ...p,
          pollOptions: p.pollOptions.map((opt) =>
            opt.id === optionId ? { ...opt, votes: (opt.votes || 0) + 1 } : opt
          ),
        };
      });
    } else if (action === "comment") {
      const postId = String(body.postId || "");
      const comment = body.comment as CommunityComment | undefined;
      if (!comment || !comment.id || !comment.content?.trim()) {
        return NextResponse.json({ success: false, error: "Valid comment is required" }, { status: 400 });
      }
      updated = existing.map((p) => {
        if (p.id !== postId) return p;
        const prevComments = Array.isArray(p.comments) ? p.comments : [];
        if (prevComments.some((c) => c.id === comment.id)) return p;
        return {
          ...p,
          comments: [comment, ...prevComments],
        };
      });
    } else if (action === "deleteComment") {
      const postId = String(body.postId || "");
      const commentId = String(body.commentId || "");
      updated = existing.map((p) => {
        if (p.id !== postId) return p;
        return {
          ...p,
          comments: (p.comments || []).filter((c) => c.id !== commentId),
        };
      });
    } else {
      return NextResponse.json({ success: false, error: `Unknown action: ${action}` }, { status: 400 });
    }

    const { saved, storage } = await saveKvCommunityPosts(handle, updated);

    return NextResponse.json({ success: true, saved, storage, posts: updated });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error saving community post";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
