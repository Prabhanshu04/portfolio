import type { ReactNode } from "react";
import { MedQueryDemo } from "./medquery-demo";
import { InterventionChain, TokenTax } from "./visual-bypass";

/** Graphics built in code, referenced by name from the spreads. */
export const GRAPHICS: Record<string, () => ReactNode> = {
  "vb-token-tax": () => <TokenTax />,
  "vb-chain": () => <InterventionChain />,
  "vb-medquery": () => <MedQueryDemo testHref="/work/visual-bypass/test" />,
};
