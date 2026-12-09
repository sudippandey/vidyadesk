import { Suspense } from "react";
import { LoginPage } from "@/app-client";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <LoginPage />
    </Suspense>
  );
}
