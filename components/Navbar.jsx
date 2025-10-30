// components/Navbar.jsx
import Link from "next/link";
import { useRouter } from "next/router";

export default function Navbar() {
  const router = useRouter();

  const links = [
    { href: "/instructions", label: "Instructions" },
    { href: "/shift-data", label: "Shift Data" },
    { href: "/daily-roster", label: "Daily Roster" },
    { href: "/daily-assignments", label: "Daily Assignments" },
    { href: "/grocery-heat-map", label: "Grocery Heat Map" },
    { href: "/zoning-map", label: "Zoning Map" },
    { href: "/shift-summary", label: "Shift Summary" },
    { href: "/schedules", label: "Schedules" },
  ];

  return (
    <nav className="tabBar">
      {links.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          className={router.pathname === href ? "active underline" : ""}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
