"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { getUserWorkspaces } from "@/lib/workspace";
import { Loader2 } from "lucide-react";

export default function RootPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading) {
      if (!user) {
        router.push("/login");
      } else {
        checkWorkspaces();
      }
    }
  }, [user, loading, router]);

  const checkWorkspaces = async () => {
    if (!user) return;
    try {
      const list = await getUserWorkspaces(user.uid);
      if (list.length > 0) {
        router.push(`/workspace/${list[0].id}`);
      } else {
        router.push("/workspace/new");
      }
    } catch {
      router.push("/workspace/new");
    }
  };

  return (
    <div className="h-screen w-full flex items-center justify-center bg-zinc-950 text-white">
      <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
    </div>
  );
}
