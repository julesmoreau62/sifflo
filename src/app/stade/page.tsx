import { Header } from "@/components/ui";
import { getClub } from "@/lib/club";

export const metadata = { title: "Le stade" };

export default async function Page() {
  const club = await getClub();
  const q = encodeURIComponent(club.stadium.address);
  return (
    <main>
      <Header title={club.stadium.name} subtitle={club.stadium.address} back="/club" />
      <div className="space-y-4 p-4">
        <section className="card space-y-2">
          <h2 className="h2">Accès et stationnement</h2>
          <p className="text-sm">{club.stadium.access}</p>
        </section>
        <section className="grid grid-cols-3 gap-2 text-sm">
          <a className="btn-ghost" href={`https://www.google.com/maps/dir/?api=1&destination=${q}`} target="_blank" rel="noreferrer">
            Maps
          </a>
          <a className="btn-ghost" href={`https://waze.com/ul?q=${q}&navigate=yes`} target="_blank" rel="noreferrer">
            Waze
          </a>
          <a className="btn-ghost" href={`https://maps.apple.com/?daddr=${q}`} target="_blank" rel="noreferrer">
            Plans
          </a>
        </section>
      </div>
    </main>
  );
}
