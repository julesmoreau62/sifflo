import { requireAdmin } from "@/lib/auth";
import { Header } from "@/components/ui";
import { AnnounceForm } from "./AnnounceForm";

export const metadata = { title: "Annonce au club" };

export default async function Page() {
  await requireAdmin();
  return (
    <main>
      <Header title="Annonce à tout le club" subtitle="Notification envoyée à tous les membres validés" back="/admin" />
      <div className="p-4">
        <AnnounceForm />
      </div>
    </main>
  );
}
