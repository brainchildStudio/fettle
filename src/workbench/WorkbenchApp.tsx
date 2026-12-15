import { useEffect } from "react";
import { Entry } from "./Entry";
import { CheckBench } from "./check/CheckBench";
import { Library } from "./library/Library";
import { InstallBench } from "./install/InstallBench";
import { StyleBench } from "./style/StyleBench";
import { useLang } from "./i18n";
import { useRoute } from "./router";
import { laneText } from "./routes";

export function WorkbenchApp() {
  const route = useRoute();
  const lang = useLang();
  const brand = "Fettle";
  const lane = route.kind === "lane" ? laneText(route.lane, lang) : null;
  useEffect(() => {
    document.title = lane ? `${lane.title} | ${brand}` : brand;
  }, [lane, brand]);
  if (!lane) return <Entry />;
  if (lane.id === "check") return <CheckBench key="check" lane={lane} />;
  if (lane.id === "style") return <StyleBench key="style" lane={lane} />;
  if (lane.id === "install") return <InstallBench key="install" lane={lane} />;
  return <Library key="library" lane={lane} />;
}
