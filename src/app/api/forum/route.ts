import { NextRequest, NextResponse } from "next/server";
import { getKvForumPosts, saveKvForumPosts } from "@/lib/kv-forum";
import { CommunityComment, NewsPost } from "@/types";

export const dynamic = "force-dynamic";

function sortForumPosts(posts: NewsPost[]): NewsPost[] {
  return [...posts].sort((a, b) => {
    if (a.isPinned && !b.isPinned) return -1;
    if (!a.isPinned && b.isPinned) return 1;
    const tA = new Date(a.publishedAt).getTime();
    const tB = new Date(b.publishedAt).getTime();
    if (isNaN(tA) || isNaN(tB)) return 0;
    return tB - tA;
  });
}

export async function GET() {
  try {
    const posts = sortForumPosts(await getKvForumPosts());
    return NextResponse.json(
      { success: true, posts },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error fetching forum posts";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const action = String(body?.action || "create");
    const existing = await getKvForumPosts();
    let updated: NewsPost[] = existing;

    if (action === "create") {
      const post = body.post as NewsPost | undefined;
      if (!post || !post.id || !post.content?.trim()) {
        return NextResponse.json({ success: false, error: "Valid post is required" }, { status: 400 });
      }
      const normalized: NewsPost = {
        ...post,
        likes: typeof post.likes === "number" ? post.likes : 0,
        dislikes: typeof post.dislikes === "number" ? post.dislikes : 0,
        comments: Array.isArray(post.comments) ? post.comments : [],
        publishedAt: post.publishedAt || new Date().toISOString(),
      };
      updated = [normalized, ...existing.filter((p) => p.id !== normalized.id)];
    } else if (action === "delete") {
      const postId = String(body.postId || "");
      updated = existing.filter((p) => p.id !== postId);
    } else if (action === "like") {
      const postId = String(body.postId || "");
      const delta = typeof body.delta === "number" ? body.delta : 1;
      const dislikeDelta = typeof body.dislikeDelta === "number" ? body.dislikeDelta : 0;
      updated = existing.map((p) =>
        p.id !== postId
          ? p
          : {
              ...p,
              likes: Math.max(0, (p.likes || 0) + delta),
              dislikes: Math.max(0, (p.dislikes || 0) + dislikeDelta),
            }
      );
    } else if (action === "dislike") {
      const postId = String(body.postId || "");
      const delta = typeof body.delta === "number" ? body.delta : 1;
      const likeDelta = typeof body.likeDelta === "number" ? body.likeDelta : 0;
      updated = existing.map((p) =>
        p.id !== postId
          ? p
          : {
              ...p,
              dislikes: Math.max(0, (p.dislikes || 0) + delta),
              likes: Math.max(0, (p.likes || 0) + likeDelta),
            }
      );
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
        return { ...p, comments: [comment, ...prevComments] };
      });
    } else if (action === "deleteComment") {
      const postId = String(body.postId || "");
      const commentId = String(body.commentId || "");
      updated = existing.map((p) =>
        p.id !== postId
          ? p
          : { ...p, comments: (p.comments || []).filter((c) => c.id !== commentId) }
      );
    } else if (action === "sync") {
      const incoming = Array.isArray(body.posts) ? (body.posts as NewsPost[]) : [];
      const map = new Map<string, NewsPost>();
      existing.forEach((p) => p?.id && map.set(p.id, p));
      incoming.forEach((p) => p?.id && !p.id.startsWith("news-") && !map.has(p.id) && map.set(p.id, p));
      updated = Array.from(map.values());
    } else {
      return NextResponse.json({ success: false, error: `Unknown action: ${action}` }, { status: 400 });
    }

    const sorted = sortForumPosts(updated);
    const saved = await saveKvForumPosts(sorted);
    return NextResponse.json({ success: true, saved, posts: sorted });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error saving forum post";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
