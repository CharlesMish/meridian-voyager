import { createRoot } from "react-dom/client";
import { OrbitStage } from "./src/components/orbit-stage";
import { openGallery } from "./src/game/night-gallery";

const inDiner = () => ["#diner", "#jukebox"].includes(location.hash);
const touring = inDiner();
window.addEventListener("hashchange", () => {
  if (inDiner() !== touring) location.reload();
});
if (touring) openGallery();
else createRoot(document.getElementById("root")!).render(<OrbitStage />);
