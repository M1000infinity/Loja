import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { productComments } from "@/db/schema";

export async function listApprovedComments(productId: string) {
  return db
    .select()
    .from(productComments)
    .where(
      and(
        eq(productComments.productId, productId),
        eq(productComments.isApproved, true),
      ),
    )
    .orderBy(desc(productComments.createdAt))
    .limit(100);
}

export async function listAllComments() {
  return db
    .select()
    .from(productComments)
    .orderBy(desc(productComments.createdAt))
    .limit(300);
}
