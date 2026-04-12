import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export default async function Home() {
  const session = await getServerSession(authOptions);

  if (!session) {
    const practiceCount = await prisma.practice.count();
    if (practiceCount === 0) {
      redirect("/setup");
    }
    redirect("/login");
  }

  const role = (session.user as any)?.role;
  if (role === "manager") {
    redirect("/dashboard");
  }
  redirect("/call");
}
