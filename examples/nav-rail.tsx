import { NavRail } from "@/components/ui/nav-rail/component";

export function Example() {
  return (
    <NavRail
      defaultActiveId="overview"
      items={[
        { id: "overview", label: "Overview", icon: <span>O</span>, group: "Core" },
        { id: "deployments", label: "Deployments", icon: <span>D</span>, badge: "4", group: "Core" }
      ]}
    />
  );
}
