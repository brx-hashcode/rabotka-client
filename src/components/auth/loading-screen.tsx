import { LogoSplash } from "@/components/common/startup-screen";

/**
 * The login page's wait while the session is being resolved: the logo it
 * opened on stays (LogoSplash), rather than a spinner after it. Signed-in
 * screens show the app's skeleton instead (AuthGuard, AppSkeleton): there the
 * shape of the app is known; here it is not yet.
 */
export function LoadingScreen() {
  return <LogoSplash />;
}
