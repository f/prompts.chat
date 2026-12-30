import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET as getCollection } from "@/app/api/collection/route";
import { POST as voteComment, DELETE as unvoteComment } from "@/app/api/prompts/[id]/comments/[commentId]/vote/route";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { getConfig } from "@/lib/config";

vi.mock("@/lib/db", () => ({
  db: {
    collection: {
      findMany: vi.fn(),
    },
    prompt: {
      findUnique: vi.fn(),
    },
    comment: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    commentVote: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      deleteMany: vi.fn(),
    },
  },
}));

vi.mock("@/lib/auth", () => ({
  auth: vi.fn(),
}));

vi.mock("@/lib/config", () => ({
  getConfig: vi.fn(),
}));

describe("Private prompt access in collection and comment votes (#1448)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getConfig).mockResolvedValue({ features: { comments: true } } as never);
  });

  it("GET /api/collection filters out soft-deleted prompts and other users' private prompts", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "bob", role: "USER" } } as never);
    vi.mocked(db.collection.findMany).mockResolvedValue([] as never);

    const response = await getCollection();
    expect(response.status).toBe(200);
    expect(db.collection.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId: "bob",
          prompt: {
            deletedAt: null,
            OR: [{ isPrivate: false }, { authorId: "bob" }],
          },
        },
      })
    );
  });

  it("GET /api/collection allows admins to view non-deleted private prompts in their collection", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "admin1", role: "ADMIN" } } as never);
    vi.mocked(db.collection.findMany).mockResolvedValue([] as never);

    const response = await getCollection();
    expect(response.status).toBe(200);
    expect(db.collection.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId: "admin1",
          prompt: {
            deletedAt: null,
          },
        },
      })
    );
  });

  it("POST comment vote returns 404 when prompt is private and owned by another user", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "bob", role: "USER" } } as never);
    vi.mocked(db.prompt.findUnique).mockResolvedValue({
      isPrivate: true,
      authorId: "alice",
    } as never);

    const request = new Request("http://localhost:3000/api/prompts/p1/comments/c1/vote", {
      method: "POST",
      body: JSON.stringify({ value: 1 }),
    });

    const response = await voteComment(request as never, {
      params: Promise.resolve({ id: "p1", commentId: "c1" }),
    });
    const data = await response.json();

    expect(response.status).toBe(404);
    expect(data.error).toBe("not_found");
    expect(db.commentVote.create).not.toHaveBeenCalled();
    expect(db.comment.update).not.toHaveBeenCalled();
  });

  it("POST comment vote succeeds for the private prompt owner", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "alice", role: "USER" } } as never);
    vi.mocked(db.prompt.findUnique).mockResolvedValue({
      isPrivate: true,
      authorId: "alice",
    } as never);
    vi.mocked(db.comment.findUnique).mockResolvedValue({ id: "c1", promptId: "p1" } as never);
    vi.mocked(db.commentVote.findUnique)
      .mockResolvedValueOnce(null as never)
      .mockResolvedValueOnce({ value: 1 } as never);
    vi.mocked(db.commentVote.findMany).mockResolvedValue([{ value: 1 }] as never);

    const request = new Request("http://localhost:3000/api/prompts/p1/comments/c1/vote", {
      method: "POST",
      body: JSON.stringify({ value: 1 }),
    });

    const response = await voteComment(request as never, {
      params: Promise.resolve({ id: "p1", commentId: "c1" }),
    });
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data).toEqual({ score: 1, userVote: 1 });
  });

  it("DELETE comment vote returns 404 when prompt is private and owned by another user", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "bob", role: "USER" } } as never);
    vi.mocked(db.prompt.findUnique).mockResolvedValue({
      isPrivate: true,
      authorId: "alice",
    } as never);

    const request = new Request("http://localhost:3000/api/prompts/p1/comments/c1/vote", {
      method: "DELETE",
    });

    const response = await unvoteComment(request as never, {
      params: Promise.resolve({ id: "p1", commentId: "c1" }),
    });
    const data = await response.json();

    expect(response.status).toBe(404);
    expect(data.error).toBe("not_found");
    expect(db.commentVote.deleteMany).not.toHaveBeenCalled();
    expect(db.comment.update).not.toHaveBeenCalled();
  });

  it("DELETE comment vote returns 404 when comment does not belong to prompt", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "bob", role: "USER" } } as never);
    vi.mocked(db.prompt.findUnique).mockResolvedValue({
      isPrivate: false,
      authorId: "alice",
    } as never);
    vi.mocked(db.comment.findUnique).mockResolvedValue({ id: "c1", promptId: "other-prompt" } as never);

    const request = new Request("http://localhost:3000/api/prompts/p1/comments/c1/vote", {
      method: "DELETE",
    });

    const response = await unvoteComment(request as never, {
      params: Promise.resolve({ id: "p1", commentId: "c1" }),
    });
    expect(response.status).toBe(404);
    expect(db.commentVote.deleteMany).not.toHaveBeenCalled();
  });
});
