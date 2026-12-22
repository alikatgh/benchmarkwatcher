import type { Metadata } from "next";
import { WorkspaceAuthClient } from "@/components/workspace/workspace-auth-client";

export const metadata: Metadata = {
  title: "Sign in · Company research",
  robots: { index: false, follow: false },
};

export default function WorkspaceLoginPage() {
  return <WorkspaceAuthClient mode="login" />;
}
