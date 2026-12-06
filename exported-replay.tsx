import {createRoot} from "react-dom/client";
import {FlightReplay} from "./src/components/FlightReplay";
const data = JSON.parse(document.getElementById("take")!.textContent!);
if (data.audio) {
  const [header, body] = data.audio.split(",");
  const bytes = Uint8Array.from(atob(body), c => c.charCodeAt(0));
  data.audio = new Blob([bytes], {type: header.slice(5, -7)});
}
createRoot(document.getElementById("root")!).render(<FlightReplay take={data} />);
