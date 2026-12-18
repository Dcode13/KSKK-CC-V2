import Link from "next/link";

export default function NotFound() {
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24 }}>
      <div className="pn" style={{ maxWidth: 480 }}>
        <h2>Halaman tidak ditemukan</h2>
        <p>Alamat yang Anda buka tidak tersedia di SI KSKK.</p>
        <Link href="/">Kembali ke beranda</Link>
      </div>
    </main>
  );
}
