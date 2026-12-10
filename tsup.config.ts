import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts", "src/roleAuditPrompt.ts", "src/roleAuditRunner.ts", "src/OrgChart.tsx", "src/dataExport.ts"],
  format: ["esm"],
  dts: true,
  treeshake: true,
  external: [
    "react",
    "react-dom",
    "react-router",
    "antd",
    "@ant-design/icons",
    "dayjs",
    "@tanstack/react-query",
    "@xyflow/react",
    "jspdf",
    "jspdf-autotable",
  ],
  injectStyle: true,
  sourcemap: true,
  clean: true,
});
