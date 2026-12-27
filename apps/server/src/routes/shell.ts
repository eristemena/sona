import type { FastifyInstance } from "fastify";

import {
  createShellBootstrapState,
  DEFAULT_NAVIGATION_DESTINATIONS,
} from "@sona/domain/contracts/shell-bootstrap";
import type { SonaServices } from "@sona/services/create-services";

import { rpc, rpcWithLanguage } from "./rpc.js";

export function registerShellRoutes(
  app: FastifyInstance,
  { settingsRepository, dailyReviewService }: SonaServices,
) {
  rpc(app, "shell/getBootstrapState", null, () =>
    createShellBootstrapState({
      defaultDestination: "dashboard",
      navigation: DEFAULT_NAVIGATION_DESTINATIONS,
      themePreference: settingsRepository.getThemePreferenceMode(),
      // The browser knows the system theme and resolves "system" itself.
      systemTheme: "dark",
    }),
  );
  rpcWithLanguage(app, "shell/getHomeDashboard", (language) =>
    dailyReviewService.getHomeDashboard(language),
  );
}
