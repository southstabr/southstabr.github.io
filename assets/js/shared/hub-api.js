/* Backward-compatible module path for clients not yet migrated to Core. */
export {
  CORE_API_BASE as HUB_API_BASE,
  coreRequest as hubRequest,
  CoreRequestError as HubRequestError,
  clearCoreIdentitySnapshot as clearHubIdentitySnapshot
} from "./core-api.js?v=southstabr-core-api-v16";
