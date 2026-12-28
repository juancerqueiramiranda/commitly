import "@fontsource-variable/funnel-display";
import "@fontsource-variable/funnel-sans";
import "./styles/base.css";
import "./styles/demo.css";
import "./styles/sections.css";
import { setupCopy } from "./copyWidget";
import { sampleContributions } from "./demo/data";
import { setupIsland } from "./demo/island";
import { renderTab, renderWidget } from "./demo/render";

const data = sampleContributions(new Date());
renderTab(data);
renderWidget(data);
setupIsland();
setupCopy();
