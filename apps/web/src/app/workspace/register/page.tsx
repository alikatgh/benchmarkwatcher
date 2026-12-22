import type { Metadata } from "next";
import { WorkspaceAuthClient } from "@/components/workspace/workspace-auth-client";

export const metadata: Metadata = {
  title: "Create account · Company research",
  robots: { index: false, follow: false },
};

export default function WorkspaceRegisterPage() {
  return <WorkspaceAuthClient mode="register" />;
}
