import { redirect } from "next/navigation";

// Rute lama; detail supplier kanoniknya di /[id]/detail.
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/dashboard/superadmin/master/data-supplier/${encodeURIComponent(id)}/detail?from=superadmin`);
}
