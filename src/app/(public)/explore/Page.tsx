import type { Metadata } from "next";
import { ExploreView } from "@/components/explore/ExploreView";

export const metadata: Metadata = { title: "Explore Reports" };

export default function ExplorePage() {
  return <ExploreView />;
}
