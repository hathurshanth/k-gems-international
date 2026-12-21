import Admin from "@/components/admin/Admin";
import { seo } from "@/lib/seo";
export const metadata = seo(
  "Inventory Portal",
  "/admin",
  "K Gems International inventory administration.",
  true,
);
export default function AdminPage() {
  return <Admin />;
}
