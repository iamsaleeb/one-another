// Organisers: groups inside a Church that host its Events and Series
// (see ADR 0003).
// Imported by client components, so it exports nothing that reaches the
// database; import actions and forms from their own files.
export { HostedBy, hostedByLabel } from "./components/hosted-by";
export type { HostedByProps } from "./components/hosted-by";
export { HostedByPicker } from "./components/hosted-by-picker";
export { withCurrentHost } from "./lib/host-choice";
export { HostedByField } from "./components/hosted-by-field";
