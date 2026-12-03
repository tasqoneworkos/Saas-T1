"use client";

import dynamic from "next/dynamic";

const EnterpriseSecurityWorkspace = dynamic(
  () =>
    import("@/components/security/EnterpriseSecurityWorkspace").then(
      (m) => m.EnterpriseSecurityWorkspace
    ),
  { ssr: false }
);

export default function AdminEnterpriseSecurityPage() {
  return <EnterpriseSecurityWorkspace />;
}
